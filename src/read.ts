import type { Result } from "./result.ts";

/** `when` and `expect` hold one sentence, or several that run in order. */
export type Test = { test: string; when: string[]; expect: string[] };
export type Scenarios = { describe: string; tests: Test[] };

/** The file isn't written in the layout that scenario files use. */
export class LayoutError extends Error {
  readonly type = "layout";
}

type Line = { number: number; text: string };

/**
 * Reads the one YAML layout that scenario files use, so no YAML parser is
 * needed. Whatever it accepts, a YAML parser reads the same way. Anything that
 * YAML would read differently from how it looks is refused.
 */
export function readScenarios(input: {
  source: string;
}): Result<Scenarios, LayoutError> {
  const all = input.source.split(/\r?\n/).map((text, index) => ({
    number: index + 1,
    text: text.replace(/[ \t]+$/, ""),
  }));
  // Some of these end a line in YAML, so they could hide a sentence in a comment.
  const hidden = all.find(({ text }) =>
    /(?!\t)[\p{Cc}\p{Zl}\p{Zp}\ufeff]/u.test(text),
  );
  if (hidden !== undefined)
    return refuse(`line ${hidden.number} has an invisible control character`);
  // The take functions remove lines from the end, so the first line is last.
  const lines = all
    .filter(({ text }) => text !== "" && !/^[ \t]*#/.test(text))
    .reverse();
  const describe = takeText({ lines, prefix: "describe: " });
  if (!describe.ok) return describe;
  const list = takeLine({ lines, prefix: "tests:", wanted: "tests:" });
  if (!list.ok) return list;
  if (list.value.text !== "tests:")
    return refuse(unexpected({ line: list.value, wanted: "tests:" }));
  const tests: Test[] = [];
  do {
    const test = takeText({ lines, prefix: "  - test: " });
    if (!test.ok) return test;
    if (tests.some((other) => other.test === test.value))
      return refuse(`two tests named "${test.value}"`);
    const when = takeSentences({ lines, key: "when" });
    if (!when.ok) return when;
    const expect = takeSentences({ lines, key: "expect" });
    if (!expect.ok) return expect;
    tests.push({ test: test.value, when: when.value, expect: expect.value });
  } while (lines.length > 0);
  return { ok: true, value: { describe: describe.value, tests } };
}

function takeSentences(input: {
  lines: Line[];
  key: string;
}): Result<string[], LayoutError> {
  const { lines, key } = input;
  if (lines.at(-1)?.text !== `    ${key}:`) {
    const sentence = takeText({ lines, prefix: `    ${key}: ` });
    return sentence.ok ? { ok: true, value: [sentence.value] } : sentence;
  }
  lines.pop();
  const prefix = "      - ";
  const sentences: string[] = [];
  do {
    const sentence = takeText({ lines, prefix });
    if (!sentence.ok) return sentence;
    sentences.push(sentence.value);
  } while (lines.at(-1)?.text.startsWith(prefix));
  return { ok: true, value: sentences };
}

function takeText(input: {
  lines: Line[];
  prefix: string;
}): Result<string, LayoutError> {
  const { lines, prefix } = input;
  const line = takeLine({ lines, prefix, wanted: `${prefix}…` });
  if (!line.ok) return line;
  const text = line.value.text.slice(prefix.length);
  const problem = findYamlProblem(text);
  if (problem !== null) return refuse(`line ${line.value.number}: ${problem}`);
  return { ok: true, value: text };
}

function takeLine(input: {
  lines: Line[];
  prefix: string;
  /** How to show the line that should be here. */
  wanted: string;
}): Result<Line, LayoutError> {
  const { lines, prefix, wanted } = input;
  const line = lines.pop();
  if (line === undefined)
    return refuse(`the file ends where "${wanted}" should come next`);
  if (!line.text.startsWith(prefix))
    return refuse(unexpected({ line, wanted }));
  return { ok: true, value: line };
}

function unexpected(input: { line: Line; wanted: string }): string {
  const { line, wanted } = input;
  return `line ${line.number} should be "${wanted}", with the same spaces in front, but is "${line.text}"`;
}

function refuse(message: string): { ok: false; error: LayoutError } {
  return { ok: false, error: new LayoutError(message) };
}

/** Says why YAML would not read `text` as exactly this text. */
function findYamlProblem(text: string): string | null {
  if (/^\s/.test(text)) return "there is an extra space in front of the text";
  if (/^(?:[,[\]{}#&*!|>'"%@`]|[-?:](?:\s|$))/.test(text))
    return `text can't start with ${text.charAt(0)} because it means something in YAML. Put a word first`;
  if (/:(?:\s|$)/.test(text))
    return 'text can\'t contain ":" before a space or at the end, because it means something in YAML';
  if (/\s#/.test(text))
    return 'text can\'t contain "#" after a space, because YAML drops what follows';
  if (
    /^(?:true|false|yes|no|on|off|y|n|null|~|=|<<|[-+]?\.(?:inf|nan))$/i.test(
      text,
    ) ||
    /^[-+]?[\d.][\d._:a-fox+-]*$/i.test(text)
  )
    return `YAML doesn't read "${text}" as text. Add a word`;
  return null;
}
