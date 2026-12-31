// What the window says of a workspace that went (WORKSPACES-016), but of one that the person left or
// deleted themselves, of which the control that did it says so (WORKSPACES-039).

import { toastNews } from '../shell';
import { say } from './words';

/** The messages of the workspaces that went, while the area is drawn. */
export class News {
  /** What says that a workspace went whose end the person asked for, by its ID as the area holds it, until the request has ended: `null` until it went. */
  private readonly asked = new Map<string, (() => void) | null>();
  /** What closes each toast that was shown, while it may show. */
  private readonly closers: (() => void)[] = [];

  /** Closes each toast, and says nothing of what the person asked for, as the area stops being drawn (ARCH-13). */
  goes(): void {
    this.asked.clear();
    for (const close of this.closers) {
      close();
    }
  }

  /** Has the message of the workspace `id` wait until {@link ended} says how the request that ends it ended. */
  awaits(id: string): void {
    this.asked.set(id, null);
  }

  /** Takes that the request that ends the workspace `id` has ended: where it was not `done`, what went is said now, where it did. */
  ended(id: string, done: boolean): void {
    const says = this.asked.get(id);
    this.asked.delete(id);
    if (!done) {
      says?.();
    }
  }

  /** Calls `says`, which says that the workspace `id` went, at once, or once the person's own request has failed. */
  tells(id: string, says: () => void): void {
    if (this.asked.has(id)) {
      this.asked.set(id, says);
    } else {
      says();
    }
  }

  /** Shows the toast that says that the workspace named `went` went, and that the one named `opened` opened. */
  readonly toast = (went: string, opened: string): void => {
    this.closers.push(toastNews(say.noAccess(went), say.nowIn(opened)));
  };
}
