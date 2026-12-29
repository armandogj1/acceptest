import { basename } from "node:path";
import { listFiles, readText, writeText, type DiskError } from "./disk.ts";
import { generateSteps, generateTest, type Runner } from "./generate.ts";
import { readScenarios, type LayoutError } from "./read.ts";
import type { Result } from "./result.ts";

const YAML_SUFFIX = ".scenarios.yaml";
const SHORT_YAML_SUFFIX = ".scenarios.yml";
const TEST_SUFFIX = ".scenarios.test.ts";

export type Options = {
  runner: Runner;
  /** What follows "./name.steps" in the import: ".ts", ".js" or nothing. */
  importExtension: string;
  /** Write nothing, and report tests that are out of date. */
  isCheck: boolean;
};

export type Report = {
  /** How many scenario files there are. */
  count: number;
  /** What to fix, each with the file it is in. */
  problems: string[];
  /** Folders that were left out, because they are links. */
  linkedFolders: string[];
  /** Steps files that didn't exist yet. Their steps still have to be written. */
  createdSteps: string[];
};

/** Handles every scenario file in a folder. */
export async function processFolder(input: {
  folder: string;
  options: Options;
}): Promise<Result<Report, DiskError>> {
  const { folder, options } = input;
  const listed = await listFiles({ folder });
  if (!listed.ok) return listed;
  const { files, linkedFolders } = listed.value;
  const yamlPaths = files.filter((path) => path.endsWith(YAML_SUFFIX));
  const problems: string[] = [];
  const createdSteps: string[] = [];
  for (const path of yamlPaths) {
    const processed = await processFile({ path, options });
    if (!processed.ok) {
      problems.push(`${path}: ${processed.error.message}`);
      continue;
    }
    const { outdated, created } = processed.value;
    problems.push(...outdated.map((message) => `${path}: ${message}`));
    if (created !== null) createdSteps.push(created);
  }
  for (const path of files) {
    if (path.endsWith(SHORT_YAML_SUFFIX))
      problems.push(
        `${path}: rename this file so that it ends in ${YAML_SUFFIX}`,
      );
    if (!path.endsWith(TEST_SUFFIX)) continue;
    const source = path.slice(0, -TEST_SUFFIX.length) + YAML_SUFFIX;
    if (!yamlPaths.includes(source))
      problems.push(
        `${path}: ${basename(source)} is gone, so delete this file`,
      );
  }
  return {
    ok: true,
    value: { count: yamlPaths.length, problems, linkedFolders, createdSteps },
  };
}

/**
 * Writes the test, and the steps file when there is none. With `isCheck` it
 * writes nothing and says what is out of date. It never changes a steps file.
 * Whether the steps match the sentences is checked by the test itself.
 */
async function processFile(input: {
  path: string;
  options: Options;
}): Promise<
  Result<
    { outdated: string[]; created: string | null },
    DiskError | LayoutError
  >
> {
  const { path, options } = input;
  const base = path.slice(0, -YAML_SUFFIX.length);
  const testPath = `${base}${TEST_SUFFIX}`;
  const stepsPath = `${base}.steps.ts`;

  const text = await readText({ path });
  if (!text.ok) return text;
  const read = readScenarios({ source: text.value ?? "" });
  if (!read.ok) return read;
  const scenarios = read.value;
  const source = basename(path);
  const code = generateTest({
    scenarios,
    runner: options.runner,
    source,
    steps: `./${basename(base)}.steps${options.importExtension}`,
  });

  const test = await readText({ path: testPath });
  if (!test.ok) return test;
  const steps = await readText({ path: stepsPath });
  if (!steps.ok) return steps;
  // Git can check files out with Windows line endings.
  const isCurrent = test.value?.replaceAll("\r\n", "\n") === code;
  const hasSteps = steps.value !== null;

  if (options.isCheck) {
    const outdated: string[] = [];
    if (!isCurrent)
      outdated.push(`${basename(testPath)} is not what this file generates`);
    if (!hasSteps) outdated.push(`${basename(stepsPath)} is missing`);
    return { ok: true, value: { outdated, created: null } };
  }
  if (!isCurrent) {
    const written = await writeText({ path: testPath, text: code });
    if (!written.ok) return written;
  }
  if (!hasSteps) {
    const written = await writeText({
      path: stepsPath,
      text: generateSteps({ scenarios, runner: options.runner, source }),
    });
    if (!written.ok) return written;
  }
  return {
    ok: true,
    value: { outdated: [], created: hasSteps ? null : stepsPath },
  };
}
