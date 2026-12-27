// Generated from inbox.scenarios.yaml. Edit that file instead.
import { describe, expect, test } from "bun:test";
import {
  start,
  messagesArriveFrom,
  theInboxShowsMessages,
  theSenders,
  theLastSenderIs,
  aPersonReadsEverything,
  everyMessageIsRead,
  aPersonClosesTheInbox,
  theInboxIsClosed,
} from "./inbox.steps.ts";

describe("inbox", () => {
  test("a person sees who wrote", async () => {
    await using ctx = await start();
    await messagesArriveFrom(ctx, 2, "Ada");
    await messagesArriveFrom(ctx, 3, "Grace");

    expect(await theInboxShowsMessages(ctx)).toBe(5);
    expect(await theSenders(ctx)).toContain("Grace");
    expect(await theLastSenderIs(ctx)).toBe("Grace");
  });

  test("reading everything leaves nothing unread", async () => {
    await using ctx = await start();
    await messagesArriveFrom(ctx, 2, "Ada");
    await aPersonReadsEverything(ctx);

    expect(await everyMessageIsRead(ctx)).toStrictEqual([]);
  });

  test("a closed inbox takes no more messages", async () => {
    await using ctx = await start();
    await aPersonClosesTheInbox(ctx);
    await messagesArriveFrom(ctx, 2, "Ada");

    expect(await theInboxIsClosed(ctx)).toBe(true);
    expect(await theInboxShowsMessages(ctx)).toBe(0);
  });
});
