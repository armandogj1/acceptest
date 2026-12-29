// The code behind each sentence in inbox.scenarios.yaml.
import { expect } from "bun:test";
import { Inbox } from "./inbox.ts";

type Context = AsyncDisposable & { inbox: Inbox };

export async function start(): Promise<Context> {
  const inbox = new Inbox();
  // Runs after each test. Close servers and delete temporary files here.
  return { inbox, [Symbol.asyncDispose]: async () => inbox.close() };
}

function receive(input: { inbox: Inbox; count: number; from: string }): void {
  const { inbox, count, from } = input;
  for (let index = 0; index < count; index += 1) inbox.receive({ from });
}

export const steps = {
  '2 messages arrive from "Ada"': ({ inbox }) => {
    receive({ inbox, count: 2, from: "Ada" });
  },
  '3 messages arrive from "Grace"': ({ inbox }) => {
    receive({ inbox, count: 3, from: "Grace" });
  },
  "a person reads everything": ({ inbox }) => {
    inbox.readAll();
  },
  "a person closes the inbox": ({ inbox }) => {
    inbox.close();
  },
  "the inbox shows 5 messages": ({ inbox }) => {
    expect(inbox.messages).toHaveLength(5);
  },
  "the inbox shows 0 messages": ({ inbox }) => {
    expect(inbox.messages).toHaveLength(0);
  },
  'the senders include "Grace"': ({ inbox }) => {
    expect(inbox.messages.map(({ from }) => from)).toContain("Grace");
  },
  'the last sender is "Grace"': ({ inbox }) => {
    expect(inbox.messages.at(-1)?.from).toBe("Grace");
  },
  "every message is read": ({ inbox }) => {
    // Without messages, the second check would pass and prove nothing.
    expect(inbox.messages).not.toHaveLength(0);
    expect(inbox.messages.filter(({ isRead }) => !isRead)).toEqual([]);
  },
  "the inbox is closed": ({ inbox }) => {
    expect(inbox.isOpen).toBe(false);
  },
} satisfies Record<string, (ctx: Context) => void | Promise<void>>;
