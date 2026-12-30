// The one thing of the API's that an area holds while a part of the window is drawn, such as the person's
// account or the ways into it: its read as that part comes, and its reads again (ARCH-13).

import { useEffect, useState } from 'react';
import type { Frame } from '../contract';
import type { SendFailure } from './bridge';

/** Where the read of the thing is: under way, ended with a failure, or ended with the thing. */
export type ReadState<T> =
  | { readonly state: 'reading' }
  | { readonly state: 'failed'; readonly failure: SendFailure }
  | { readonly state: 'read'; readonly held: T };

/** Is called once a read has ended, however it did, or once none begins any more, since the part that holds the thing has gone. */
type Told = () => void;

/**
 * The thing that `ask` reads, as the area holds it, which `draw` draws at each change, and its reads, of
 * which one is under way at a time.
 */
export class HeldRead<T> {
  private state: ReadState<T> = { state: 'reading' };
  /** Whether the part that holds the thing is drawn: a read that ends once it is gone holds nothing, and none begins. */
  private drawn = false;
  /** Whether a read is under way, and whether it is to be followed by another. */
  private reading = false;
  private more = false;
  /** How many answers to a change of the thing were held: a read that began before one may answer what held before it. */
  private changes = 0;
  /** What waits for the end of the next read that begins. */
  private waiting: Told[] = [];

  constructor(
    private readonly ask: () => Promise<T>,
    private readonly draw: (state: ReadState<T>) => void,
  ) {}

  /** Reads the thing from now on, as the part that holds it is drawn. */
  readonly comes = (): void => {
    this.drawn = true;
    this.again();
  };

  /** Reads and holds nothing any more, as that part goes, and tells what waits for the next read, which doesn't begin. */
  readonly goes = (): void => {
    this.drawn = false;
    for (const tell of this.waiting) {
      tell();
    }
  };

  /** The thing that the area holds now, as a handler reads it between drawings, or `null` where it holds none. */
  readonly now = (): T | null => (this.state.state === 'read' ? this.state.held : null);

  /** Sends the first read, and again where it failed, which shows that it is under way, and its failure. */
  readonly again = (): void => {
    this.show({ state: 'reading' });
    this.read(true);
  };

  /**
   * Reads the thing again, while the area holds it, where `frame` says that it may have changed: one that
   * the area asked for of the thing, or `stream.opened`, where it says that the replay was cut short.
   */
  readonly told = (frame: Frame): void => {
    if (frame.event !== 'stream.opened' || frame.data.truncated) {
      this.follow();
    }
  };

  /**
   * Reads the thing again, and resolves once a read that began after this was called has ended, after
   * which the area holds what it answered, or what it held before, where it failed. Once the part that holds
   * the thing has gone, a read that ends has the area hold nothing, and none begins: this resolves all the same.
   */
  readonly readAgain = (): Promise<void> =>
    new Promise((told) => {
      if (this.drawn) {
        this.waiting.push(told);
        this.follow();
      } else {
        told();
      }
    });

  /** Holds what `change` makes of the thing that the area holds, as an answer to a change of it says, and reads the thing again. */
  readonly hold = (change: (held: T) => T): void => {
    if (this.state.state === 'read') {
      this.changes += 1;
      this.show({ state: 'read', held: change(this.state.held) });
      this.follow();
    }
  };

  /** Reads the thing again, once the read that is under way has ended, where one is, while the part that holds it is drawn. */
  private follow(): void {
    if (this.reading) {
      this.more = true;
    } else if (this.drawn && this.state.state === 'read') {
      this.read(false);
    }
  }

  /** Reads the thing, and shows a failure where the read is the `first`: a read again that fails leaves the area what it holds. */
  private read(first: boolean): void {
    this.reading = true;
    this.more = false;
    const { changes, waiting } = this;
    this.waiting = [];
    this.ask().then(
      (held) => {
        if (changes === this.changes) {
          this.show({ state: 'read', held });
        }
        this.ended(changes, waiting);
      },
      (failure: SendFailure) => {
        if (first) {
          this.show({ state: 'failed', failure });
        }
        this.ended(changes, waiting);
      },
    );
  }

  /**
   * Tells `waiting` that the read which began after `changes` answers to a change has ended, and reads the
   * thing again, where that was asked for meanwhile. Where an answer to a change overtook the read, what
   * waits for the thing waits for the read that then follows.
   */
  private ended(changes: number, waiting: readonly Told[]): void {
    this.reading = false;
    const overtaken = changes !== this.changes && this.drawn;
    if (overtaken) {
      this.waiting.push(...waiting);
    }
    if (this.more) {
      this.follow();
    }
    for (const tell of overtaken ? [] : waiting) {
      tell();
    }
  }

  private show(state: ReadState<T>): void {
    if (this.drawn) {
      this.state = state;
      this.draw(state);
    }
  }
}

/**
 * What the component that calls this holds of the thing that `ask` reads, from its first drawing on, and
 * the reads. `ask` rejects with a {@link SendFailure}, and `held`, where it is given, takes the thing each
 * time that it is held, also where the window doesn't draw it before the next. It keeps to the `ask` and the
 * `held` that it is first drawn with.
 */
export function useHeldRead<T>(
  ask: () => Promise<T>,
  held?: (thing: T) => void,
): readonly [ReadState<T>, HeldRead<T>] {
  const [state, draw] = useState<ReadState<T>>({ state: 'reading' });
  const [reads] = useState(
    () =>
      new HeldRead(ask, (state) => {
        if (state.state === 'read') {
          held?.(state.held);
        }
        draw(state);
      }),
  );
  useEffect(() => {
    reads.comes();
    return reads.goes;
  }, [reads]);
  return [state, reads];
}
