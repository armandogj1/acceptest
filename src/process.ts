import { basename } from "node:path";
import { listFiles, readText, writeText, type DiskError } from "./disk.ts";
import { findExports, type HiddenExportsError } from "./exports.ts";
import { generate, type Runner } from "./generate.ts";
import type { PhraseError } from "./phrase.ts";
import { planTests, type Plan } from "./plan.ts";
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
  for (const path of yamlPaths) {
    const found = await processFile({ path, options });
    const messages = found.ok ? found.value : [found.error.message];
    problems.push(...messages.map((message) => `${path}: ${message}`));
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
    value: { count: yamlPaths.length, problems, linkedFolders },
  };
}

/**
 * Writes the test, or compares it with `isCheck`. The test is written even when
 * the steps don't match it yet, and the list says what is left to do.
 */
async function processFile(input: {
  path: string;
  options: Options;
}): Promise<
  Result<string[], DiskError | LayoutError | PhraseError | HiddenExportsError>
> {
  const { path, options } = input;
  const base = path.slice(0, -YAML_SUFFIX.length);
  const testPath = `${base}${TEST_SUFFIX}`;

  const source = await readText({ path });
  if (!source.ok) return source;
  const scenarios = readScenarios({ source: source.value ?? "" });
  if (!scenarios.ok) return scenarios;
  const plan = planTests({ scenarios: scenarios.value });
  if (!plan.ok) return plan;

  const stepsPath = `${base}.steps.ts`;
  const steps = await readText({ path: stepsPath });
  if (!steps.ok) return steps;
  const exports = findExports({ code: steps.value ?? "" });
  if (!exports.ok) return exports;
  const problems = compareSteps({
    plan: plan.value,
    exports: exports.value,
    file: basename(stepsPath),
  });

  const code = generate({
    plan: plan.value,
    runner: options.runner,
    source: basename(path),
    steps: `./${basename(base)}.steps${options.importExtension}`,
  });
  const current = await readText({ path: testPath });
  if (!current.ok) return current;
  // Git can check files out with Windows line endings.
  if (current.value?.replaceAll("\r\n", "\n") === code)
    return { ok: true, value: problems };
  if (options.isCheck) {
    const outdated = `${basename(testPath)} is not what this file generates`;
    return { ok: true, value: [...problems, outdated] };
  }
  const written = await writeText({ path: testPath, text: code });
  return written.ok ? { ok: true, value: problems } : written;
}

function compareSteps(input: {
  plan: Plan;
  exports: string[];
  /** The name of the steps file. */
  file: string;
}): string[] {
  const { plan, exports, file } = input;
  const missing = [...plan.steps]
    .filter(([name]) => !exports.includes(name))
    .map(([name, phrase]) => `"${phrase}" needs ${name}() in ${file}`);
  if (!exports.includes("start"))
    missing.push(`${file} needs start(), which sets up each test`);
  const unused = exports
    .filter((name) => name !== "start" && !plan.steps.has(name))
    .map((name) => `${name}() in ${file} is not used by any phrase`);
  return [...missing, ...unused];
}
