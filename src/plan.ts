import {
  PhraseError,
  toCall,
  toExpectation,
  type Call,
  type Expectation,
} from "./phrase.ts";
import type { Scenarios } from "./read.ts";
import type { Result } from "./result.ts";

/** Scenarios with every phrase turned into a call, so writing them can't fail. */
export type Plan = {
  describe: string;
  tests: { test: string; actions: Call[]; expectations: Expectation[] }[];
  /** The functions the tests call, each with a phrase that calls it. */
  steps: Map<string, string>;
};

export function planTests(input: {
  scenarios: Scenarios;
}): Result<Plan, PhraseError> {
  const { describe } = input.scenarios;
  const steps = new Map<string, { phrase: string; wording: string }>();
  const tests: Plan["tests"] = [];

  /** Two wordings can lose their difference in a name, as "we're" and "were" do. */
  function addStep(step: { call: Call; phrase: string }): PhraseError | null {
    const { phrase, call } = step;
    const other = steps.get(call.name);
    if (other !== undefined && other.wording !== call.wording)
      return new PhraseError(
        `"${other.phrase}" and "${phrase}" would both call ${call.name}(). Word one of them differently`,
      );
    steps.set(call.name, { phrase, wording: call.wording });
    return null;
  }

  for (const { test, when, expect } of input.scenarios.tests) {
    const actions: Call[] = [];
    for (const phrase of when) {
      const call = toCall({ phrase });
      if (!call.ok) return call;
      const error = addStep({ call: call.value, phrase });
      if (error !== null) return { ok: false, error };
      actions.push(call.value);
    }
    const expectations: Expectation[] = [];
    for (const phrase of expect) {
      const expectation = toExpectation({ phrase });
      if (!expectation.ok) return expectation;
      const error = addStep({ call: expectation.value, phrase });
      if (error !== null) return { ok: false, error };
      expectations.push(expectation.value);
    }
    tests.push({ test, actions, expectations });
  }
  const phrases = [...steps].map(
    ([name, { phrase }]) => [name, phrase] as const,
  );
  return { ok: true, value: { describe, tests, steps: new Map(phrases) } };
}
