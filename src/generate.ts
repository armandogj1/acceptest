import { toCall, toExpectation } from "./phrase.ts";
import type { Scenarios } from "./read.ts";

/** Each runner, with the package that its test functions come from. */
export const RUNNERS = {
  bun: "bun:test",
  vitest: "vitest",
  jest: "@jest/globals",
};
export type Runner = keyof typeof RUNNERS;

/** Writes the test file. The layout is fixed, so no formatter is needed. */
export function generate(input: {
  scenarios: Scenarios;
  runner: Runner;
  /** The file name of the YAML, for the note at the top. */
  source: string;
  /** Where the test imports its steps from, such as "./banner.steps.ts". */
  steps: string;
}): string {
  const { scenarios, runner, source, steps } = input;
  const names = ["start", ...findCalls(scenarios).keys()];
  const tests = scenarios.tests.map(({ test, when, expect }) =>
    [
      `  test(${JSON.stringify(test)}, async () => {`,
      "    await using ctx = await start();",
      ...when.map((phrase) => `    ${writeAction(phrase)}`),
      "",
      ...expect.map((phrase) => `    ${writeExpectation(phrase)}`),
      "  });",
    ].join("\n"),
  );
  return `// Generated from ${source}. Edit that file instead.
import { describe, expect, test } from ${JSON.stringify(RUNNERS[runner])};
import {
${names.map((name) => `  ${name},`).join("\n")}
} from ${JSON.stringify(steps)};

describe(${JSON.stringify(scenarios.describe)}, () => {
${tests.join("\n\n")}
});
`;
}

/** The functions the scenarios call, each with a phrase that calls it. */
export function findCalls(scenarios: Scenarios): Map<string, string> {
  return new Map(
    scenarios.tests.flatMap(({ when, expect }) => [
      ...when.map((phrase) => [toCall(phrase).name, phrase] as const),
      ...expect.map((phrase) => [toExpectation(phrase).name, phrase] as const),
    ]),
  );
}

function writeAction(phrase: string): string {
  const { name, values } = toCall(phrase);
  return `await ${name}(${["ctx", ...values].join(", ")});`;
}

function writeExpectation(phrase: string): string {
  const { name, values, matcher } = toExpectation(phrase);
  return `expect(await ${name}(${["ctx", ...values].join(", ")})).${matcher};`;
}
