// The artist tooling's decisions, kept apart from what runs them so they can be
// tested: which download fits this machine, checking it, where each tool
// lives in .tools/, the environment the tools run in, and what DVC is pointed
// at. Built-in modules only, and only syntax Node can strip: npm run setup and
// the asset wrappers run on plain Node 24, before (or without) npm ci.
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

export interface DriveSettings {
  remote: string;
  folder: string;
  sharedDriveId: string | null;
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

/** rclone.conf's section for the shared drive. The OAuth token is added by rclone's sign-in. */
export function driveSection(
  drive: DriveSettings,
  clientId: string,
  clientSecret: string
): string {
  if (!drive.sharedDriveId) {
    throw new SetupError(
      "tools/assets.drive.json has no sharedDriveId yet: a lead creates the shared drive and fills it in (docs/ARCHITECTURE.md, section 9)"
    );
  }
  for (const [name, value] of [
    ["client ID", clientId],
    ["client secret", clientSecret],
    ["shared drive ID", drive.sharedDriveId],
  ] as const) {
    if (!value || /[\r\n]/.test(value))
      throw new SetupError(`the ${name} is empty or has a line break`);
  }
  return [
    `[${drive.remote}]`,
    "type = drive",
    `client_id = ${clientId}`,
    `client_secret = ${clientSecret}`,
    "scope = drive",
    `team_drive = ${drive.sharedDriveId}`,
    "",
  ].join("\n");
}

/** Whether rclone.conf text has the drive's section. */
export const hasSection = (conf: string, remote: string): boolean =>
  conf.split(/\r?\n/).some((line) => line.trim() === `[${remote}]`);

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
 * rclone's arguments to serve the drive's folder over WebDAV for one DVC run:
 * on loopback only. The user and password go in the environment (RCLONE_USER,
 * RCLONE_PASS), not the command line.
 */
export function serveArgs(drive: DriveSettings, port: number): string[] {
  return [
    "serve",
    "webdav",
    `${drive.remote}:${drive.folder}`,
    "--addr",
    `127.0.0.1:${port}`,
  ];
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
