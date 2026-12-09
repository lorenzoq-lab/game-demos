// The env:check decisions: Node's version, the install against the lockfile,
// the git hooks and tech-core.
import { describe, expect, it } from "vitest";
import {
  hooksFinding,
  installFinding,
  nodeFinding,
  requiredMajor,
  techCoreFinding,
} from "./env-check";

describe("nodeFinding", () => {
  it("reads the lowest major version engines allows", () => {
    expect(requiredMajor(">=24")).toBe(24);
    expect(requiredMajor(" >= 22.3")).toBe(22);
    expect(requiredMajor(undefined)).toBeNull();
  });
  it("passes Node at or above it, and fails one below", () => {
    expect(nodeFinding("v24.15.0", ">=24")).toBeNull();
    expect(nodeFinding("v26.1.0", ">=24")).toBeNull();
    expect(nodeFinding("v22.11.0", ">=24")).toMatchObject({
      level: "problem",
      message: expect.stringMatching(/older than 24/),
    });
  });
});

describe("installFinding", () => {
  const lock = {
    "": { version: "0.0.0" },
    "node_modules/a": { version: "1.0.0" },
    "node_modules/b-linux-x64": { version: "2.0.0", optional: true },
    "node_modules/@casino/game-x": { resolved: "games/x", link: true },
    "games/x": { version: "0.0.0" },
  };
  const installed = {
    "node_modules/a": { version: "1.0.0" },
    "node_modules/@casino/game-x": { resolved: "games/x", link: true },
    "games/x": { version: "0.0.0" },
  };

  it("passes an install of the lockfile, other platforms' optional builds left out", () => {
    expect(installFinding(lock, installed)).toBeNull();
  });
  it("wants an install when there is none", () => {
    expect(installFinding(lock, null)?.message).toMatch(
      /aren't installed: run npm install/
    );
  });
  it("finds a changed version, a missing package and an extra one", () => {
    const pulled = {
      ...lock,
      "node_modules/a": { version: "1.1.0" },
      "node_modules/c": { version: "3.0.0" },
    };
    const leftover = {
      ...installed,
      "node_modules/gone": { version: "0.1.0" },
    };
    const finding = installFinding(pulled, leftover);
    expect(finding?.level).toBe("problem");
    expect(finding?.message).toMatch(
      /don't match package-lock.json \(a, c, gone\): run npm install/
    );
  });
  it("finds a link that points elsewhere", () => {
    const moved = {
      ...installed,
      "node_modules/@casino/game-x": { resolved: "games/y", link: true },
    };
    expect(installFinding(lock, moved)?.message).toMatch(/@casino\/game-x/);
  });
});

describe("hooksFinding", () => {
  it("passes husky's hooks path, and fails anything else", () => {
    expect(hooksFinding(".husky/_\n")).toBeNull();
    expect(hooksFinding(null)?.level).toBe("problem");
    expect(hooksFinding(".git/hooks")?.message).toMatch(/hooks aren't on/);
  });
});

describe("techCoreFinding", () => {
  it("only warns when tech-core is missing", () => {
    expect(techCoreFinding(true)).toBeNull();
    expect(techCoreFinding(false)?.level).toBe("warning");
  });
});
