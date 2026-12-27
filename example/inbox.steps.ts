// What each phrase in inbox.scenarios.yaml does.
import { Inbox } from "./inbox.ts";

type Context = AsyncDisposable & { inbox: Inbox };

export async function start(): Promise<Context> {
  const inbox = new Inbox();
  // Runs after each test. Close servers and delete temporary files here.
  return { inbox, [Symbol.asyncDispose]: async () => inbox.close() };
}

export function messagesArriveFrom(
  ctx: Context,
  count: number,
  sender: string,
): void {
  for (let index = 0; index < count; index += 1)
    ctx.inbox.receive({ from: sender });
}

export function aPersonReadsEverything(ctx: Context): void {
  ctx.inbox.readAll();
}

export function aPersonClosesTheInbox(ctx: Context): void {
  ctx.inbox.close();
}

export function theInboxShowsMessages(ctx: Context): number {
  return ctx.inbox.messages.length;
}

export function theSenders(ctx: Context): string[] {
  return ctx.inbox.messages.map(({ from }) => from);
}

export function theLastSenderIs(ctx: Context): string | undefined {
  return ctx.inbox.messages.at(-1)?.from;
}

/** Returns the messages that are still unread. */
export function everyMessageIsRead(ctx: Context): unknown[] {
  const { messages } = ctx.inbox;
  if (messages.length === 0) throw new Error("there are no messages to check");
  return messages.filter(({ isRead }) => !isRead);
}

export function theInboxIsClosed(ctx: Context): boolean {
  return !ctx.inbox.isOpen;
}
