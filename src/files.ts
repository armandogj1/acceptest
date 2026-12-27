import { readdir, readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { findExports } from "./exports.ts";
import { findCalls, generate, type Runner } from "./generate.ts";
import { readScenarios, type Scenarios } from "./read.ts";

const YAML_SUFFIX = ".scenarios.yaml";
const TEST_SUFFIX = ".scenarios.test.ts";

export type Options = {
  runner: Runner;
  /** What follows "./name.steps" in the import: ".ts", ".js" or nothing. */
  importExtension: string;
  /** Write nothing, and report tests that are out of date. */
  isCheck: boolean;
};

/** Handles every scenario file in a folder and the folders within it. */
export async function processFolder(input: {
  folder: string;
  options: Options;
}): Promise<{ count: number; problems: string[] }> {
  const paths = await findFiles(input.folder);
  const yamlPaths = paths.filter((path) => path.endsWith(YAML_SUFFIX));
  const problems: string[] = [];
  for (const path of yamlPaths) {
    const found = await processFile({ path, options: input.options });
    problems.push(...found.map((problem) => `${path}: ${problem}`));
  }
  for (const path of paths) {
    if (!path.endsWith(TEST_SUFFIX)) continue;
    const source = path.slice(0, -TEST_SUFFIX.length) + YAML_SUFFIX;
    if (!yamlPaths.includes(source))
      problems.push(
        `${path}: ${basename(source)} is gone, so delete this file`,
      );
  }
  return { count: yamlPaths.length, problems };
}

/** Skips installed packages and hidden folders. */
async function findFiles(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { withFileTypes: true });
  const found = await Promise.all(
    entries.map(async (entry) => {
      const path = join(folder, entry.name);
      if (!entry.isDirectory()) return [path];
      const isSkipped =
        entry.name === "node_modules" || entry.name.startsWith(".");
      return isSkipped ? [] : findFiles(path);
    }),
  );
  return found.flat().sort();
}

async function processFile(input: {
  path: string;
  options: Options;
}): Promise<string[]> {
  const { path, options } = input;
  const base = path.slice(0, -YAML_SUFFIX.length);
  const testPath = `${base}${TEST_SUFFIX}`;
  try {
    const scenarios = readScenarios(await readFile(path, "utf8"));
    const code = generate({
      scenarios,
      runner: options.runner,
      source: basename(path),
      steps: `./${basename(base)}.steps${options.importExtension}`,
    });
    const problems = await compareSteps({
      scenarios,
      path: `${base}.steps.ts`,
    });
    const current = await readOrNull(testPath);
    // Git can check files out with Windows line endings.
    if (current?.replaceAll("\r\n", "\n") !== code) {
      if (options.isCheck)
        problems.push(`${basename(testPath)} is not what this file generates`);
      else await writeFile(testPath, code);
    }
    return problems;
  } catch (error) {
    return [error instanceof Error ? error.message : String(error)];
  }
}

async function compareSteps(input: {
  scenarios: Scenarios;
  path: string;
}): Promise<string[]> {
  const file = basename(input.path);
  const code = await readOrNull(input.path);
  const exports = findExports(code ?? "");
  const calls = findCalls(input.scenarios);
  const problems = [...calls]
    .filter(([name]) => !exports.includes(name))
    .map(([name, phrase]) => `"${phrase}" needs ${name}() in ${file}`);
  if (!exports.includes("start"))
    problems.push(`${file} needs start(), which sets up each test`);
  for (const name of exports) {
    if (name !== "start" && !calls.has(name))
      problems.push(`${name}() in ${file} is not used by any phrase`);
  }
  return problems;
}

async function readOrNull(path: string): Promise<string | null> {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT")
      return null;
    throw error;
  }
}
