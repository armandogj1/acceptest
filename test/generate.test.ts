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
  ["the total is 1000", "theTotalIs(ctx)).toBe(1000)"],
  ["the change is -1.5", "theChangeIs(ctx)).toBe(-1.5)"],
  ['the clock shows "10:30"', 'theClockShows(ctx)).toBe("10:30")'],
  ["after 2 clicks, the total is 3", "afterClicksTheTotalIs(ctx, 2)).toBe(3)"],
  ["the 2nd sign-in's code works", "the2ndSignInsCodeWorks(ctx)).toBe(true)"],
  ['the page is about "Cats"', 'thePageIsAbout(ctx)).toBe("Cats")'],
  ["the banner is not shown", "theBannerIsNotShown(ctx)).toBe(true)"],
  ["the total is above the limit", "theTotalIsAboveTheLimit(ctx)).toBe(true)"],
  [
    'every page differs from "Home"',
    'everyPageDiffersFrom(ctx, "Home")).toStrictEqual([])',
  ],
  // Text that is followed by words says which thing is meant.
  ['the link "Home" is gone', 'theLinkIsGone(ctx, "Home")).toBe(true)'],
  [
    'the "Save" button is not shown',
    'theButtonIsNotShown(ctx, "Save")).toBe(true)',
  ],
  [
    'in the menu "Main", the link is gone',
    'inTheMenuTheLinkIsGone(ctx, "Main")).toBe(true)',
  ],
  [
    'the link "Home" is gone after the 10th click',
    'theLinkIsGoneAfterThe10thClick(ctx, "Home")).toBe(true)',
  ],
  ['the link "Home"is gone', 'theLinkIsGone(ctx, "Home")).toBe(true)'],
  ['message "3" is gone', 'messageIsGone(ctx, "3")).toBe(true)'],
  [
    'the list with 3 items has a "Home" link',
    'theListWithItemsHasALink(ctx, 3, "Home")).toBe(true)',
  ],
  [
    'the list includes the "Home" link',
    'theListIncludesTheLink(ctx, "Home")).toBe(true)',
  ],
  [
    'the page "Home" includes a table',
    'thePageIncludesATable(ctx, "Home")).toBe(true)',
  ],
  [
    'the menu of "Home" shows 3 links',
    'theMenuOfShowsLinks(ctx, "Home")).toBe(3)',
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
    "the list doesn't include 3 links",
    'the list includes no "Home"',
    'none of the pages include "Error"',
    'no page includes "Error"',
    'neither page includes "Error"',
  ].map((phrase) => ({ phrase, reason: "Say what is there instead" })),
  ...[
    'the title is not "Home"',
    "the banner doesn't show 3 messages",
    "the banner never shows 3 messages",
    'the title differs from "Home"',
    'the title is different from the "Home"',
    'the list lacks "Home"',
    'the list excludes "Home"',
    'the page avoids "Home"',
    'the title stops being "Home"',
    'the title changed from "Home"',
    'the title ain\'t "Home"',
    'the list fails to include "Home"',
  ].map((phrase) => ({ phrase, reason: "Say what is there instead" })),
  // These would accept only the value itself.
  ...[
    "the total is more than 3",
    "the page loads in less than 2 seconds",
    "the list has at least 3 links",
    "the list has 3 or more links",
    "the total is between 3 and 5",
    "the total is above 3",
    "the total is above 3 on the 10th day",
    "the page loads in under 2 seconds",
    "the total is about 3",
    "the list has a maximum of 3 links",
  ].map((phrase) => ({ phrase, reason: "Say the exact value" })),
  { phrase: "message 3 is gone", reason: "put it in quotes" },
  { phrase: "message 3 is gone on the 10th day", reason: "put it in quotes" },
  { phrase: "the change is minus 5", reason: "lose its sign" },
  { phrase: "the change is negative 5 points", reason: "lose its sign" },
  // These would lose or change something on the way.
  ...[
    "the total is 1,000",
    "the clock shows 10:30",
    "the score is 2/3",
    "the change is \u22125",
    "the id is 12345678901234567891",
    "the price is 1.50",
    "the code is 007",
    "the total is 1e3",
    "the total is 0x1f",
    "the date is 2026-12-27",
    "the total is > 5",
    "the total is ≠ 5",
    "the total is 5%",
    "the total is 3+",
    "the C# file compiles",
    "the area is 5 m²",
    'the title is "Home',
    'the list includes "Home".',
  ].map((phrase) => ({ phrase, reason: "neither a word nor a plain number" })),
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
    'the list includes 3 links to "Home"',
    'the list contains "Home"',
    'the text includes ""',
  ].map((phrase) => ({ phrase, reason: "one value at the end" })),
])("$phrase is refused", ({ phrase, reason }) => {
  const written = write(phrase);
  expect(written.ok ? null : written.error.message).toContain(reason);
});

test("two wordings can't share a function", () => {
  const plan = planTests({
    scenarios: {
      describe: "a",
      tests: [
        {
          test: "b",
          when: ["2 messages arrive", "3 messages arrive"],
          expect: ["we're ready now", "The banner is gone", "were ready now"],
        },
      ],
    },
  });
  expect(plan.ok ? null : plan.error.message).toContain(
    '"we\'re ready now" and "were ready now" would both call wereReadyNow()',
  );
});
