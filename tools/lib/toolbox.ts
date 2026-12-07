// The artist tooling's decisions, kept apart from what runs them so they can be
// tested: which download fits this machine, checking it, where each tool
// lives in .tools/, the environment the tools run in, the drive's rclone
// connection and sign-in, and what DVC is pointed at. Built-in modules only,
// and only syntax Node can strip: npm run setup and the asset wrappers run on
// plain Node 24, before (or without) npm ci.
import { createHash } from "node:crypto";
import { join } from "node:path";

export interface Download {
  url: string;
  sha256: string;
}

export interface ToolsLock {
  node: { version: string; files: Record<string, Download> };
  uv: { version: string; files: Record<string, Download> };
  rclone: { version: string; files: Record<string, Download> };
  python: { version: string };
  dvc: { version: string; webdav: string };
}

/** tools/assets.drive.json: the team's shared settings for the drive. */
export interface DriveSettings {
  /** rclone's name for the connection, in .tools/rclone.conf. */
  remote: string;
  /** The Google Drive folder DVC keeps sources in (rclone's root_folder_id). */
  folderId: string;
  /**
   * The team's Google OAuth client (a Desktop app, set to Internal), through
   * which each person signs in with their own account. Committed: Google
   * doesn't treat a desktop app's secret as confidential. Null until a lead
   * creates it.
   */
  clientId: string | null;
  clientSecret: string | null;
  /** Optional: refuse accounts outside this Google Workspace domain, such as example.com. */
  workspaceDomain: string | null;
}

export class SetupError extends Error {}

/** This machine as the lock names platforms: win32-x64, darwin-arm64, linux-x64... */
export const platformKey = (platform: string, arch: string): string =>
  `${platform}-${arch}`;

/** The lock's download of `tool` for `platform`; refuses one the lock doesn't have. */
export function download(
  lock: ToolsLock,
  tool: "node" | "uv" | "rclone",
  platform: string
): Download {
  const entry = lock[tool].files[platform];
  if (
    !entry ||
    !/^[0-9a-f]{64}$/.test(entry.sha256) ||
    !entry.url.startsWith("https://")
  ) {
    throw new SetupError(
      `tools/tools.lock.json has no ${tool} ${lock[tool].version} for ${platform}: add it from the publisher's checksum file, or set up on a supported machine`
    );
  }
  return entry;
}

/** Refuses bytes whose SHA-256 isn't the lock's. */
export function verify(
  bytes: Uint8Array,
  expected: string,
  what: string
): void {
  const actual = createHash("sha256").update(bytes).digest("hex");
  if (actual !== expected) {
    throw new SetupError(
      `${what}: SHA-256 is ${actual}, the lock says ${expected}. Nothing was installed.`
    );
  }
}

export interface ToolPaths {
  tools: string;
  downloads: string;
  uv: string;
  /** Where uv puts the tools it installs (dvc). */
  bin: string;
  dvc: string;
  rclone: string;
  rcloneConf: string;
  python: string;
  uvTools: string;
  uvCache: string;
}

/** Where each tool lives under .tools/. */
export function toolPaths(root: string, platform: string): ToolPaths {
  const exe = platform.startsWith("win32") ? ".exe" : "";
  const tools = join(root, ".tools");
  return {
    tools,
    downloads: join(tools, "downloads"),
    uv: join(tools, "uv", `uv${exe}`),
    bin: join(tools, "bin"),
    dvc: join(tools, "bin", `dvc${exe}`),
    rclone: join(tools, "rclone", `rclone${exe}`),
    rcloneConf: join(tools, "rclone.conf"),
    python: join(tools, "python"),
    uvTools: join(tools, "uv", "tools"),
    uvCache: join(tools, "uv", "cache"),
  };
}

/**
 * The environment the tools run in, so the ones in .tools/ are always used:
 * their folders first on PATH, uv kept inside .tools/ and to its own Python,
 * rclone to the repository's config, and DVC's usage analytics off.
 */
export function toolEnv(
  base: Readonly<Record<string, string | undefined>>,
  paths: ToolPaths,
  pathSeparator: string
): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(base)) if (v !== undefined) env[k] = v;
  const pathKey =
    Object.keys(env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
  env[pathKey] = [
    join(paths.uv, ".."),
    paths.bin,
    join(paths.rclone, ".."),
    env[pathKey] ?? "",
  ]
    .filter(Boolean)
    .join(pathSeparator);
  return {
    ...env,
    UV_PYTHON_INSTALL_DIR: paths.python,
    UV_PYTHON_PREFERENCE: "only-managed",
    UV_TOOL_DIR: paths.uvTools,
    UV_TOOL_BIN_DIR: paths.bin,
    UV_CACHE_DIR: paths.uvCache,
    UV_NO_CONFIG: "1",
    RCLONE_CONFIG: paths.rcloneConf,
    DVC_NO_ANALYTICS: "1",
  };
}

