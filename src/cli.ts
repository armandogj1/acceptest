#!/usr/bin/env node
import { readArguments, USAGE } from "./arguments.ts";
import { processFolder, type Options } from "./process.ts";

/** Returns whether everything is fine. */
async function run(input: {
  folder: string;
  options: Options;
}): Promise<boolean> {
  const processed = await processFolder(input);
  if (!processed.ok) {
    console.error(processed.error.message);
    return false;
  }
  const { count, problems, linkedFolders, createdSteps } = processed.value;
  for (const folder of linkedFolders)
    console.error(`${folder}: skipped, because it is a link to another folder`);
  for (const path of createdSteps)
    console.error(`${path}: created, and its steps are yours to write`);
  for (const problem of problems) console.error(problem);
  if (count === 0) console.error(`no *.scenarios.yaml in ${input.folder}`);
  if (count === 0 || problems.length > 0) return false;
  console.log(`Scenario files: ${count}. Their tests are up to date.`);
  return true;
}

const command = readArguments({ args: process.argv.slice(2) });
if (!command.ok) {
  console.error(command.error.message);
  process.exitCode = 1;
} else if (command.value.kind === "help") {
  console.log(USAGE);
} else if (!(await run(command.value))) {
  process.exitCode = 1;
}
