import {
  toCall,
  toExpectation,
  type Call,
  type Expectation,
  type PhraseError,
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
  const steps = new Map<string, string>();
  const tests: Plan["tests"] = [];
  for (const { test, when, expect } of input.scenarios.tests) {
    const actions: Call[] = [];
    for (const phrase of when) {
      const call = toCall({ phrase });
      if (!call.ok) return call;
      actions.push(call.value);
      steps.set(call.value.name, phrase);
    }
    const expectations: Expectation[] = [];
    for (const phrase of expect) {
      const expectation = toExpectation({ phrase });
      if (!expectation.ok) return expectation;
      expectations.push(expectation.value);
      steps.set(expectation.value.name, phrase);
    }
    tests.push({ test, actions, expectations });
  }
  return { ok: true, value: { describe, tests, steps } };
}
