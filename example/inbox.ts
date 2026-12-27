export type Message = { from: string; isRead: boolean };

/** Collects messages until someone closes it. */
export class Inbox {
  #messages: Message[] = [];
  #isOpen = true;

  get messages(): readonly Readonly<Message>[] {
    return this.#messages;
  }

  get isOpen(): boolean {
    return this.#isOpen;
  }

  receive(input: { from: string }): void {
    if (this.#isOpen) this.#messages.push({ from: input.from, isRead: false });
  }

  readAll(): void {
    for (const message of this.#messages) message.isRead = true;
  }

  close(): void {
    this.#isOpen = false;
  }
}
