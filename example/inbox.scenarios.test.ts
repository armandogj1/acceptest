// Generated from inbox.scenarios.yaml. Edit that file instead.
import { describe, expect, test } from "bun:test";
import { start, steps } from "./inbox.steps.ts";

const sentences = [
  '2 messages arrive from "Ada"',
  '3 messages arrive from "Grace"',
  "a person closes the inbox",
  "a person reads everything",
  "every message is read",
  "the inbox is closed",
  "the inbox shows 0 messages",
  "the inbox shows 5 messages",
  'the last sender is "Grace"',
  'the senders include "Grace"',
] as const;
type Step = (ctx: Awaited<ReturnType<typeof start>>) => void | Promise<void>;
const run: Record<(typeof sentences)[number], Step> = steps;

describe("inbox", () => {
  test("a person sees who wrote", async () => {
    expect.hasAssertions();
    await using ctx = await start();
    await run['2 messages arrive from "Ada"'](ctx);
    await run['3 messages arrive from "Grace"'](ctx);

    await run["the inbox shows 5 messages"](ctx);
    await run['the senders include "Grace"'](ctx);
    await run['the last sender is "Grace"'](ctx);
  });

  test("reading everything leaves nothing unread", async () => {
    expect.hasAssertions();
    await using ctx = await start();
    await run['2 messages arrive from "Ada"'](ctx);
    await run["a person reads everything"](ctx);

    await run["every message is read"](ctx);
  });

  test("a closed inbox takes no more messages", async () => {
    expect.hasAssertions();
    await using ctx = await start();
    await run["a person closes the inbox"](ctx);
    await run['2 messages arrive from "Ada"'](ctx);

    await run["the inbox is closed"](ctx);
    await run["the inbox shows 0 messages"](ctx);
  });

  test("every sentence has a step, and every step has a sentence", () => {
    expect(Object.keys(steps).sort()).toEqual([...sentences]);
  });
});
