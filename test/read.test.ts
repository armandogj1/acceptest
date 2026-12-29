import { expect, test } from "bun:test";
import { readScenarios } from "../src/read.ts";

function write(text: string): string {
  return `describe: a\ntests:\n  - test: b\n    when: it starts\n    expect: ${text}\n`;
}

test("one sentence, several sentences, comments and empty lines are read", () => {
  const source = `# About this file
describe: a shop can't save an order

tests:
  - test: first
    when: it starts
    # why
    expect:
      - it runs

      - it says "a#b" at 10:30
  - test: second
    when:
      - it stops
    expect: it is gone
`;
  const expected = {
    describe: "a shop can't save an order",
    tests: [
      {
        test: "first",
        when: ["it starts"],
        expect: ["it runs", 'it says "a#b" at 10:30'],
      },
      { test: "second", when: ["it stops"], expect: ["it is gone"] },
    ],
  };
  expect(readScenarios({ source })).toEqual({ ok: true, value: expected });
  const onWindows = source.replaceAll("\n", "\r\n");
  expect(readScenarios({ source: onWindows })).toEqual({
    ok: true,
    value: expected,
  });
});

test.each([
  ["", 'ends where "describe: …"'],
  ["describe: a\ntests:\n", 'ends where "  - test: …"'],
  ["describe: a\ntests:x\n", 'line 2 should be "tests:"'],
  ["describe: a\ntests: []\n", 'line 2 should be "tests:"'],
  [write("it is gone\n    expect: it is back"), "line 6 should be"],
  [write("it is gone\n    given: it was there"), "line 6 should be"],
  [write("it is gone\n      and it stays away"), "line 6 should be"],
  [write("\n      - it is gone\n     - it is back"), "line 7 should be"],
  [write("the title is Home: about"), 'line 5: text can\'t contain ":"'],
  [write("the page shows #3"), 'line 5: text can\'t contain "#"'],
  [write('"Home" is the title'), "line 5: text can't start with \""],
  [write("  it is gone"), "line 5: there is an extra space"],
  [write("true"), "Add a word"],
  // YAML ends the comment at these, and reads what follows as a sentence.
  ...["\r", "\u0085", "\u2028"].map((end): [string, string] => [
    write(`\n      - it is gone\n      # why${end}      - it is back`),
    "line 7 has an invisible control character",
  ]),
  [
    `${write("it is gone")}  - test: b\n    when: it starts\n    expect: it runs\n`,
    'two tests named "b"',
  ],
])("%j is refused", (source, reason) => {
  const scenarios = readScenarios({ source });
  expect(scenarios.ok ? null : scenarios.error.message).toContain(reason);
});
