import type { Result } from "./result.ts";

/** A phrase that can't become a test, or would become a test of something else. */
export class PhraseError extends Error {
  readonly type = "phrase";
}

/** Words that turn the expected answer into its opposite. */
const NEGATIVE =
  /\b(?:no|not|none|never|neither|nor|nothing|nobody|cannot|without|hardly|rarely|fail(?:s|ed)? to|(?:do|does|did|is|are|was|were|has|have|had|ca|wo|could|should|would|must|ai|sha)n['’]?t)\b/i;
/** Verbs that do the same to the value that follows them. */
const NEGATIVE_BEFORE_VALUE =
  /\b(?:differs?|different|avoids?|stops being|changed from|lacks?|lacking|excludes?|excluding|omits?|omitting|miss(?:es)?|missing|except|unlike|but)(?: (?:from|for|the|a|an))* (?:""|0)$/i;
/** Words that allow more answers than the one that is written. */
const RANGE =
  /\b(?:than|between|or|at (?:least|most)|up to|(?:maximum|minimum) of)\b|\b(?:over|under|above|below|beyond|within|about|around|approximately|roughly|nearly|almost|before|after|until|exceeds?|exceeding)(?: (?:the|a|an))* 0(?: [^0"]*)?$/i;
/** A sign written as a word, which the value would lose. */
const SPELLED_SIGN = /\b(?:minus|negative) 0(?: [^0"]*)?$/i;
/** A number that says which one, as in "message 3 is gone", and not how many. */
const NUMBER_AS_NAME =
  /(?:^| )0 (?:is|are|was|were|has|have|had|does|did|can|will)(?:n['’]?t)?(?: [^0"]*)?$/i;
/** Words that ask about several things, where "includes" looks at one. */
const QUANTIFIER =
  /\b(?:all|each|every|any|some|both|either|most|many|few|several|only)\b/i;

/** Letters and digits, with a letter first. May be joined, as in "sign-in" or "page's". */
const WORD = /^\p{L}[\p{L}\p{M}0-9]*(?:['’-][\p{L}\p{M}0-9]+)*['’]?$/u;
/** A word such as "2nd". */
const NUMBERED_WORD = /^\d+-?\p{L}[\p{L}\p{M}]*(?:['’-][\p{L}\p{M}]+)*['’]?$/u;

/** A phrase as a function call: "the banner shows 3 messages" is theBannerShowsMessages and 3. */
export type Call = {
  name: string;
  /** The arguments, written as code. */
  values: string[];
  /** The phrase without its values. Two phrases that share a name have to share this. */
  wording: string;
  /**
   * The phrase with "" for each text, 0 for each number and 9 for a digit
   * within a word, to look at the words around the values.
   */
  shape: string;
};
/** A call in `expect`, with the matcher that checks what it returns. */
export type Expectation = Call & { matcher: string };

/**
 * Numbers and "quoted text" are values. All other words make up the name.
 * Anything that would be dropped or changed on the way is refused.
 */
export function toCall(input: { phrase: string }): Result<Call, PhraseError> {
  const { phrase } = input;
  const words: string[] = [];
  const values: string[] = [];
  const shape: string[] = [];
  for (const [piece] of phrase.matchAll(/"[^"]*"|[^\s"]+|"/g)) {
    if (piece.length > 1 && piece.startsWith('"')) {
      values.push(JSON.stringify(piece.slice(1, -1)));
      shape.push('""');
      continue;
    }
    const text = piece.replace(/,$/, "").normalize("NFC");
    if (text === "") continue;
    const number = Number(text);
    if (String(number) === text && Number.isFinite(number)) {
      values.push(text);
      shape.push("0");
    } else if (
      WORD.test(text) ||
      // "1e3" and "0x1f" look like words, but someone may mean the number.
      (NUMBERED_WORD.test(text) && Number.isNaN(number))
    ) {
      words.push(text);
      shape.push(text.replace(/\d/g, "9"));
    } else
      return refuse(
        `"${phrase}" has ${piece}, which is neither a word nor a plain number such as 1000 or 1.5. Spell it out, or put it in "quotes" to use it as text`,
      );
  }
  const [first, second] = words;
  if (first === undefined || second === undefined || !WORD.test(first))
    return refuse(`"${phrase}" needs at least two words, a word first`);
  const name = words
    .map((word) => word.replace(/['’]/g, ""))
    .flatMap((word) => word.split("-"))
    .map((word, index) =>
      index === 0
        ? word.toLowerCase()
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join("");
  const wording = words.join(" ").replaceAll("’", "'").toLowerCase();
  return { ok: true, value: { name, values, wording, shape: shape.join(" ") } };
}

/**
 * The expected answer is the last value, if that is a number or the end of the
 * phrase. Otherwise it is `true`, as in: the link "Home" is gone.
 * Two wordings differ: `every …` expects a list of exceptions that is empty, and
 * `… includes "text"` looks for the value in what the function returns.
 */
export function toExpectation(input: {
  phrase: string;
}): Result<Expectation, PhraseError> {
  const { phrase } = input;
  const call = toCall({ phrase });
  if (!call.ok) return call;
  const { values, shape } = call.value;
  if (/^every /i.test(shape))
    return { ok: true, value: { ...call.value, matcher: "toStrictEqual([])" } };
  const expected = values.at(-1);
  // Text that is followed by words says which thing is meant.
  if (expected === undefined || /"" [^0"]+$/.test(shape))
    return { ok: true, value: { ...call.value, matcher: "toBe(true)" } };

  if (NUMBER_AS_NAME.test(shape))
    return refuse(
      `"${phrase}" is unclear, because a number is the expected answer. If it says which one is meant, put it in quotes, as in: message "3" is gone`,
    );
  if (SPELLED_SIGN.test(shape))
    return refuse(`"${phrase}" would lose its sign. Write it as in: -5`);
  if (NEGATIVE.test(shape) || NEGATIVE_BEFORE_VALUE.test(shape))
    return refuse(
      `"${phrase}" can't be checked, because the test would look for the value itself. Say what is there instead, or leave out the value`,
    );
  if (RANGE.test(shape))
    return refuse(
      `"${phrase}" can't be checked, because the test would accept only that exact value. Say the exact value, or leave it out, as in: the total is above the limit`,
    );
  if (/\b(?:include|contain)s?\b/i.test(shape)) {
    const inclusion = toInclusion({ phrase, shape, expected });
    if (!inclusion.ok) return inclusion;
    if (inclusion.value !== null) return { ok: true, value: inclusion.value };
  }
  return {
    ok: true,
    value: {
      ...call.value,
      values: values.slice(0, -1),
      matcher: `toBe(${expected})`,
    },
  };
}

/**
 * Returns null for a count, such as "the list includes 3 links". Refuses any
 * other wording that would become a test of something else.
 */
function toInclusion(input: {
  phrase: string;
  shape: string;
  /** The last value, written as code. */
  expected: string;
}): Result<Expectation | null, PhraseError> {
  const { phrase, shape, expected } = input;
  if (QUANTIFIER.test(shape))
    return refuse(
      `"${phrase}" is unclear. Start with "every", as in: every page includes "Home"`,
    );
  if (/\b(?:include|contain)s? 0 [^"0]*$/i.test(shape))
    return { ok: true, value: null };
  const [, subject] =
    /^(.+?)\s+includes?\s+(?:"[^"]+"|-?[\d.]+)$/i.exec(phrase) ?? [];
  if (subject === undefined)
    return refuse(
      `"${phrase}" needs "includes" and then one value at the end, as in: the list includes "Home"`,
    );
  const call = toCall({ phrase: subject });
  if (!call.ok) return call;
  const matcher = `toContain(${expected})`;
  return { ok: true, value: { ...call.value, matcher } };
}

function refuse(message: string): { ok: false; error: PhraseError } {
  return { ok: false, error: new PhraseError(message) };
}
