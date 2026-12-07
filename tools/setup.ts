// npm run setup: gets this checkout ready for game sources (docs/ARCHITECTURE.md,
// section 9). Safe to run again. A person runs it, never an agent: it
// downloads tools and signs in to Google.
//
//   npm run setup            install what is missing, then check everything
//   npm run doctor           check only (setup --check): changes nothing
//
// Into .tools/: uv, the pinned Python (through uv), DVC with WebDAV support
// (through uv) and rclone. uv's and rclone's downloads are checked against
// tools/tools.lock.json before anything is unpacked. Then the shared drive's
// rclone connection in .tools/rclone.conf: the team's OAuth client ID and
// secret are asked for once (they are kept only there), and rclone opens the
// browser for the person's own Google sign-in. Then DVC in the repository, if
// it isn't there yet, and the git identity.
//
// Built-in modules only, run by Node 24 directly, so artists need no npm ci.
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, delimiter, dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import {
  download,
  driveSection,
  DVC_REMOTE,
  dvcInstallArgs,
  hasSection,
  platformKey,
  SetupError,
  toolEnv,
  toolPaths,
  verify,
  type DriveSettings,
  type ToolsLock,
} from "./lib/toolbox.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const checkOnly = process.argv.includes("--check");
const lock = JSON.parse(
  readFileSync(join(root, "tools", "tools.lock.json"), "utf8")
) as ToolsLock;
const drive = JSON.parse(
  readFileSync(join(root, "tools", "assets.drive.json"), "utf8")
) as DriveSettings;
const platform = platformKey(process.platform, process.arch);
const windows = process.platform === "win32";
const paths = toolPaths(root, platform);
const env = toolEnv(process.env, paths, delimiter);

const say = (line: string): void => void process.stdout.write(`${line}\n`);

