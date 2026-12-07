// npm run setup: gets this checkout ready for game sources (docs/ARCHITECTURE.md,
// section 9). Safe to run again. A person runs it, never an agent: it
// downloads tools and signs in to Google.
//
//   npm run setup              install what is missing, then check everything
//   npm run setup -- --sign-in sign in again (with another account, say)
//   npm run doctor             check only (setup --check): changes nothing
//
// Into .tools/: uv, the pinned Python (through uv), DVC with WebDAV support
// (through uv) and rclone. uv's and rclone's downloads are checked against
// tools/tools.lock.json before anything is unpacked. Then the drive's rclone
// connection in .tools/rclone.conf, written from the shared config
// (tools/assets.drive.json: the team's OAuth client and folder). Then the
// person's own sign-in: rclone opens the browser for an OAuth sign-in with
// their individual Google Workspace account. Setup asks nothing. It shows
// which account signed in (and, if the shared config names a
// workspaceDomain, refuses one outside it), then whether that account can
// open the team folder and add to it: Drive often shows a folder shared by
// link only once it has been opened, so setup opens the link in the browser
// and checks again. Then DVC in the repository, if it isn't there yet, and
// the git identity.
//
// Built-in modules only, run by Node 24 directly, so artists need no npm ci.
import { spawn, spawnSync } from "node:child_process";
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
  ACCOUNT_URL,
  accountProblem,
  download,
  driveSection,
  driveToken,
  folderAccess,
  folderApiUrl,
  folderLink,
  DVC_REMOTE,
  dvcInstallArgs,
  hasSection,
  platformKey,
  loadDriveSettings,
  SetupError,
  signInArgs,
  toolEnv,
  toolPaths,
  verify,
  type DriveSettings,
  type FolderAccess,
  type ToolsLock,
} from "./lib/toolbox.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const checkOnly = process.argv.includes("--check");
const signInAgain = process.argv.includes("--sign-in");
const lock = JSON.parse(
  readFileSync(join(root, "tools", "tools.lock.json"), "utf8")
) as ToolsLock;
// The drive's settings are kept out of git: missing on a fresh clone until a
// developer on the project shares the file.
const driveFile = join(root, "tools", "assets.drive.json");
const loaded = loadDriveSettings(
  existsSync(driveFile) ? readFileSync(driveFile, "utf8") : null
);

/** The drive's settings; refuses with the reason when they are missing or can't be used. */
function settings(): DriveSettings {
  if ("problem" in loaded) throw new SetupError(loaded.problem);
  return loaded.drive;
}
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

const readConf = (): string =>
  existsSync(paths.rcloneConf) ? readFileSync(paths.rcloneConf, "utf8") : "";

/**
 * Asks Google Drive's API as the signed-in person, with the token rclone keeps
 * (never printed). Run after rclone has used the connection, which renews
 * the token. Null when there is no token.
 */
async function driveGet(
  url: string
): Promise<{ status: number; body: unknown } | null> {
  const token = driveToken(readConf(), settings().remote);
  if (!token) return null;
  const res = await fetch(url, {
    headers: { authorization: `Bearer ${token}` },
  });
  const body: unknown = await res.json().catch(() => null);
  return { status: res.status, body };
}

const failed = (err: unknown): string =>
  `couldn't ask Google: ${err instanceof Error ? err.message : String(err)}`;

/**
 * Which Google account the drive's connection signed in as; against the
 * Workspace's domain only if the shared config names one. Access itself is
 * decided by who the team folder is shared with (folderCheck).
 */
async function accountCheck(): Promise<Check> {
  const name = "Google account";
  const domain = settings().workspaceDomain;
  try {
    const answer = await driveGet(ACCOUNT_URL);
    if (!answer) return { name, ok: false, detail: "not signed in" };
    if (answer.status !== 200) {
      return {
        name,
        ok: false,
        detail: `Google answered ${answer.status}: sign in again (npm run setup)`,
      };
    }
    const body = answer.body as { user?: { emailAddress?: unknown } } | null;
    const email =
      typeof body?.user?.emailAddress === "string"
        ? body.user.emailAddress
        : "";
    if (!domain)
      return email
        ? { name, ok: true, detail: email }
        : {
            name,
            ok: false,
            detail: "Google didn't give the account's address",
          };
    const problem = accountProblem(email, domain);
    return problem
      ? {
          name,
          ok: false,
          detail: `${problem}: run npm run setup again and sign in with your ${domain} account`,
        }
      : { name, ok: true, detail: email };
  } catch (err) {
    return { name, ok: false, detail: failed(err) };
  }
}

/**
 * Whether the signed-in account can open the team folder and add to it, asked
 * of Drive about the folder itself: listing it through rclone can't tell an
 * empty folder from one the account can't see.
 */
async function folderCheck(): Promise<Check & { access?: FolderAccess }> {
  const name = "team folder";
  const drive = settings();
  const link = folderLink(drive.folderId);
  try {
    const answer = await driveGet(folderApiUrl(drive.folderId));
    if (!answer) return { name, ok: false, detail: "not signed in" };
    const access = folderAccess(answer.status, answer.body);
    const detail = {
      ok: () => `"${access.kind === "ok" ? access.name : ""}", can add files`,
      "read-only": () =>
        `you can open it but not add to it: ask a lead to make you an editor of ${link}`,
      "not-a-folder": () =>
        "folderId in tools/assets.drive.json isn't a folder",
      "not-found": () =>
        `your account can't see it yet: open ${link} in the browser with the same account (npm run setup does it for you), or ask a lead to share it with you`,
      "signed-out": () => "the sign-in has expired: npm run setup -- --sign-in",
      error: () =>
        `Google answered ${access.kind === "error" ? access.status : "?"}`,
    }[access.kind]();
    return { name, ok: access.kind === "ok", detail, access };
  } catch (err) {
    return { name, ok: false, detail: failed(err) };
  }
}

