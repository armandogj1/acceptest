import { expect, test } from "bun:test";
import * as fc from "fast-check";
import { parse } from "yaml";
import { readScenarios } from "../src/read.ts";

const RUNS = { numRuns: 20_000 };

/** Pieces that mean something in YAML, next to ordinary text. */
const text = fc
  .array(
    fc.oneof(
      {
        weight: 2,
        arbitrary: fc.constantFrom("a", "the list", " ", "é", "日本", "😀"),
      },
      {
        weight: 3,
        arbitrary: fc.constantFrom(
          ..."\t:#-?,[]{}&*!'\"%@`|>\\/()=~+$;.",
          ...["true", "No", "on", "off", "yes", "null", "12", "-3", "1.5"],
          ...[".5", "0x1f", "0o17", "1_000", "1e3", "12:30", "2026-12-27"],
          ...[".inf", "<<", ": ", " #", "---", "..."],
          ...["\u00a0", "\u0085", "\u2028", "\r", "\u0007", "\ufeff"],
        ),
      },
      { weight: 1, arbitrary: fc.string({ unit: "binary", maxLength: 3 }) },
    ),
    { minLength: 1, maxLength: 5 },
  )
  .map((pieces) => pieces.join(""));

/** Words that YAML gives no meaning, so they have to be accepted. */
const plainText = fc
  .array(fc.stringMatching(/^[a-z]{1,8}$/), { minLength: 2, maxLength: 5 })
  .map((words) => words.join(" "));

const sentences = fc.array(plainText, { minLength: 1, maxLength: 3 });
const scenarios = fc.record({
  describe: plainText,
  tests: fc.uniqueArray(
    fc.record({ test: plainText, when: sentences, expect: sentences }),
    { minLength: 1, maxLength: 3, selector: ({ test }) => test },
  ),
});

test("whatever it accepts, YAML parsers read the same way", async () => {
  await fc.assert(
    fc.property(text, text, (expected, comment) => {
      const source = `describe: a\ntests:\n  - test: b\n    when: it starts\n    # ${comment}\n    expect: ${expected}\n`;
      const ours = readScenarios({ source });
      if (!ours.ok) return;
      const [first] = ours.value.tests;
      const same = {
        describe: "a",
        tests: [{ test: "b", when: "it starts", expect: first?.expect[0] }],
      };
      expect(Bun.YAML.parse(source)).toEqual(same);
      expect(parse(source)).toEqual(same);
      expect(parse(source, { version: "1.1" })).toEqual(same);
    }),
    RUNS,
  );
}, 30_000);

test("scenarios that were written down are read back", async () => {
  await fc.assert(
    fc.property(scenarios, (written) => {
      function write(key: string, list: string[]): string {
        const items = list.map((sentence) => `\n      - ${sentence}`);
        return `    ${key}:${list.length === 1 ? ` ${list[0]}` : items.join("")}\n`;
      }
      const tests = written.tests.map(
        ({ test, when, expect }) =>
          `  - test: ${test}\n${write("when", when)}${write("expect", expect)}`,
      );
      const source = `describe: ${written.describe}\ntests:\n${tests.join("")}`;
      expect(readScenarios({ source })).toEqual({ ok: true, value: written });
    }),
  );
});
