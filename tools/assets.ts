// The daily asset commands for one game's sources, run through DVC with the
// tools npm run setup put in .tools/ (docs/ARCHITECTURE.md, section 9):
//
//   npm run assets:pull -- <slug>     the sources this commit's .dvc files name
//   npm run assets:status -- <slug>   what is changed locally or not uploaded
//   npm run assets:add -- <slug>      record changed sources (dvc add), then commit
//   npm run assets:push -- <slug>     upload them to the shared drive
//   node tools/assets.ts pre-push     the pre-push hook's check (.husky/pre-push)
//
// For each run, rclone serves the drive's DVC folder over WebDAV on loopback,
// with a user and password made for that run (passed in its environment), and
// DVC is pointed at it in .dvc/config.local; both are undone when it ends.
// Built-in modules only, run by Node 24 directly.
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  existsSync,
  openSync,
  readFileSync,
  closeSync,
  mkdirSync,
} from "node:fs";
import { createConnection, createServer } from "node:net";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DVC_REMOTE,
  dvcRemoteUrl,
  dvcTargets,
  hasSection,
  isSlug,
  loadDriveSettings,
  platformKey,
  serveArgs,
  serveEnv,
  toolEnv,
  toolPaths,
  type DriveSettings,
} from "./lib/toolbox.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// The drive's settings are kept out of git: missing on a fresh clone until a
// developer on the project shares the file.
const driveFile = join(root, "tools", "assets.drive.json");
const loaded = loadDriveSettings(
  existsSync(driveFile) ? readFileSync(driveFile, "utf8") : null
);
const drive: DriveSettings | null = "drive" in loaded ? loaded.drive : null;
const paths = toolPaths(root, platformKey(process.platform, process.arch));
const env = toolEnv(process.env, paths, delimiter);
const say = (line: string): void => void process.stdout.write(`${line}\n`);

const USAGE = "usage: npm run assets:<pull|status|add|push> -- <slug>";

function dvc(
  args: readonly string[],
  quiet = false
): { ok: boolean; out: string } {
  const r = spawnSync(paths.dvc, args, {
    cwd: root,
    env,
    encoding: "utf8",
    stdio: quiet ? "pipe" : "inherit",
  });
  return {
    ok: r.status === 0,
    out: `${r.stdout ?? ""}${r.stderr ?? ""}`.trim(),
  };
}

/** Whether this checkout has what the commands need; the reason when not. */
function notSetUp(): string | null {
  if (!drive) return "problem" in loaded ? loaded.problem : "no drive settings";
  if (!existsSync(paths.dvc) || !existsSync(paths.rclone))
    return "the tools aren't installed";
  if (!existsSync(join(root, ".dvc", "config")))
    return "DVC isn't initialised in the repository";
  const conf = existsSync(paths.rcloneConf)
    ? readFileSync(paths.rcloneConf, "utf8")
    : "";
  if (!hasSection(conf, drive.remote))
    return "the shared drive isn't connected";
  return null;
}

/** A free port on loopback. */
function freePort(): Promise<number> {
  return new Promise((done, fail) => {
    const server = createServer();
    server.on("error", fail);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => done(port));
    });
  });
}

/** Resolves once something listens on the port; rejects if rclone exits first or after `ms`. */
function listening(
  port: number,
  child: ChildProcess,
  ms: number
): Promise<void> {
  const until = Date.now() + ms;
  return new Promise((done, fail) => {
    let exited = false;
    child.once("exit", () => {
      exited = true;
    });
    const attempt = (): void => {
      if (exited)
        return fail(new Error("rclone stopped: see .tools/rclone-serve.log"));
      const socket = createConnection({ host: "127.0.0.1", port });
      socket.once("connect", () => {
        socket.destroy();
        done();
      });
      socket.once("error", () => {
        socket.destroy();
        if (Date.now() > until)
          fail(
            new Error(
              "rclone didn't start serving: see .tools/rclone-serve.log"
            )
          );
        else setTimeout(attempt, 200);
      });
    };
    attempt();
  });
}

