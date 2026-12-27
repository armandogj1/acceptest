/** Words that turn "includes" into its opposite. */
const NEGATIVE =
  /\b(?:no|not|none|never|neither|nor|nothing|nobody|cannot|(?:do|does|did|is|are|was|were|has|have|had|ca|wo|could|should|would|must)n['’]?t)\b/i;
/** Words that ask about several things, where "includes" looks at one. */
const QUANTIFIER =
  /\b(?:all|each|every|any|some|both|either|most|many|few|several|only)\b/i;

/** A phrase as a function call: "the banner shows 3 messages" is theBannerShowsMessages and 3. */
export type Call = { name: string; values: string[] };
/** A call in `expect`, with the matcher that checks what it returns. */
export type Expectation = Call & { matcher: string };

/** Numbers and "quoted text" are values. All other words make up the name. */
export function toCall(phrase: string): Call {
  const values: string[] = [];
  const rest = phrase.replace(
    /"([^"]*)"|(?<![\p{L}\p{N}.-])-?\d+(?:\.\d+)?(?![\p{L}\p{N}.])/gu,
    (match, text: string | undefined) => {
      values.push(JSON.stringify(text ?? Number(match)));
      return " ";
    },
  );
  const words = rest.replace(/['’]/g, "").match(/[\p{L}\p{N}]+/gu) ?? [];
  if (words.length < 2 || !/^\p{L}/u.test(rest.trim())) {
    throw new Error(`"${phrase}" needs at least two words, a word first`);
  }
  const name = words
    .map((word, index) =>
      index === 0
        ? word.toLowerCase()
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join("");
  return { name, values };
}

/**
 * The last value is the expected answer, and without a value that is `true`.
 * Two wordings differ: `every …` expects a list of exceptions that is empty, and
 * `… includes "text"` looks for the value in what the function returns.
 */
export function toExpectation(phrase: string): Expectation {
  const call = toCall(phrase);
  if (/^every\s/i.test(phrase))
    return { ...call, matcher: "toStrictEqual([])" };
  const words = phrase.replace(/"[^"]*"/g, '""');
  if (call.values.length > 0 && /\b(?:include|contain)s?\b/i.test(words)) {
    const inclusion = toInclusion({ phrase, words });
    if (inclusion !== null) return inclusion;
  }
  const expected = call.values.pop() ?? "true";
  return { ...call, matcher: `toBe(${expected})` };
}

/**
 * Returns null for a count, such as "the list includes 3 links". Refuses any
 * other wording that would become a test of something else.
 */
function toInclusion(input: {
  phrase: string;
  /** The phrase without the text in quotes. */
  words: string;
}): Expectation | null {
  const { phrase, words } = input;
  if (NEGATIVE.test(words))
    throw new Error(`"${phrase}" can't be checked. Say what is there instead`);
  if (QUANTIFIER.test(words))
    throw new Error(
      `"${phrase}" is unclear. Start with "every", as in: every page includes "Home"`,
    );
  if (/\b(?:include|contain)s?\s+-?\d+(?:\.\d+)?\s+\p{L}[^"\d]*$/iu.test(words))
    return null;
  const [, subject, value] =
    /^(.+?)\s+includes?\s+("[^"]+"|-?\d+(?:\.\d+)?)$/iu.exec(phrase) ?? [];
  if (subject === undefined || value === undefined)
    throw new Error(
      `"${phrase}" needs "includes" and then one value at the end, as in: the list includes "Home"`,
    );
  const expected = value.startsWith('"') ? value.slice(1, -1) : Number(value);
  return {
    ...toCall(subject),
    matcher: `toContain(${JSON.stringify(expected)})`,
  };
}
