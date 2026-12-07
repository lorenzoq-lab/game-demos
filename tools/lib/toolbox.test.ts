// The artist tooling's decisions: never runs a download, uv, DVC or rclone.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  accountProblem,
  download,
  DRIVE_SETTINGS_MISSING,
  driveSection,
  driveToken,
  folderAccess,
  folderApiUrl,
  folderLink,
  dvcInstallArgs,
  dvcRemoteUrl,
  dvcTargets,
  hasSection,
  isSlug,
  loadDriveSettings,
  parseDomain,
  parseFolderId,
  platformKey,
  serveArgs,
  serveEnv,
  settingsProblem,
  SetupError,
  signInArgs,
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
  folderId: "1AbCdEfGhIjKlMnOpQrStUvWxYz012345",
  clientId: "123-abc.apps.googleusercontent.com",
  clientSecret: "GOCSPX-test",
  workspaceDomain: "example.com",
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

describe("the drive's settings", () => {
  // The real file is kept out of git; only its template is committed.
  it("have a committed template with every setting", () => {
    const example = JSON.parse(
      readFileSync(
        new URL("../assets.drive.example.json", import.meta.url),
        "utf8"
      )
    ) as Record<string, unknown>;
    expect(Object.keys(example).filter((k) => k !== "$comment")).toEqual(
      Object.keys(drive)
    );
  });

  it("are loaded from the file's text, and refused with a reason that never quotes them", () => {
    expect(loadDriveSettings(JSON.stringify(drive))).toEqual({ drive });
    expect(loadDriveSettings(null)).toEqual({
      problem: DRIVE_SETTINGS_MISSING,
    });
    expect(DRIVE_SETTINGS_MISSING).toMatch(/isn't in git.*example/);
    expect(loadDriveSettings("{nope")).toEqual({
      problem: "tools/assets.drive.json isn't valid JSON",
    });
    expect(loadDriveSettings("[]")).toEqual({
      problem: "tools/assets.drive.json isn't a JSON object",
    });
    expect(loadDriveSettings("{}")).toEqual({
      problem: expect.stringMatching(/needs remote, folderId/),
    });
    const leaky = loadDriveSettings(
      JSON.stringify({ ...drive, clientSecret: "has a space" })
    );
    expect(JSON.stringify(leaky)).not.toContain("has a space");
  });

  it("take a folder's ID or its URL", () => {
    expect(parseFolderId(" 1AbCdEfGhIjKlMnOpQr ")).toBe("1AbCdEfGhIjKlMnOpQr");
    expect(
      parseFolderId(
        "https://drive.google.com/drive/u/0/folders/1AbCdEfGhIjKlMnOpQr?usp=drive_link"
      )
    ).toBe("1AbCdEfGhIjKlMnOpQr");
    for (const bad of ["", "short", "has space in it", "a/b/c/d/e/f"])
      expect(parseFolderId(bad)).toBeNull();
  });

  it("take a domain, @domain or an address in it", () => {
    expect(parseDomain("Example.com")).toBe("example.com");
    expect(parseDomain("@example.com")).toBe("example.com");
    expect(parseDomain("ana@studio.example.com")).toBe("studio.example.com");
    for (const bad of ["", "example", "exa mple.com", "@"])
      expect(parseDomain(bad)).toBeNull();
  });

  it("refuse a bad folder, client, remote or domain", () => {
    expect(settingsProblem(drive)).toBeNull();
    expect(settingsProblem({ ...drive, workspaceDomain: null })).toBeNull();
    expect(
      settingsProblem({ ...drive, clientId: null, clientSecret: null })
    ).toBeNull();
    expect(settingsProblem({ ...drive, clientSecret: null })).toMatch(
      /both set or both null/
    );
    expect(settingsProblem({ ...drive, clientId: "123-abc" })).toMatch(
      /clientId/
    );
    expect(settingsProblem({ ...drive, clientSecret: "a b" })).toMatch(
      /clientSecret/
    );
    expect(settingsProblem({ ...drive, folderId: "x" })).toMatch(/folderId/);
    expect(settingsProblem({ ...drive, remote: "a b" })).toMatch(/remote/);
    expect(
      settingsProblem({ ...drive, workspaceDomain: "Example.com" })
    ).toMatch(/workspaceDomain/);
  });
});

describe("the drive's connection", () => {
  it("writes rclone's section from the shared config: the team's client and folder", () => {
    expect(driveSection(drive)).toBe(
      [
        "[game-demos-drive]",
        "type = drive",
        "client_id = 123-abc.apps.googleusercontent.com",
        "client_secret = GOCSPX-test",
        "scope = drive",
        `root_folder_id = ${drive.folderId}`,
        "",
      ].join("\n")
    );
    expect(driveSection(drive)).not.toContain("team_drive");
    expect(hasSection(`x\r\n${driveSection(drive)}`, "game-demos-drive")).toBe(
      true
    );
    expect(hasSection("[other]\n", "game-demos-drive")).toBe(false);
  });

  it("refuses bad settings, and refuses without the team's client", () => {
    expect(() => driveSection({ ...drive, folderId: "no" })).toThrow(
      /folderId/
    );
    expect(() => driveSection({ ...drive, remote: "a]\n[b" })).toThrow(
      /remote/
    );
    expect(() =>
      driveSection({ ...drive, clientId: null, clientSecret: null })
    ).toThrow(/no clientId and clientSecret yet/);
  });

  it("serves on loopback, with the credentials in the environment only", () => {
    const args = serveArgs(drive, 41234);
    expect(args).toEqual([
      "serve",
      "webdav",
      "game-demos-drive:",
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

describe("the person's sign-in", () => {
  const conf = [
    "[other]",
    "type = drive",
    'token = {"access_token":"not-this-one"}',
    "",
    "[game-demos-drive]",
    "type = drive",
    "scope = drive",
    'token = {"access_token":"ya29.abc","expiry":"2026-12-07T10:00:00Z"}',
    "",
  ].join("\r\n");

  it("signs in through the browser, answering rclone's questions with their defaults", () => {
    expect(signInArgs("game-demos-drive")).toEqual([
      "config",
      "reconnect",
      "game-demos-drive:",
      "--auto-confirm",
    ]);
  });

  it("reads the drive's own access token", () => {
    expect(driveToken(conf, "game-demos-drive")).toBe("ya29.abc");
    expect(driveToken(conf, "missing")).toBeNull();
    expect(
      driveToken("[game-demos-drive]\ntoken = {bad}", "game-demos-drive")
    ).toBeNull();
  });

  it("asks Drive about the team folder itself, on any drive", () => {
    expect(folderLink("1AbCdEfGhIjKlMnOpQr")).toBe(
      "https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQr"
    );
    const url = new URL(folderApiUrl("1AbCdEfGhIjKlMnOpQr"));
    expect(url.pathname).toBe("/drive/v3/files/1AbCdEfGhIjKlMnOpQr");
    expect(url.searchParams.get("supportsAllDrives")).toBe("true");
    expect(url.searchParams.get("fields")).toContain("canAddChildren");
  });

  it("tells what the account can do with the folder", () => {
    const folder = "application/vnd.google-apps.folder";
    expect(
      folderAccess(200, {
        name: "Game sources",
        mimeType: folder,
        capabilities: { canAddChildren: true },
      })
    ).toEqual({ kind: "ok", name: "Game sources" });
    expect(
      folderAccess(200, {
        name: "Game sources",
        mimeType: folder,
        capabilities: { canAddChildren: false },
      })
    ).toEqual({ kind: "read-only", name: "Game sources" });
    expect(folderAccess(200, { mimeType: "image/png" })).toEqual({
      kind: "not-a-folder",
    });
    expect(folderAccess(404, {})).toEqual({ kind: "not-found" });
    expect(folderAccess(401, {})).toEqual({ kind: "signed-out" });
    expect(folderAccess(403, {})).toEqual({ kind: "error", status: 403 });
    expect(folderAccess(200, null)).toEqual({ kind: "error", status: 200 });
  });

  it("accepts only the Workspace's accounts", () => {
    expect(accountProblem("Ana@Example.com", "example.com")).toBeNull();
    expect(accountProblem("ana@gmail.com", "example.com")).toBe(
      "ana@gmail.com isn't a example.com Google Workspace account"
    );
    expect(accountProblem("ana@sub.example.com", "example.com")).toMatch(
      /isn't/
    );
    expect(accountProblem("", "example.com")).toMatch(/didn't give/);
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
