export type Message = { from: string; isRead: boolean };

/** Counts messages until someone closes it. */
export class Inbox {
  readonly messages: Message[] = [];
  isOpen = true;

  receive(from: string): void {
    if (this.isOpen) this.messages.push({ from, isRead: false });
  }

  readAll(): void {
    for (const message of this.messages) message.isRead = true;
  }

  close(): void {
    this.isOpen = false;
  }
}
