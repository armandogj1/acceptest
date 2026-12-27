/** One phrase, or several that run in order. */
export type Test = { test: string; when: string[]; expect: string[] };
export type Scenarios = { describe: string; tests: Test[] };

type Line = { number: number; text: string };

/**
 * Reads the one YAML layout that scenario files use, so no YAML parser is
 * needed. Whatever it accepts, a YAML parser reads the same way. Anything that
 * YAML would read differently from how it looks is refused.
 */
export function readScenarios(source: string): Scenarios {
  const lines = source
    .split("\n")
    .map((text, index) => ({
      number: index + 1,
      text: text.replace(/[ \t\r]+$/, ""),
    }))
    .filter(({ text }) => text !== "" && !/^\s*#/.test(text))
    .reverse();
  const describe = takeText({ lines, prefix: "describe: " });
  takeExactly({ lines, text: "tests:" });
  const tests: Test[] = [];
  do {
    tests.push({
      test: takeText({ lines, prefix: "  - test: " }),
      when: takePhrases({ lines, key: "when" }),
      expect: takePhrases({ lines, key: "expect" }),
    });
  } while (lines.length > 0);
  const names = tests.map(({ test }) => test);
  const repeated = names.find((name, index) => names.indexOf(name) !== index);
  if (repeated !== undefined) throw new Error(`two tests named "${repeated}"`);
  return { describe, tests };
}

/** `lines` is in reverse, so that taking the next one is a `pop`. */
function takePhrases(input: { lines: Line[]; key: string }): string[] {
  const { lines, key } = input;
  if (lines.at(-1)?.text !== `    ${key}:`)
    return [takeText({ lines, prefix: `    ${key}: ` })];
  lines.pop();
  const prefix = "      - ";
  const phrases = [takeText({ lines, prefix })];
  while (lines.at(-1)?.text.startsWith(prefix))
    phrases.push(takeText({ lines, prefix }));
  return phrases;
}

function takeText(input: { lines: Line[]; prefix: string }): string {
  const { lines, prefix } = input;
  const line = lines.pop();
  if (!line?.text.startsWith(prefix))
    throw unexpected({ line, wanted: `${prefix}…` });
  const text = line.text.slice(prefix.length);
  const problem = findYamlProblem(text);
  if (problem !== null) throw new Error(`line ${line.number}: ${problem}`);
  return text;
}

function takeExactly(input: { lines: Line[]; text: string }): void {
  const line = input.lines.pop();
  if (line?.text !== input.text) throw unexpected({ line, wanted: input.text });
}

function unexpected(input: { line: Line | undefined; wanted: string }): Error {
  const { line, wanted } = input;
  return new Error(
    line === undefined
      ? `the file ends where "${wanted}" should come next`
      : `line ${line.number} should be "${wanted}", with the same spaces in front, but is "${line.text}"`,
  );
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
  if (/(?!\t)[\p{Cc}\p{Zl}\p{Zp}\ufeff]/u.test(text))
    return "there is an invisible control character in the text";
  if (
    /^(?:true|false|yes|no|on|off|y|n|null|~|=|<<|[-+]?\.(?:inf|nan))$/i.test(
      text,
    ) ||
    /^[-+]?[\d.][\d._:a-fox+-]*$/i.test(text)
  )
    return `YAML doesn't read "${text}" as text. Add a word`;
  return null;
}
