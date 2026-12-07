// The rules guards:check applies (docs/DEVELOPMENT.md, sections 5, 6 and 9):
// no check weakened without a reason, no randomness or clock of its own in a
// game's engine, and the agents' skills in step with their stubs and the
// tables that list them. Pure: tools/guards-check.ts reads the files.

export type Problem = { path: string; line?: number; message: string };

const DIRECTIVE =
  /(?:\/\/|\/\*)\s*(eslint-disable(?:-next-line|-line)?|@ts-expect-error|@ts-ignore|@ts-nocheck)\b(.*)$/;

/** Whether a line is only a comment that isn't itself a directive. */
function isReasonComment(line: string): boolean {
  const text = line.trim();
  if (!/^(?:\/\/|\/\*|\*)/.test(text)) return false;
  return !DIRECTIVE.test(text);
}

/**
 * Lint and type suppressions without a reason. A reason is written after the
 * directive (`-- why` for ESLint, any text for `@ts-expect-error`) or as a
 * comment on the line above. `@ts-ignore` and `@ts-nocheck` are never allowed.
 */
export function suppressionProblems(path: string, text: string): Problem[] {
  const problems: Problem[] = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    const match = DIRECTIVE.exec(line);
    if (!match) return;
    const directive = match[1] ?? "";
    const rest = match[2] ?? "";
    const at = { path, line: index + 1 };
    if (directive === "@ts-ignore" || directive === "@ts-nocheck") {
      problems.push({
        ...at,
        message: `${directive} is not allowed: use @ts-expect-error with a reason`,
      });
      return;
    }
    const tail = rest.replace(/\*\/\s*$/, "").trim();
    // A file-wide disable switches rules off for every line: it names them.
    if (directive === "eslint-disable" && !tail.split("--")[0]!.trim()) {
      problems.push({
        ...at,
        message: "a file-wide eslint-disable must name the rules it turns off",
      });
      return;
    }
    const reasonAfter = directive.startsWith("eslint")
      ? /--\s*\S/.test(tail)
      : tail.length > 0;
    const above = index > 0 ? lines[index - 1]! : "";
    if (!reasonAfter && !isReasonComment(above)) {
      problems.push({
        ...at,
        message: `${directive} without a reason (after "--", or a comment on the line above)`,
      });
    }
  });
  return problems;
}

const FOCUS =
  /\b(?:it|test|describe|suite|bench)(?:\s*\.\s*(?:concurrent|sequential|each|for|fails)\b)*\s*\.\s*(?:only|skip|todo|skipIf|runIf)\b|\b(?:xit|xtest|xdescribe|fit|fdescribe)\s*\(/g;

/**
 * Focused, skipped, conditional or to-do tests in a test file, also when the
 * call is split across lines (`it` on one line, `.skip(` on the next).
 */
export function focusProblems(path: string, text: string): Problem[] {
  const code = text
    .split(/\r?\n/)
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
  const problems: Problem[] = [];
  const lines = new Set<number>();
  const source = text.split(/\r?\n/);
  for (const match of code.matchAll(FOCUS)) {
    const line = code
      .slice(0, match.index + match[0].length)
      .split("\n").length;
    if (lines.has(line)) continue;
    // A conditional test is fine with its reason as a comment on the line
    // above (a test that needs a file only some machines have, say).
    const conditional = /(?:skipIf|runIf)$/.test(match[0]);
    if (conditional && line > 1 && isReasonComment(source[line - 2]!)) continue;
    lines.add(line);
    problems.push({
      path,
      line,
      message: "a focused, skipped, conditional or to-do test: run every test",
    });
  }
  return problems;
}

const IMPURE =
  /\bMath\.random\b|\bDate\.now\b|\bnew Date\(|\bperformance\.now\b|\bgetRandomValues\b|\brandomUUID\b|\brandomInt\b|\brandomBytes\b/;

/** Whether a path is a game engine's code: games/<slug>/rules or server, not a test. */
export function isEngineFile(path: string): boolean {
  return (
    /^games\/[^/]+\/(?:rules|server)\//.test(path) &&
    !/\.test\.tsx?$/.test(path)
  );
}

/**
 * Randomness or the clock read inside an engine. The service passes both in
 * (docs/ARCHITECTURE.md, section 5), so outcomes can be replayed and tested.
 */
export function impureEngineProblems(path: string, text: string): Problem[] {
  const problems: Problem[] = [];
  text.split(/\r?\n/).forEach((line, index) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("//") || trimmed.startsWith("*")) return;
    const code = line.replace(/\/\/.*$/, "");
    if (IMPURE.test(code)) {
      problems.push({
        path,
        line: index + 1,
        message:
          "randomness or the clock read in an engine: use the RNG and the time the service passes in",
      });
    }
  });
  return problems;
}

