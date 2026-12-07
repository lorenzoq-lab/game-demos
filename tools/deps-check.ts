// npm run deps:check: the packages with newer versions than the ones pinned,
// for reading (npm outdated). It informs and never fails: upgrading a package
// is the owner's decision (docs/DEVELOPMENT.md, section 4). Run through npm,
// which says where its own CLI is; npm is never started through a shell.
import { runNode, say } from "./lib/run.ts";

const npm = process.env.npm_execpath;
if (!npm) {
  say("deps:check: run it as npm run deps:check");
  process.exit(2);
}
const code = runNode(npm, ["outdated"]);
say(
  code === 0
    ? "deps:check: every package is at its latest version"
    : "deps:check: the packages above have newer versions (this check informs; it doesn't fail)"
);
