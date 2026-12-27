import type { Call } from "./phrase.ts";
import type { Plan } from "./plan.ts";

/** Each runner, with the package that its test functions come from. */
export const RUNNERS = {
  bun: "bun:test",
  vitest: "vitest",
  jest: "@jest/globals",
} as const;
export type Runner = keyof typeof RUNNERS;

/** Writes the test file. The layout is fixed, so no formatter is needed. */
export function generate(input: {
  plan: Plan;
  runner: Runner;
  /** The file name of the YAML, for the note at the top. */
  source: string;
  /** Where the test imports its steps from, such as "./banner.steps.ts". */
  steps: string;
}): string {
  const { plan, runner, source, steps } = input;
  const names = ["start", ...plan.steps.keys()];
  const tests = plan.tests.map(({ test, actions, expectations }) =>
    [
      `  test(${JSON.stringify(test)}, async () => {`,
      "    await using ctx = await start();",
      ...actions.map((call) => `    await ${writeCall(call)};`),
      "",
      ...expectations.map(
        (call) => `    expect(await ${writeCall(call)}).${call.matcher};`,
      ),
      "  });",
    ].join("\n"),
  );
  return `// Generated from ${source}. Edit that file instead.
import { describe, expect, test } from ${JSON.stringify(RUNNERS[runner])};
import {
${names.map((name) => `  ${name},`).join("\n")}
} from ${JSON.stringify(steps)};

describe(${JSON.stringify(plan.describe)}, () => {
${tests.join("\n\n")}
});
`;
}

function writeCall({ name, values }: Call): string {
  return `${name}(${["ctx", ...values].join(", ")})`;
}
