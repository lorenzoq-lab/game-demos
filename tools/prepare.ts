// npm's prepare step (npm install runs it): installs the git hooks with husky
// where there is a git checkout to install them in. Without one (a source
// archive) or without husky (a production install) it says so and carries on:
// hooks are a developer's aid, never a reason for an install to fail.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { root, runNode, say } from "./lib/run.ts";

const husky = join(root, "node_modules", "husky", "bin.js");
if (!existsSync(join(root, ".git"))) {
  say("prepare: no git checkout here, so no git hooks");
} else if (!existsSync(husky)) {
  say("prepare: husky isn't installed, so no git hooks");
} else if (runNode(husky, []) !== 0) {
  say("prepare: husky couldn't install the git hooks (see above)");
}