/** Runs a program (never through a shell) in the tools' environment. */
function run(
  cmd: string,
  args: readonly string[],
  quiet = true
): { ok: boolean; out: string } {
  const r = spawnSync(cmd, args, {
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

const firstLine = (text: string): string => text.split(/\r?\n/)[0] ?? "";

// ---- checks -----------------------------------------------------------------

interface Check {
  name: string;
  ok: boolean;
  detail: string;
}

function checks(): Check[] {
  const list: Check[] = [];
  const add = (name: string, ok: boolean, detail: string): void =>
    void list.push({ name, ok, detail });

  const repo = run("git", ["rev-parse", "--show-toplevel"]);
  add(
    "git repository",
    repo.ok,
    repo.ok ? "yes" : "this checkout is not a git repository (DVC needs one)"
  );
  const name = run("git", ["config", "user.name"]);
  const email = run("git", ["config", "user.email"]);
  add(
    "git identity",
    name.ok && email.ok,
    name.ok && email.ok
      ? "set"
      : 'set it: git config --global user.name "Your Name"; git config --global user.email you@example.com'
  );

  const uv = existsSync(paths.uv) ? run(paths.uv, ["--version"]) : null;
  add(
    "uv",
    !!uv?.out.includes(lock.uv.version),
    uv ? firstLine(uv.out) : "not installed"
  );
  const python = existsSync(paths.uv)
    ? run(paths.uv, ["python", "find", lock.python.version])
    : null;
  add(
    "Python",
    !!python?.ok,
    python?.ok ? `${lock.python.version} (uv)` : "not installed"
  );
  const dvc = existsSync(paths.dvc) ? run(paths.dvc, ["--version"]) : null;
  add(
    "DVC",
    firstLine(dvc?.out ?? "") === lock.dvc.version,
    dvc ? firstLine(dvc.out) : "not installed"
  );
  const rclone = existsSync(paths.rclone)
    ? run(paths.rclone, ["version"])
    : null;
  add(
    "rclone",
    !!rclone?.out.includes(`v${lock.rclone.version}`),
    rclone ? firstLine(rclone.out) : "not installed"
  );

  const conf = existsSync(paths.rcloneConf)
    ? readFileSync(paths.rcloneConf, "utf8")
    : "";
  const connected = hasSection(conf, drive.remote);
  add(
    "drive connection",
    connected,
    connected ? `${drive.remote} in .tools/rclone.conf` : "not set up"
  );
  if (connected && rclone) {
    const reach = run(paths.rclone, [
      "lsf",
      "--dirs-only",
      "--max-depth",
      "1",
      `${drive.remote}:`,
    ]);
    add(
      "drive reachable",
      reach.ok,
      reach.ok
        ? `${drive.folder}/ ${reach.out.split(/\r?\n/).includes(`${drive.folder}/`) ? "found" : "not created yet"}`
        : firstLine(reach.out)
    );
  }
  const dvcRepo = existsSync(join(root, ".dvc", "config"));
  add(
    "DVC in the repository",
    dvcRepo,
    dvcRepo ? ".dvc/config" : "not initialised"
  );
  return list;
}

// ---- installing -------------------------------------------------------------

async function fetchChecked(tool: "uv" | "rclone"): Promise<string> {
  const d = download(lock, tool, platform);
  say(`  downloading ${d.url}`);
  const res = await fetch(d.url);
  if (!res.ok) throw new SetupError(`${d.url} answered ${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  verify(bytes, d.sha256, `${tool} ${lock[tool].version}`);
  mkdirSync(paths.downloads, { recursive: true });
  const file = join(paths.downloads, basename(new URL(d.url).pathname));
  writeFileSync(file, bytes);
  return file;
}

/** Unpacks a checked archive into a fresh folder. */
function unpack(archive: string, into: string): void {
  rmSync(into, { recursive: true, force: true });
  mkdirSync(into, { recursive: true });
  let r: { ok: boolean; out: string };
  if (archive.endsWith(".zip") && windows) {
    // Windows' own tar (bsdtar) reads zip files; Git's tar earlier on PATH doesn't.
    r = run(
      join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe"),
      ["-xf", archive, "-C", into]
    );
  } else if (archive.endsWith(".zip")) {
    // Not every Linux has unzip: the Python uv installed reads zip files.
    r = run(paths.uv, [
      "run",
      "--no-project",
      "--python",
      lock.python.version,
      "python",
      "-m",
      "zipfile",
      "-e",
      archive,
      into,
    ]);
  } else {
    r = run("tar", ["-xzf", archive, "-C", into]);
  }
  if (!r.ok)
    throw new SetupError(`couldn't unpack ${basename(archive)}: ${r.out}`);
}

/** The path of `name` somewhere under `dir`. */
function find(dir: string, name: string): string | null {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isFile() && entry.name === name) return path;
    if (entry.isDirectory()) {
      const found = find(path, name);
      if (found) return found;
    }
  }
  return null;
}

function place(from: string | null, to: string, what: string): void {
  if (!from) throw new SetupError(`${what} wasn't in its archive`);
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
  if (!windows) chmodSync(to, 0o755);
}

async function installUv(): Promise<void> {
  say(`uv ${lock.uv.version}`);
  const archive = await fetchChecked("uv");
  const into = join(paths.downloads, "uv");
  unpack(archive, into);
  const exe = windows ? ".exe" : "";
  place(find(into, `uv${exe}`), paths.uv, "uv");
  const uvx = find(into, `uvx${exe}`);
  if (uvx) place(uvx, join(dirname(paths.uv), `uvx${exe}`), "uvx");
}

function installPython(): void {
  say(`Python ${lock.python.version} (through uv)`);
  const r = run(paths.uv, ["python", "install", lock.python.version], false);
  if (!r.ok) throw new SetupError("uv couldn't install Python");
}

function installDvc(): void {
  say(`DVC ${lock.dvc.version} with WebDAV (through uv)`);
  const r = run(paths.uv, [...dvcInstallArgs(lock), "--force"], false);
  if (!r.ok) throw new SetupError("uv couldn't install DVC");
}

async function installRclone(): Promise<void> {
  say(`rclone ${lock.rclone.version}`);
  const archive = await fetchChecked("rclone");
  const into = join(paths.downloads, "rclone");
  unpack(archive, into);
  place(find(into, windows ? "rclone.exe" : "rclone"), paths.rclone, "rclone");
}

/** Reads a line without showing it (for the client secret). */
function askHidden(question: string): Promise<string> {
  return new Promise((done) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (chunk: string): void => {
      for (const c of chunk) {
        if (c === "\r" || c === "\n") {
          stdin.setRawMode?.(false);
          stdin.pause();
          stdin.off("data", onData);
          process.stdout.write("\n");
          done(value.trim());
          return;
        }
        if (c === "\u0003") process.exit(130);
        value = c === "\u007f" || c === "\b" ? value.slice(0, -1) : value + c;
      }
    };
    stdin.on("data", onData);
  });
}

async function connectDrive(): Promise<void> {
  say("The shared drive's connection");
  // Refuses before asking anything when the drive isn't named yet.
  driveSection(drive, "-", "-");
  say(
    "  Enter the team's Google OAuth client (ask a lead; it is kept only in .tools/rclone.conf)."
  );
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const clientId = (await rl.question("  Client ID: ")).trim();
  rl.close();
  const clientSecret = await askHidden("  Client secret (not shown): ");
  mkdirSync(paths.tools, { recursive: true });
  appendFileSync(
    paths.rcloneConf,
    `\n${driveSection(drive, clientId, clientSecret)}`,
    { mode: 0o600 }
  );
  signIn();
}

/**
 * The person's own Google sign-in, through rclone. Also run again by setup
 * when the connection is there but the drive can't be reached (a sign-in that
 * didn't finish, or an expired one).
 */
function signIn(): void {
  say(
    "  rclone opens your browser now: sign in with your own Google account and allow access."
  );
  const r = run(
    paths.rclone,
    ["config", "reconnect", `${drive.remote}:`],
    false
  );
  if (!r.ok)
    throw new SetupError(
      "the Google sign-in didn't finish: run npm run setup again"
    );
}

function initDvc(): void {
  say("DVC in the repository");
  for (const args of [
    ["init"],
    ["config", "core.analytics", "false"],
    // The port and credentials are set locally for each run (tools/assets.ts).
    ["remote", "add", "--default", DVC_REMOTE, "webdav://127.0.0.1"],
  ]) {
    const r = run(paths.dvc, args, false);
    if (!r.ok) throw new SetupError(`dvc ${args.join(" ")} failed`);
  }
  say("  Commit .dvc/ and .dvcignore with your next change.");
}

// ---- main -------------------------------------------------------------------

function report(list: Check[]): boolean {
  for (const c of list)
    say(`  ${c.ok ? "ok     " : "missing"}  ${c.name}: ${c.detail}`);
  return list.every((c) => c.ok);
}

async function setup(): Promise<void> {
  const before = new Map(checks().map((c) => [c.name, c]));
  const missing = (name: string): boolean => !before.get(name)?.ok;
  if (missing("git repository")) {
    throw new SetupError(
      "this checkout is not a git repository: clone it with git"
    );
  }
  if (missing("uv")) await installUv();
  if (missing("Python")) installPython();
  if (missing("DVC")) installDvc();
  if (missing("rclone")) await installRclone();
  if (missing("drive connection")) await connectDrive();
  else if (before.has("drive reachable") && missing("drive reachable")) {
    say("The shared drive can't be reached: signing in again");
    signIn();
  }
  if (missing("DVC in the repository")) initDvc();
  // The folder DVC keeps sources in, on the shared drive.
  const listed = run(paths.rclone, [
    "lsf",
    "--dirs-only",
    "--max-depth",
    "1",
    `${drive.remote}:`,
  ]);
  if (listed.ok && !listed.out.split(/\r?\n/).includes(`${drive.folder}/`)) {
    run(paths.rclone, ["mkdir", `${drive.remote}:${drive.folder}`]);
  }
  say(`\nsetup (${platform}):`);
  const ok = report(checks());
  say(
    ok
      ? "\nReady: npm run assets:pull -- <slug>"
      : "\nSome items are still missing (above)."
  );
  process.exitCode = ok ? 0 : 1;
}

// exitCode rather than process.exit(): exiting at once can trip a libuv
// assertion on Windows while output is still being written.
try {
  if (checkOnly) {
    say(`setup --check (${platform}):`);
    process.exitCode = report(checks()) ? 0 : 1;
  } else {
    await setup();
  }
} catch (err) {
  if (!(err instanceof SetupError)) throw err;
  say(`\nsetup stopped: ${err.message}`);
  process.exitCode = 1;
}