async function checks(): Promise<Check[]> {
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

  add(
    "drive settings",
    "drive" in loaded,
    "drive" in loaded ? "tools/assets.drive.json" : loaded.problem
  );
  if (!("drive" in loaded)) return [...list, dvcCheck()];
  const drive = loaded.drive;
  const connected = hasSection(readConf(), drive.remote);
  add(
    "drive connection",
    connected,
    connected
      ? `${drive.remote} in .tools/rclone.conf`
      : drive.clientId === null
        ? "not set up, and tools/assets.drive.json has no team OAuth client yet (clientId, clientSecret)"
        : "not set up"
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
      reach.ok ? "rclone can use the connection" : firstLine(reach.out)
    );
    list.push(await accountCheck());
    list.push(await folderCheck());
  }
  return [...list, dvcCheck()];
}

function dvcCheck(): Check {
  const dvcRepo = existsSync(join(root, ".dvc", "config"));
  return {
    name: "DVC in the repository",
    ok: dvcRepo,
    detail: dvcRepo ? ".dvc/config" : "not initialised",
  };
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

/** Reads a line, shown as it is typed. */
async function ask(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await rl.question(question)).trim();
  } finally {
    rl.close();
  }
}

/** The drive's section in .tools/rclone.conf, from the shared config; then the sign-in. */
function connectDrive(): void {
  say("The drive's connection");
  const section = driveSection(settings()); // refuses before writing anything
  mkdirSync(paths.tools, { recursive: true });
  appendFileSync(paths.rcloneConf, `\n${section}`, { mode: 0o600 });
  signIn();
}

/**
 * The person's own OAuth sign-in with their individual Google Workspace
 * account, in the browser, through the team's OAuth client. Also run again by
 * setup when the connection has no sign-in yet, can't reach the drive, or
 * signed in with an account outside the domain (a sign-in that didn't
 * finish, an expired one, or the wrong account), and by --sign-in.
 */
function signIn(): void {
  const drive = settings();
  say(
    `  rclone opens your browser now: choose your own ${drive.workspaceDomain ?? "Google Workspace"} account and allow access to Google Drive.`
  );
  const r = run(paths.rclone, signInArgs(drive.remote), false);
  if (!r.ok)
    throw new SetupError(
      "the Google sign-in didn't finish: run npm run setup again"
    );
}

/** Opens a link in the person's browser; quietly does nothing if it can't. */
function openInBrowser(url: string): void {
  const [cmd, args] = windows
    ? ["explorer.exe", [url]]
    : process.platform === "darwin"
      ? ["open", [url]]
      : ["xdg-open", [url]];
  const child = spawn(cmd, args, { detached: true, stdio: "ignore" });
  child.on("error", () => {});
  child.unref();
}

/**
 * After the sign-in: makes sure the account can see the team folder. Drive
 * often shows a folder shared by link to an account only once that account
 * has opened it, so setup opens the link and checks again, up to three times.
 */
async function ensureFolder(): Promise<void> {
  const drive = settings();
  const link = folderLink(drive.folderId);
  for (let attempt = 0; attempt < 3; attempt++) {
    // Using the connection renews rclone's token for the check.
    run(paths.rclone, [
      "lsf",
      "--dirs-only",
      "--max-depth",
      "1",
      `${drive.remote}:`,
    ]);
    const check = await folderCheck();
    if (check.ok || check.access?.kind !== "not-found" || !process.stdin.isTTY)
      return;
    if (attempt === 0) {
      say("The team folder");
      say(
        "  Your account can't see the team folder yet: Google often shows a shared folder only once it has been opened."
      );
    }
    say(
      `  Opening ${link} in your browser: open it with the account you just signed in with.`
    );
    openInBrowser(link);
    await ask("  Press Enter once the folder shows in your browser: ");
  }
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
  const before = new Map((await checks()).map((c) => [c.name, c]));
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
  // Stops here, with the reason, when the drive's settings are missing.
  const drive = settings();
  if (missing("drive connection")) {
    connectDrive();
  } else if (signInAgain) {
    say("Signing in again");
    signIn();
  } else if (!driveToken(readConf(), drive.remote)) {
    say("The drive's connection has no sign-in yet: signing in");
    signIn();
  } else if (
    // Only when those checks ran (they need rclone) and failed.
    (before.has("drive reachable") && missing("drive reachable")) ||
    (before.has("Google account") && missing("Google account"))
  ) {
    const why = ["drive reachable", "Google account"]
      .map((name) => before.get(name))
      .find((c) => c && !c.ok)?.detail;
    say(
      `The drive can't be used (${why ?? "not signed in"}): signing in again`
    );
    signIn();
  }
  await ensureFolder();
  if (missing("DVC in the repository")) initDvc();
  say(`\nsetup (${platform}):`);
  const ok = report(await checks());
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
    process.exitCode = report(await checks()) ? 0 : 1;
  } else {
    await setup();
  }
} catch (err) {
  if (!(err instanceof SetupError)) throw err;
  say(`\nsetup stopped: ${err.message}`);
  process.exitCode = 1;
}