/** uv's arguments to install the pinned DVC with its WebDAV support. */
export const dvcInstallArgs = (lock: ToolsLock): string[] => [
  "tool",
  "install",
  "--python",
  lock.python.version,
  `dvc[webdav]==${lock.dvc.version}`,
  "--with",
  `dvc-webdav==${lock.dvc.webdav}`,
];

// ---- the drive's settings ---------------------------------------------------

/** A Drive folder's ID, from the ID itself or its URL (drive.google.com/drive/folders/<id>). */
export function parseFolderId(input: string): string | null {
  const text = input.trim();
  const fromUrl = /\/folders\/([A-Za-z0-9_-]+)/.exec(text)?.[1];
  const id = fromUrl ?? text;
  return /^[A-Za-z0-9_-]{10,100}$/.test(id) ? id : null;
}

/** A Workspace domain, from the domain itself, @domain or an address in it. */
export function parseDomain(input: string): string | null {
  const text = input.trim().toLowerCase();
  const domain = text.slice(text.lastIndexOf("@") + 1);
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain) ? domain : null;
}

/** Why tools/assets.drive.json can't be used, or null. Never quotes its values. */
export function settingsProblem(drive: DriveSettings): string | null {
  const nullableString = (v: unknown): boolean =>
    v === null || typeof v === "string";
  if (
    typeof drive.remote !== "string" ||
    typeof drive.folderId !== "string" ||
    !nullableString(drive.clientId) ||
    !nullableString(drive.clientSecret) ||
    !nullableString(drive.workspaceDomain)
  )
    return "it needs remote, folderId, clientId, clientSecret and workspaceDomain (see tools/assets.drive.example.json)";
  if (!/^[A-Za-z0-9_-]+$/.test(drive.remote))
    return "remote must be a plain name";
  if (parseFolderId(drive.folderId) !== drive.folderId)
    return "folderId must be a Google Drive folder's ID";
  if ((drive.clientId === null) !== (drive.clientSecret === null))
    return "clientId and clientSecret are both set or both null";
  if (
    drive.clientId !== null &&
    !/^[A-Za-z0-9._-]+\.apps\.googleusercontent\.com$/.test(drive.clientId)
  )
    return "clientId must be a Google OAuth client ID (…apps.googleusercontent.com)";
  if (drive.clientSecret !== null && !/^[\x21-\x7e]+$/.test(drive.clientSecret))
    return "clientSecret must be the client's secret, with no spaces";
  if (
    drive.workspaceDomain !== null &&
    parseDomain(drive.workspaceDomain) !== drive.workspaceDomain
  )
    return "workspaceDomain must be a domain in lower case, such as example.com";
  return null;
}

/** Why the drive's settings are missing: they are kept out of git. */
export const DRIVE_SETTINGS_MISSING =
  "tools/assets.drive.json is missing: it isn't in git, so get it from a developer on this project (template: tools/assets.drive.example.json)";

/**
 * tools/assets.drive.json's settings from its text (null when the file is
 * missing), or why they can't be used. The file is shared only among the
 * project's developers: the messages never quote its values.
 */
export function loadDriveSettings(
  text: string | null
): { drive: DriveSettings } | { problem: string } {
  if (text === null) return { problem: DRIVE_SETTINGS_MISSING };
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { problem: "tools/assets.drive.json isn't valid JSON" };
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed))
    return { problem: "tools/assets.drive.json isn't a JSON object" };
  const drive = parsed as DriveSettings;
  const problem = settingsProblem(drive);
  return problem
    ? { problem: `tools/assets.drive.json: ${problem}` }
    : { drive };
}

// ---- the drive's rclone connection -------------------------------------------

/**
 * rclone.conf's section for the drive, from the shared config only: the
 * team's OAuth client and the team's folder as its root. The person's token
 * is added by their sign-in. Refuses without the team's client: rclone's own
 * shared client is being retired (rclone 1.76.0 says so), and with no client
 * rclone would ask for one. A folder inside a shared drive works as well:
 * rclone asks Drive for items from all drives.
 */
export function driveSection(drive: DriveSettings): string {
  const problem = settingsProblem(drive);
  if (problem) throw new SetupError(`tools/assets.drive.json: ${problem}`);
  if (drive.clientId === null || drive.clientSecret === null) {
    throw new SetupError(
      "tools/assets.drive.json has no clientId and clientSecret yet: a lead creates the team's Google OAuth client (Desktop app, Internal) and fills them in (docs/ARCHITECTURE.md, section 9)"
    );
  }
  return [
    `[${drive.remote}]`,
    "type = drive",
    `client_id = ${drive.clientId}`,
    `client_secret = ${drive.clientSecret}`,
    "scope = drive",
    `root_folder_id = ${drive.folderId}`,
    "",
  ].join("\n");
}