/** Runs `work` with DVC's remote served from the shared drive for this run only. */
async function withDrive(work: () => boolean): Promise<boolean> {
  // Only called once notSetUp() has passed, which needs the settings.
  if (!drive) throw new Error("the drive's settings are missing");
  const port = await freePort();
  const user = "dvc";
  // Hex, never base64url: a value starting with "-" is read by DVC's command
  // line as an option (it failed one push in 64 that way).
  const pass = randomBytes(24).toString("hex");
  mkdirSync(paths.tools, { recursive: true });
  const log = openSync(join(paths.tools, "rclone-serve.log"), "w");
  const child = spawn(paths.rclone, serveArgs(drive, port), {
    cwd: root,
    env: { ...env, ...serveEnv(user, pass) },
    stdio: ["ignore", log, log],
  });
  const stop = (): void => {
    if (child.exitCode === null) child.kill();
  };
  process.once("exit", stop);
  try {
    await listening(port, child, 20_000);
    for (const [key, value] of [
      ["url", dvcRemoteUrl(port)],
      ["user", user],
      ["password", pass],
    ] as const) {
      if (
        !dvc(["remote", "modify", "--local", DVC_REMOTE, key, value], true).ok
      ) {
        throw new Error(
          `couldn't point DVC at the drive (dvc remote modify ${key})`
        );
      }
    }
    return work();
  } finally {
    // The password only ever worked for this run; remove it anyway.
    dvc(
      ["remote", "modify", "--local", "--unset", DVC_REMOTE, "password"],
      true
    );
    stop();
    closeSync(log);
  }
}

/** The pre-push hook: refuses a push whose sources aren't on the drive; skips where DVC isn't set up. */
async function prePush(): Promise<number> {
  const why = notSetUp();
  if (why) {
    say(
      `assets: ${why} here, so the pre-push upload check is skipped (npm run setup).`
    );
    return 0;
  }
  const tracked = existsSync(join(root, "games"))
    ? spawnSync(
        "git",
        ["ls-files", "games/*/assets/*.dvc", "games/*/dvc.yaml"],
        { cwd: root, encoding: "utf8" }
      )
        .stdout.split(/\r?\n/)
        .filter(Boolean)
    : [];
  if (tracked.length === 0) return 0;
  const ok = await withDrive(() => {
    const r = dvc(["status", "--cloud", "--json", ...tracked], true);
    if (!r.ok) {
      say(`assets: dvc status failed:\n${r.out}`);
      return false;
    }
    const status = JSON.parse(r.out.slice(r.out.indexOf("{"))) as Record<
      string,
      unknown
    >;
    if (Object.keys(status).length === 0) return true;
    say(
      "assets: these sources aren't on the shared drive yet: npm run assets:push -- <slug>"
    );
    for (const name of Object.keys(status)) say(`  ${name}`);
    return false;
  });
  return ok ? 0 : 1;
}

async function main(): Promise<number> {
  const [command, slug] = process.argv.slice(2);
  if (command === "pre-push") return prePush();
  if (
    !command ||
    !["pull", "status", "add", "push"].includes(command) ||
    !slug ||
    !isSlug(slug)
  ) {
    say(USAGE);
    return 2;
  }
  if (!existsSync(join(root, "games", slug, "package.json"))) {
    say(`assets: there is no game ${slug} (games/${slug})`);
    return 2;
  }
  const why = notSetUp();
  if (why) {
    say(`assets: ${why}: run npm run setup first.`);
    return 1;
  }
  if (command === "add") {
    const folders = ["src", "generated"]
      .map((f) => `games/${slug}/assets/${f}`)
      .filter((f) => existsSync(join(root, f)));
    if (folders.length === 0) {
      say(
        `assets: games/${slug}/assets has no src/ or generated/ folder to add`
      );
      return 1;
    }
    const r = dvc(["add", ...folders]);
    if (r.ok)
      say(`Commit the .dvc files, then npm run assets:push -- ${slug}.`);
    return r.ok ? 0 : 1;
  }
  const targets = dvcTargets(slug, (p) => existsSync(join(root, p)));
  if (targets.length === 0) {
    say(
      `assets: ${slug} has no DVC-tracked sources yet: npm run assets:add -- ${slug}`
    );
    return 1;
  }
  const args =
    command === "status"
      ? ["status", "--cloud", ...targets]
      : [command, ...targets];
  return (await withDrive(() => dvc(args).ok)) ? 0 : 1;
}

// exitCode rather than process.exit(): exiting at once can trip a libuv
// assertion on Windows while output is still being written.
main().then(
  (code) => {
    process.exitCode = code;
  },
  (err: unknown) => {
    say(`assets: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  }
);
