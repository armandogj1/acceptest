// Runs the generated tests, because what matters is when they fail.
import { expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { generateSteps, generateTest } from "../src/generate.ts";
import { readScenarios, type Scenarios } from "../src/read.ts";

const YAML = `describe: a door
tests:
  - test: it opens
    when: someone pushes it
    expect:
      - the door is not "closed"
      - 1 person can get in
`;
const PUSH = `"someone pushes it": (ctx) => { ctx.isOpen = true; }`;
const OPEN = `'the door is not "closed"': (ctx) => { expect(ctx.isOpen).toBe(true); }`;
const ENTER = `"1 person can get in": (ctx) => { expect(ctx.isOpen).toBe(true); }`;

function read(source: string): Scenarios {
  const scenarios = readScenarios({ source });
  if (!scenarios.ok) throw scenarios.error;
  return scenarios.value;
}

function writeSteps(...steps: string[]): string {
  return `import { expect } from "bun:test";
type Context = AsyncDisposable & { isOpen: boolean };
export async function start(): Promise<Context> {
  return { isOpen: false, async [Symbol.asyncDispose]() {} };
}
export const steps = {
${steps.join(",\n")}
} satisfies Record<string, (ctx: Context) => void | Promise<void>>;
`;
}

/** Runs and type-checks the generated test with these steps. */
async function run(input: { yaml: string; steps: string }): Promise<{
  tests: string;
  testsPass: boolean;
  typesPass: boolean;
}> {
  // Within the project, so that the types of Bun are found.
  const folder = await mkdtemp(join(import.meta.dir, "generated-"));
  try {
    const code = generateTest({
      scenarios: read(input.yaml),
      runner: "bun",
      source: "a.scenarios.yaml",
      steps: "./a.steps.ts",
    });
    await writeFile(join(folder, "a.scenarios.test.ts"), code);
    await writeFile(join(folder, "a.steps.ts"), input.steps);
    await writeFile(
      join(folder, "tsconfig.json"),
      '{ "extends": "../../tsconfig.json" }',
    );
    const options = { cwd: folder, env: { ...process.env, NO_COLOR: "1" } };
    const tests = Bun.spawnSync([process.execPath, "test"], options);
    const types = Bun.spawnSync([process.execPath, "check"], options);
    return {
      tests: `${tests.stdout.toString()}${tests.stderr.toString()}`,
      testsPass: tests.success,
      typesPass: types.success,
    };
  } finally {
    await rm(folder, { recursive: true });
  }
}

test("tests pass when every sentence has a step that holds", async () => {
  const steps = writeSteps(PUSH, OPEN, ENTER);
  const result = await run({ yaml: YAML, steps });
  expect(result.tests).toContain(" 2 pass");
  expect(result).toMatchObject({ testsPass: true, typesPass: true });
});

test("each test waits for its steps, and then cleans up", async () => {
  const steps = writeSteps(
    `"someone pushes it": async (ctx) => { await Bun.sleep(1); ctx.isOpen = true; }`,
    OPEN,
    `"1 person can get in": () => { console.log("last step"); }`,
  ).replace(
    "asyncDispose]() {}",
    `asyncDispose]() { console.log("clean up"); }`,
  );
  const result = await run({ yaml: YAML, steps });
  expect(result).toMatchObject({ testsPass: true, typesPass: true });
  expect(result.tests).toMatch(/last step\s+clean up/);
});

test("a sentence without a step fails, and is named", async () => {
  const steps = writeSteps(PUSH, OPEN);
  const result = await run({ yaml: YAML, steps });
  expect(result).toMatchObject({ testsPass: false, typesPass: false });
  expect(result.tests).toContain("1 person can get in");
});

test("changing a number in a sentence fails until its step is changed", async () => {
  const steps = writeSteps(PUSH, OPEN, ENTER);
  const yaml = YAML.replace("1 person", "2 person");
  const result = await run({ yaml, steps });
  expect(result).toMatchObject({ testsPass: false, typesPass: false });
});

test("a step without a sentence fails, and is named", async () => {
  const steps = writeSteps(PUSH, OPEN, ENTER, `"the door sings": () => {}`);
  const result = await run({ yaml: YAML, steps });
  expect(result.testsPass).toBe(false);
  expect(result.tests).toContain("the door sings");
});

test("a scenario that checks nothing fails", async () => {
  const steps = writeSteps(
    PUSH,
    `'the door is not "closed"': () => {}`,
    `"1 person can get in": () => {}`,
  );
  expect((await run({ yaml: YAML, steps })).testsPass).toBe(false);
});

test("a step that returns an answer and doesn't check it is a type error", async () => {
  const steps = writeSteps(
    PUSH,
    OPEN,
    `"1 person can get in": (ctx) => ctx.isOpen`,
  );
  expect((await run({ yaml: YAML, steps })).typesPass).toBe(false);
});

test("quotes and backslashes in a sentence reach the step unchanged", async () => {
  const sentences = ['it says "a\\b"', `it's "here"`, "it's gone", '\\" ends'];
  const yaml = `describe: a "door"
tests:
  - test: it "opens"
    when: someone waits
    expect:
${sentences.map((sentence) => `      - says ${sentence}`).join("\n")}
`;
  const steps = writeSteps(
    `"someone waits": () => {}`,
    ...sentences.map(
      (sentence) =>
        `${JSON.stringify(`says ${sentence}`)}: () => { expect(1).toBe(1); }`,
    ),
  );
  const result = await run({ yaml, steps });
  expect(result).toMatchObject({ testsPass: true, typesPass: true });
});

test("words that objects already have are ordinary sentences", async () => {
  const yaml = `describe: a
tests:
  - test: b
    when: toString
    expect:
      - it works
      - __proto__
`;
  const works = `"it works": () => { expect(1).toBe(1); }`;
  const missing = await run({ yaml, steps: writeSteps(works) });
  expect(missing.testsPass).toBe(false);
});

test("the first steps file has every sentence once, and all of them fail", async () => {
  const yaml = YAML.replace("someone pushes it", "1 person can get in");
  const steps = generateSteps({
    scenarios: read(yaml),
    runner: "bun",
    source: "a.scenarios.yaml",
  });
  expect(steps.match(/1 person can get in/g)).toHaveLength(1);
  const result = await run({ yaml, steps });
  expect(result).toMatchObject({ testsPass: false, typesPass: true });
  expect(result.tests).toContain("This step isn't written yet");
  // Only the test that compares sentences and steps passes.
  expect(result.tests).toContain(" 1 pass");
});
