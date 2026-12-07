// The artist tooling's decisions: never runs a download, uv, DVC or rclone.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  download,
  driveSection,
  dvcInstallArgs,
  dvcRemoteUrl,
  dvcTargets,
  hasSection,
  isSlug,
  platformKey,
  serveArgs,
  serveEnv,
  SetupError,
  toolEnv,
  toolPaths,
  verify,
  type DriveSettings,
  type ToolsLock,
} from "./toolbox.ts";

const lock = JSON.parse(
  readFileSync(new URL("../tools.lock.json", import.meta.url), "utf8")
) as ToolsLock;
const drive: DriveSettings = {
  remote: "game-demos-drive",
  folder: "dvcstore",
  sharedDriveId: "0ABCdefGHIjkl",
};

describe("tools.lock.json", () => {
  it("has a checked download for every tool on the platforms it names", () => {
    for (const tool of ["node", "uv", "rclone"] as const) {
      for (const [platform, entry] of Object.entries(lock[tool].files)) {
        expect(download(lock, tool, platform)).toBe(entry);
        expect(entry.url).toContain(lock[tool].version);
      }
    }
    expect(Object.keys(lock.uv.files)).toEqual(
      expect.arrayContaining(["win32-x64", "darwin-arm64", "linux-x64"])
    );
  });

  it("refuses a platform it doesn't have", () => {
    expect(() => download(lock, "node", "darwin-arm64")).toThrow(SetupError);
    expect(() => download(lock, "rclone", "freebsd-x64")).toThrow(
      /no rclone .* for freebsd-x64/
    );
  });
});

describe("verify", () => {
  const bytes = new TextEncoder().encode("abc");
  const sha =
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
  it("passes the right SHA-256 and refuses any other", () => {
    expect(() => verify(bytes, sha, "x")).not.toThrow();
    expect(() => verify(bytes, "0".repeat(64), "uv 1.0")).toThrow(
      /uv 1.0: SHA-256 is ba78.*Nothing was installed/
    );
  });
});

describe("platforms and paths", () => {
  it("names platforms as the lock does", () => {
    expect(platformKey("win32", "x64")).toBe("win32-x64");
  });

  it("keeps every tool under .tools/, with .exe on Windows", () => {
    const win = toolPaths("C:/repo", "win32-x64");
    expect(win.dvc.replaceAll("\\", "/")).toBe("C:/repo/.tools/bin/dvc.exe");
    expect(win.rclone.replaceAll("\\", "/")).toBe(
      "C:/repo/.tools/rclone/rclone.exe"
    );
    expect(toolPaths("/repo", "linux-x64").uv.replaceAll("\\", "/")).toBe(
      "/repo/.tools/uv/uv"
    );
  });

  it("puts the tools first on PATH and keeps uv, rclone and DVC to .tools/", () => {
    const paths = toolPaths("/repo", "linux-x64");
    const env = toolEnv({ Path: "/usr/bin", HOME: "/home/a" }, paths, ":");
    expect(env.Path?.split(":")[0]?.replaceAll("\\", "/")).toBe(
      "/repo/.tools/uv"
    );
    expect(env.Path?.endsWith("/usr/bin")).toBe(true);
    expect(env.PATH).toBeUndefined();
    expect(env.UV_PYTHON_PREFERENCE).toBe("only-managed");
    expect(env.RCLONE_CONFIG).toBe(paths.rcloneConf);
    expect(env.DVC_NO_ANALYTICS).toBe("1");
    expect(env.HOME).toBe("/home/a");
  });

  it("installs the pinned DVC with WebDAV through uv", () => {
    expect(dvcInstallArgs(lock)).toEqual([
      "tool",
      "install",
      "--python",
      lock.python.version,
      `dvc[webdav]==${lock.dvc.version}`,
      "--with",
      `dvc-webdav==${lock.dvc.webdav}`,
    ]);
  });
});

describe("the drive", () => {
  it("writes rclone's section for the shared drive", () => {
    const section = driveSection(drive, "id.apps", "s3cret");
    expect(section).toContain("[game-demos-drive]\ntype = drive\n");
    expect(section).toContain("team_drive = 0ABCdefGHIjkl\n");
    expect(hasSection(`x\r\n${section}`, "game-demos-drive")).toBe(true);
    expect(hasSection("[other]\n", "game-demos-drive")).toBe(false);
  });

  it("refuses until a lead names the shared drive, and refuses line breaks", () => {
    expect(() =>
      driveSection({ ...drive, sharedDriveId: null }, "a", "b")
    ).toThrow(/sharedDriveId/);
    expect(() => driveSection(drive, "a\n[evil]", "b")).toThrow(/line break/);
    expect(() => driveSection(drive, "a", "")).toThrow(/client secret/);
  });

  it("the committed settings don't name a drive yet", () => {
    const committed = JSON.parse(
      readFileSync(new URL("../assets.drive.json", import.meta.url), "utf8")
    ) as DriveSettings;
    expect(committed.sharedDriveId).toBeNull();
  });

  it("serves on loopback, with the credentials in the environment only", () => {
    const args = serveArgs(drive, 41234);
    expect(args).toEqual([
      "serve",
      "webdav",
      "game-demos-drive:dvcstore",
      "--addr",
      "127.0.0.1:41234",
    ]);
    expect(args.join(" ")).not.toMatch(/--user|--pass/);
    expect(serveEnv("dvc", "pw")).toEqual({
      RCLONE_USER: "dvc",
      RCLONE_PASS: "pw",
    });
    expect(dvcRemoteUrl(41234)).toBe("webdav://127.0.0.1:41234");
  });
});

describe("DVC targets", () => {
  it("are the game's .dvc files and dvc.yaml that exist", () => {
    const have = new Set([
      "games/live-roulette/assets/src.dvc",
      "games/live-roulette/dvc.yaml",
    ]);
    expect(dvcTargets("live-roulette", (p) => have.has(p))).toEqual([
      "games/live-roulette/assets/src.dvc",
      "games/live-roulette/dvc.yaml",
    ]);
    expect(dvcTargets("dice", () => false)).toEqual([]);
  });

  it("take only plain slugs", () => {
    expect(isSlug("live-roulette")).toBe(true);
    for (const bad of ["", "../x", "Dice", "a b", "-x", "a/b"])
      expect(isSlug(bad)).toBe(false);
  });
});