export type SkillFile = { dir: string; text: string | null };

/** A SKILL.md's frontmatter fields, or null when it has none. */
export function frontmatter(text: string): Record<string, string> | null {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  if (!match) return null;
  const fields: Record<string, string> = {};
  for (const line of match[1]!.split(/\r?\n/)) {
    const field = /^([a-z-]+):\s*(.*)$/.exec(line);
    if (field) fields[field[1]!] = field[2]!.trim();
  }
  return fields;
}

/** The skill names in a Markdown table's first column, under the heading that contains `heading`. */
export function skillTable(markdown: string, heading: string): string[] {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex(
    (line) => /^#{1,6} /.test(line) && line.includes(heading)
  );
  if (start < 0) return [];
  const level = /^#+/.exec(lines[start]!)![0].length;
  const names: string[] = [];
  for (const line of lines.slice(start + 1)) {
    const next = /^(#+) /.exec(line);
    if (next && next[1]!.length <= level) break;
    const row = /^\|\s*`([a-z0-9-]+)`\s*\|/.exec(line);
    if (row) names.push(row[1]!);
  }
  return names;
}

const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * The shared skills (`.agents/skills/<name>/SKILL.md`), their Claude Code
 * stubs (`.claude/skills/<name>/SKILL.md`) and the tables that list them.
 */
export function skillProblems(input: {
  skills: readonly SkillFile[];
  stubs: readonly SkillFile[];
  tables: readonly { path: string; names: readonly string[] }[];
}): Problem[] {
  const problems: Problem[] = [];
  const names = input.skills.map((skill) => skill.dir).sort();
  for (const skill of input.skills) {
    const path = `.agents/skills/${skill.dir}/SKILL.md`;
    if (skill.text === null) {
      problems.push({ path, message: "missing" });
      continue;
    }
    const fields = frontmatter(skill.text);
    if (!fields) {
      problems.push({
        path,
        message: "no frontmatter (--- name, description ---)",
      });
      continue;
    }
    if (fields.name !== skill.dir)
      problems.push({
        path,
        message: `name "${fields.name ?? ""}" is not the folder's name, ${skill.dir}`,
      });
    if (!SKILL_NAME.test(skill.dir) || skill.dir.length > 64)
      problems.push({
        path,
        message:
          "the name is lowercase words joined by hyphens, at most 64 characters",
      });
    const description = fields.description ?? "";
    if (!description) problems.push({ path, message: "no description" });
    if (description.length > 1024)
      problems.push({
        path,
        message: "the description is over 1024 characters",
      });
    if (/[<>]/.test(description))
      problems.push({
        path,
        message: "angle brackets in the description: some agents refuse them",
      });

    const stubPath = `.claude/skills/${skill.dir}/SKILL.md`;
    const stub = input.stubs.find((s) => s.dir === skill.dir);
    if (!stub || stub.text === null) {
      problems.push({
        path: stubPath,
        message: "missing: Claude Code finds skills only through it",
      });
      continue;
    }
    const stubFields = frontmatter(stub.text);
    if (
      stubFields?.name !== fields.name ||
      stubFields?.description !== description
    )
      problems.push({
        path: stubPath,
        message: `its name and description differ from ${path}'s`,
      });
    if (!stub.text.includes(path))
      problems.push({ path: stubPath, message: `doesn't point at ${path}` });
  }
  for (const stub of input.stubs) {
    if (!names.includes(stub.dir))
      problems.push({
        path: `.claude/skills/${stub.dir}/SKILL.md`,
        message: "a stub with no skill in .agents/skills/",
      });
  }
  for (const table of input.tables) {
    const listed = [...table.names].sort();
    const missing = names.filter((name) => !listed.includes(name));
    const extra = listed.filter((name) => !names.includes(name));
    if (missing.length > 0)
      problems.push({
        path: table.path,
        message: `the skills table leaves out ${missing.join(", ")}`,
      });
    if (extra.length > 0)
      problems.push({
        path: table.path,
        message: `the skills table lists ${extra.join(", ")}, which don't exist`,
      });
  }
  return problems;
}
