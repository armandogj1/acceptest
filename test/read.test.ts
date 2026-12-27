import { expect, test } from "bun:test";
import { parse } from "yaml";
import { readScenarios } from "../src/read.ts";

function write(text: string): string {
  return `describe: a\ntests:\n  - test: b\n    when: it starts\n    expect: ${text}\n`;
}

/** What a real YAML parser makes of it, in the shape that readScenarios returns. */
function readWith(parser: (source: string) => unknown, text: string): unknown {
  try {
    return parser(write(text));
  } catch {
    return null;
  }
}

function read(text: string): string | null {
  try {
    return readScenarios(write(text)).tests[0]?.expect[0] ?? null;
  } catch {
    return null;
  }
}

test("one phrase, several phrases, comments and empty lines are read", () => {
  const source = `# About this file
describe: hop can't save its state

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
    describe: "hop can't save its state",
    tests: [
      {
        test: "first",
        when: ["it starts"],
        expect: ["it runs", 'it says "a#b" at 10:30'],
      },
      { test: "second", when: ["it stops"], expect: ["it is gone"] },
    ],
  };
  expect(readScenarios(source)).toEqual(expected);
  expect(readScenarios(source.replaceAll("\n", "\r\n"))).toEqual(expected);
});

test.each([
  ["", 'ends where "describe: …"'],
  ["describe: a\ntests:\n", 'ends where "  - test: …"'],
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
  [
    `${write("it is gone")}  - test: b\n    when: it starts\n    expect: it runs\n`,
    'two tests named "b"',
  ],
])("%j is refused", (source, reason) => {
  expect(() => readScenarios(source)).toThrow(reason);
});

// The promise in read.ts, tried on short texts made of everything that means
// something in YAML. The seed is fixed, so a failure can be repeated.
test("whatever it accepts, YAML parsers read the same way", () => {
  const pieces =
    `a|the list|true|No|on|off|yes|null|~|12|-3|1.5|.5|0x1f|0o17|1_000|1e3|12:30|2026-12-27|.inf|<<|=|:| |  |\t|#|-|?|,|[|]|{|}|&|*|!|'|"|%|@|\`|>|\\|/|(|’|é|日本|😀|\u00a0|\u0085|\u2028|\u0007|\ufeff|---|...|+|$|;`
      .split("|")
      .concat("|");
  let seed = 1;
  function pick(count: number): number {
    seed = (seed * 48271) % 2147483647;
    return seed % count;
  }
  let accepted = 0;
  const differences: unknown[] = [];
  for (let round = 0; round < 60_000; round += 1) {
    const text = Array.from(
      { length: 1 + pick(5) },
      () => pieces[pick(pieces.length)],
    ).join("");
    const ours = read(text);
    if (ours === null) continue;
    accepted += 1;
    const expected = {
      describe: "a",
      tests: [{ test: "b", when: "it starts", expect: ours }],
    };
    for (const [parser, theirs] of Object.entries({
      bun: readWith(Bun.YAML.parse, text),
      yaml12: readWith(parse, text),
      yaml11: readWith((source) => parse(source, { version: "1.1" }), text),
    })) {
      if (!Bun.deepEquals(theirs, expected))
        differences.push({ parser, text, theirs });
    }
  }
  expect(differences).toEqual([]);
  expect(accepted).toBeGreaterThan(5_000);
});