const sectionHeader = (line: string): string | null =>
  /^\s*\[(.*)\]\s*$/.exec(line)?.[1] ?? null;

/** Whether rclone.conf text has the drive's section. */
export const hasSection = (conf: string, remote: string): boolean =>
  conf.split(/\r?\n/).some((line) => sectionHeader(line) === remote);

/**
 * rclone's arguments for the person's Google sign-in. --auto-confirm takes
 * the defaults of the questions rclone would ask: use the browser, replace an
 * earlier sign-in, and don't make the connection a shared drive's (which
 * would drop the folder).
 */
export const signInArgs = (remote: string): string[] => [
  "config",
  "reconnect",
  `${remote}:`,
  "--auto-confirm",
];

/** The access token rclone keeps in the drive's section, or null. */
export function driveToken(conf: string, remote: string): string | null {
  let inside = false;
  for (const line of conf.split(/\r?\n/)) {
    const header = sectionHeader(line);
    if (header !== null) inside = header === remote;
    const token = inside ? /^\s*token\s*=\s*(\{.*\})\s*$/.exec(line) : null;
    if (token?.[1]) {
      try {
        const parsed = JSON.parse(token[1]) as { access_token?: unknown };
        return typeof parsed.access_token === "string"
          ? parsed.access_token
          : null;
      } catch {
        return null;
      }
    }
  }
  return null;
}

/** Google Drive's address for the signed-in account's email (the drive scope allows it). */
export const ACCOUNT_URL =
  "https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)";

/** The team folder's link, for a person to open in the browser. */
export const folderLink = (folderId: string): string =>
  `https://drive.google.com/drive/folders/${folderId}`;

/** Google Drive's address for the folder itself, wherever it is (a shared drive or someone's My Drive). */
export const folderApiUrl = (folderId: string): string =>
  `https://www.googleapis.com/drive/v3/files/${folderId}?fields=name,mimeType,capabilities(canAddChildren)&supportsAllDrives=true`;

/**
 * What the signed-in account can do with the team folder, from Drive's answer
 * to folderApiUrl. "not-found" is also how Drive answers a folder the account
 * may open but hasn't yet: opening its link in the browser once can fix it.
 */
export type FolderAccess =
  | { kind: "ok"; name: string }
  | { kind: "read-only"; name: string }
  | { kind: "not-a-folder" }
  | { kind: "not-found" }
  | { kind: "signed-out" }
  | { kind: "error"; status: number };

export function folderAccess(status: number, body: unknown): FolderAccess {
  if (status === 404) return { kind: "not-found" };
  if (status === 401) return { kind: "signed-out" };
  if (status !== 200 || typeof body !== "object" || body === null)
    return { kind: "error", status };
  const file = body as {
    name?: unknown;
    mimeType?: unknown;
    capabilities?: { canAddChildren?: unknown };
  };
  if (file.mimeType !== "application/vnd.google-apps.folder")
    return { kind: "not-a-folder" };
  const name = typeof file.name === "string" ? file.name : "";
  return file.capabilities?.canAddChildren === true
    ? { kind: "ok", name }
    : { kind: "read-only", name };
}

/** Why the signed-in account isn't one of the Workspace's, or null. */
export function accountProblem(email: string, domain: string): string | null {
  const at = email.lastIndexOf("@");
  if (at < 1) return "Google didn't give the account's address";
  return email.slice(at + 1).toLowerCase() === domain.toLowerCase()
    ? null
    : `${email} isn't a ${domain} Google Workspace account`;
}

// ---- DVC ----------------------------------------------------------------------

/** The DVC files of a game, as dvc's targets: its .dvc pointers and dvc.yaml. */
export function dvcTargets(
  slug: string,
  exists: (path: string) => boolean
): string[] {
  const dir = `games/${slug}`;
  return [
    `${dir}/assets/src.dvc`,
    `${dir}/assets/generated.dvc`,
    `${dir}/dvc.yaml`,
  ].filter(exists);
}

/** A slug as games/ names folders; checked before it reaches a path or a command. */
export const isSlug = (slug: string): boolean =>
  /^[a-z][a-z0-9-]{0,40}$/.test(slug);

/**
 * rclone's arguments to serve the team's folder over WebDAV for one DVC run:
 * on loopback only. The user and password go in the environment (RCLONE_USER,
 * RCLONE_PASS), not the command line.
 */
export function serveArgs(drive: DriveSettings, port: number): string[] {
  return ["serve", "webdav", `${drive.remote}:`, "--addr", `127.0.0.1:${port}`];
}

export const serveEnv = (
  user: string,
  pass: string
): Record<string, string> => ({
  RCLONE_USER: user,
  RCLONE_PASS: pass,
});

/** The DVC remote, as committed in .dvc/config: the URL's port and the credentials are set per run, locally. */
export const DVC_REMOTE = "drive";
export const dvcRemoteUrl = (port: number): string =>
  `webdav://127.0.0.1:${port}`;
