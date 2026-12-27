import { expect, test } from "bun:test";
import { generate } from "../src/generate.ts";
import type { PhraseError } from "../src/phrase.ts";
import { planTests } from "../src/plan.ts";
import type { Result } from "../src/result.ts";

/** The test file for one scenario with this `expect`. */
function write(phrase: string): Result<string, PhraseError> {
  const plan = planTests({
    scenarios: {
      describe: "a",
      tests: [{ test: "b", when: ["it starts"], expect: [phrase] }],
    },
  });
  if (!plan.ok) return plan;
  const code = generate({
    plan: plan.value,
    runner: "bun",
    source: "a.scenarios.yaml",
    steps: "./a.steps.ts",
  });
  return { ok: true, value: code };
}

test.each([
  ["the page works", "thePageWorks(ctx)).toBe(true)"],
  ['the heading is "Home"', 'theHeadingIs(ctx)).toBe("Home")'],
  ['the list includes "Home"', 'theList(ctx)).toContain("Home")'],
  ['the packages include "zod"', 'thePackages(ctx)).toContain("zod")'],
  ["the open ports include 80", "theOpenPorts(ctx)).toContain(80)"],
  [
    'the files of "CI" include "a\\b"',
    'theFilesOf(ctx, "CI")).toContain("a\\\\b")',
  ],
  ["the list includes 3 links", "theListIncludesLinks(ctx)).toBe(3)"],
  ["the folder contains 3 files", "theFolderContainsFiles(ctx)).toBe(3)"],
  ["the page includes a table", "thePageIncludesATable(ctx)).toBe(true)"],
  [
    'the heading is "What it includes"',
    'theHeadingIs(ctx)).toBe("What it includes")',
  ],
  ["every link opens", "everyLinkOpens(ctx)).toStrictEqual([])"],
  [
    'every page includes "Home"',
    'everyPageIncludes(ctx, "Home")).toStrictEqual([])',
  ],
])("%s", (phrase, expected) => {
  const written = write(phrase);
  const code = written.ok ? written.value : written.error.message;
  expect(code).toContain(`expect(await ${expected};`);
  // The function it imports is the one that the test calls.
  expect(code).toContain(`  ${expected.split("(")[0]},\n`);
});

test.each([
  // These would check the opposite.
  ...[
    'the list doesn\'t include "Home"',
    "the list doesn’t include 80",
    'the list doesnt include "Home"',
    'the list does not include "Home"',
    'the list never includes "Home"',
    'the list no longer includes "Home"',
    'the list cannot include "Home"',
    'the list doesn\'t currently include "Home"',
    'the list does not yet include "Home"',
    'the list doesn\'t include the "Home" link',
    "the list doesn't include 3 links",
    'the list includes no "Home"',
    'none of the pages include "Error"',
    'no page includes "Error"',
    'neither page includes "Error"',
  ].map((phrase) => ({ phrase, reason: "Say what is there instead" })),
  // These would pass when only one of the things matches.
  ...[
    'all pages include "Home"',
    'each page includes "Home"',
    'both pages include "Home"',
    'the menu of every page includes "Home"',
  ].map((phrase) => ({ phrase, reason: 'Start with "every"' })),
  // These would compare the whole answer with the value, or check nothing.
  ...[
    'the list includes "A" and "B"',
    "the list includes 80 and 443",
    'the list includes the "Home" link',
    'the list includes "Home".',
    'the list includes 3 links to "Home"',
    'the page "Home" includes a table',
    'the list contains "Home"',
    'the text includes ""',
  ].map((phrase) => ({ phrase, reason: "one value at the end" })),
])("$phrase is refused", ({ phrase, reason }) => {
  const written = write(phrase);
  expect(written.ok ? null : written.error.message).toContain(reason);
});
