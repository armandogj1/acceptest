#!/usr/bin/env node
import { parseArgs } from "node:util";
import { processFolder, type Options } from "./files.ts";
import { RUNNERS, type Runner } from "./generate.ts";

const USAGE = `Usage: acceptest [folder] --runner <bun|vitest|jest> [options]

Writes name.scenarios.test.ts for every name.scenarios.yaml in the folder.

  --runner <name>             the test runner that will run the tests
  --import-extension <name>   how tests import their steps: ts (default), js or none
  --check                     write nothing, and report what is wrong or out of date
  --help                      show this text`;

const EXTENSIONS = new Map([
  ["ts", ".ts"],
  ["js", ".js"],
  ["none", ""],
]);

function isRunner(name: string): name is Runner {
  return Object.hasOwn(RUNNERS, name);
}

/** Returns null when the person asked for help. */
function readArguments(): { folder: string; options: Options } | null {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      runner: { type: "string" },
      "import-extension": { type: "string", default: "ts" },
      check: { type: "boolean", default: false },
      help: { type: "boolean", default: false },
    },
  });
  if (values.help) return null;
  const { runner = "" } = values;
  if (!isRunner(runner))
    throw new Error(
      `--runner needs one of: ${Object.keys(RUNNERS).join(", ")}`,
    );
  const importExtension = EXTENSIONS.get(values["import-extension"]);
  if (importExtension === undefined)
    throw new Error("--import-extension needs one of: ts, js, none");
  if (positionals.length > 1) throw new Error("give one folder");
  return {
    folder: positionals[0] ?? ".",
    options: { runner, importExtension, isCheck: values.check },
  };
}

try {
  const input = readArguments();
  if (input === null) console.log(USAGE);
  else {
    const { count, problems } = await processFolder(input);
    if (count === 0) problems.push(`no *.scenarios.yaml in ${input.folder}`);
    for (const problem of problems) console.error(problem);
    if (problems.length > 0) process.exitCode = 1;
    else console.log(`Scenario files checked: ${count}. All fine.`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
