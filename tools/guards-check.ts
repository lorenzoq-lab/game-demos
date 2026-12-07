// npm run guards:check: the agents' guardrails that code can check
// (docs/DEVELOPMENT.md, sections 5, 6 and 9). Fails on a lint or type
// suppression without a reason, a focused or skipped test, randomness or the
// clock read in a game's engine, and skills out of step with their Claude Code
// stubs or the tables in AGENTS.md and docs/DEVELOPMENT.md. Reads the files git
// tracks or would track; VCW's SDK copy is left as it is.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  focusProblems,
  impureEngineProblems,
  isEngineFile,
  skillProblems,
  skillTable,
  suppressionProblems,
  type Problem,
  type SkillFile,
} from "./lib/guards.ts";
import { root, say } from "./lib/run.ts";

const listed = spawnSync(
  "git",
  ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
  { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 }
);
if (listed.status !== 0) {
  say("guards:check: git ls-files failed (is this a git checkout?)");
  process.exit(2);
}
const files = listed.stdout
  .split("\0")
  .filter((path) => /\.(?:ts|tsx|mts|cts|js|mjs|cjs|jsx)$/.test(path))
  .filter((path) => !path.startsWith("packages/sdk/src/"))
  .filter((path) => existsSync(join(root, path)));

const read = (path: string): string | null =>
  existsSync(join(root, path)) ? readFileSync(join(root, path), "utf8") : null;

const problems: Problem[] = [];
for (const path of files) {
  const text = read(path) ?? "";
  problems.push(...suppressionProblems(path, text));
  if (/\.test\.[cm]?[jt]sx?$/.test(path))
    problems.push(...focusProblems(path, text));
  if (isEngineFile(path)) problems.push(...impureEngineProblems(path, text));
}

const skillsIn = (dir: string): SkillFile[] =>
  existsSync(join(root, dir))
    ? readdirSync(join(root, dir), { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => ({
          dir: entry.name,
          text: read(`${dir}/${entry.name}/SKILL.md`),
        }))
    : [];
problems.push(
  ...skillProblems({
    skills: skillsIn(".agents/skills"),
    stubs: skillsIn(".claude/skills"),
    tables: [
      {
        path: "AGENTS.md",
        names: skillTable(read("AGENTS.md") ?? "", "Skills"),
      },
      {
        path: "docs/DEVELOPMENT.md",
        names: skillTable(read("docs/DEVELOPMENT.md") ?? "", "Skills"),
      },
    ],
  })
);

for (const problem of problems)
  say(
    `${problem.path}${problem.line ? `:${problem.line}` : ""}: ${problem.message}`
  );
say(
  problems.length === 0
    ? `guards:check: ok (${files.length} code files, ${skillsIn(".agents/skills").length} skills)`
    : `guards:check: ${problems.length} problems`
);
process.exit(problems.length === 0 ? 0 : 1);
