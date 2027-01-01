// How many invitations wait, which the tab of a workspace's and the bell of the person's own show beside their
// words (`App-04-Invitations-states.dc.html`, "Counting without a total"): no operation gives a total, so the
// first page is counted.

import { useEffect, useState } from 'react';

/** How many invitations a page holds: the contract's default for `limit`. */
export const PAGE = 50;

/** How many invitations the first page holds, and whether there is a next one. */
interface Waiting {
  readonly count: number;
  readonly more: boolean;
}

/** Reads the first page of the invitations. */
type ReadFirst = () => Promise<{ readonly items: readonly unknown[]; readonly next_cursor: string | null }>;

/** The count of the invitations that `read` reads, one read at a time, which `draw` draws. */
class Count {
  /** Whether what counts them is drawn, and may read them. */
  private drawn = false;
  /** Whether a read is under way, and whether one was asked for since. */
  private reading = false;
  private asked = false;

  constructor(
    private readonly read: ReadFirst,
    private readonly draw: (waiting: Waiting | null) => void,
  ) {}

  /** Counts them from now on, until the function that this gives is called, from which on it shows none. */
  readonly comes = (): (() => void) => {
    this.drawn = true;
    this.again();
    return () => {
      this.drawn = false;
      this.draw(null);
    };
  };

  /** Counts them again, once the read under way has ended where one is, whose answer may be older than what asked (ARCH-13). */
  readonly again = (): void => {
    if (!this.drawn) {
      return;
    }
    if (this.reading) {
      this.asked = true;
      return;
    }
    this.reading = true;
    this.read().then(
      ({ items, next_cursor }) => this.ended({ count: items.length, more: next_cursor !== null }),
      () => this.ended(null),
    );
  };

  /** Holds `waiting`, what a read counted, or what it held where the read failed, for which it is `null`, but where another was asked for meanwhile. */
  private ended(waiting: Waiting | null): void {
    this.reading = false;
    const { asked } = this;
    this.asked = false;
    if (asked) {
      this.again();
    } else if (waiting !== null && this.drawn) {
      this.draw(waiting);
    }
  }
}

/**
 * How many invitations wait, in words, as `50+` where the first page that `read` reads has a next one, or
 * `null` where that page holds none, while that isn't known, and while `isOn` is false, in which it reads nothing. They
 * are counted as what calls this is drawn, and again as the function that this gives beside it is called, such
 * as where a frame says that one came or went. It keeps to the `read` that it is first drawn with.
 */
export function useCount(read: ReadFirst, isOn: boolean): readonly [string | null, () => void] {
  const [waiting, draw] = useState<Waiting | null>(null);
  const [count] = useState(() => new Count(read, draw));
  useEffect(() => (isOn ? count.comes() : undefined), [count, isOn]);
  const shown = waiting === null || waiting.count === 0 ? null : waiting;
  return [shown === null ? null : `${shown.count}${shown.more ? '+' : ''}`, count.again];
}
