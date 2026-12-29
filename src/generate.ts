import type { Scenarios } from "./read.ts";

/** Each runner, with the package that its test functions come from. */
export const RUNNERS = {
  bun: "bun:test",
  vitest: "vitest",
  jest: "@jest/globals",
} as const;
export type Runner = keyof typeof RUNNERS;

/**
 * Writes the test file. A sentence is only used to look up its step, so its
 * words mean nothing here. The layout is fixed, so no formatter is needed.
 */
export function generateTest(input: {
  scenarios: Scenarios;
  runner: Runner;
  /** The file name of the YAML, for the note at the top. */
  source: string;
  /** Where the test imports its steps from, such as "./banner.steps.ts". */
  steps: string;
}): string {
  const { scenarios, runner, source, steps } = input;
  const tests = scenarios.tests.map(({ test, when, expect }) =>
    [
      `  test(${quote(test)}, async () => {`,
      "    expect.hasAssertions();",
      "    await using ctx = await start();",
      ...when.map(writeCall),
      "",
      ...expect.map(writeCall),
      "  });",
    ].join("\n"),
  );
  const sentences = listSentences({ scenarios }).sort();
  return `// Generated from ${source}. Edit that file instead.
import { describe, expect, test } from ${JSON.stringify(RUNNERS[runner])};
import { start, steps } from ${JSON.stringify(steps)};

const sentences = [
${sentences.map((sentence) => `  ${quote(sentence)},`).join("\n")}
] as const;
type Step = (ctx: Awaited<ReturnType<typeof start>>) => void | Promise<void>;
const run: Record<(typeof sentences)[number], Step> = steps;

describe(${quote(scenarios.describe)}, () => {
${tests.join("\n\n")}

  test("every sentence has a step, and every step has a sentence", () => {
    expect(Object.keys(steps).sort()).toEqual([...sentences]);
  });
});
`;
}

/** Writes a first steps file, where every step fails until someone writes it. */
export function generateSteps(input: {
  scenarios: Scenarios;
  runner: Runner;
  source: string;
}): string {
  const { scenarios, runner, source } = input;
  const steps = listSentences({ scenarios }).map(
    (sentence) => `  ${quote(sentence)}: () => {
    throw new Error("This step isn't written yet");
  },`,
  );
  return `// The code behind each sentence in ${source}. This file is yours to edit.
// To check something, import \`expect\` from ${JSON.stringify(RUNNERS[runner])}.

/** What every step receives. Add what your steps need. */
type Context = AsyncDisposable;

/** Sets up each test. */
export async function start(): Promise<Context> {
  return {
    async [Symbol.asyncDispose]() {
      // Runs after each test. Close servers and delete temporary files here.
    },
  };
}

export const steps = {
${steps.join("\n")}
} satisfies Record<string, (ctx: Context) => void | Promise<void>>;
`;
}

/** Every sentence once, in the order they are first used. */
function listSentences(input: { scenarios: Scenarios }): string[] {
  const all = input.scenarios.tests.flatMap(({ when, expect }) => [
    ...when,
    ...expect,
  ]);
  return [...new Set(all)];
}

function writeCall(sentence: string): string {
  return `    await run[${quote(sentence)}](ctx);`;
}

/** Writes text as code, in the quotes that need the fewest backslashes. */
function quote(text: string): string {
  const code = JSON.stringify(text);
  if (!text.includes('"') || text.includes("'")) return code;
  return `'${code.slice(1, -1).replaceAll('\\"', '"')}'`;
}
