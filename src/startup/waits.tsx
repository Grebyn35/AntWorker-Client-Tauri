// The start-up screen while the reads that the window's frame shows are under way, which the
// window's composition file gives it (STARTUP-032).

import type { ReactNode } from 'react';
import { useStartsFocus } from './start';
import { Starting, Unreachable } from './start_screen';

/** A read that the window's frame shows, which an area gives `Waits` through the window's composition file. */
export interface WaitedRead {
  /**
   * Whether the read is under way, ended with a failure, or ended with what the window's frame
   * shows.
   */
  readonly state: 'reading' | 'failed' | 'read';
  /** Sends the read again, which `Try again` calls where the read failed. */
  readonly again: () => void;
}

/**
 * What `Waits` takes: the reads that it waits for, and what it shows once each has ended with what
 * the window's frame shows.
 */
export interface WaitsProps {
  readonly reads: readonly WaitedRead[];
  readonly children?: ReactNode;
}

/**
 * The start-up screen's spinner while one of `reads` is under way, its panel `Can't reach the
 * server` where none is under way and one failed, whose `Try again` sends again each one that
 * failed, and `children` once each has ended with what the window's frame shows (STARTUP-032).
 */
export function Waits({ reads, children }: WaitsProps) {
  const focus = useStartsFocus();
  if (reads.some((read) => read.state === 'reading')) {
    return <Starting />;
  }
  const failed = reads.filter((read) => read.state === 'failed');
  if (failed.length > 0) {
    return (
      <Unreachable
        tryAgain={() => {
          for (const read of failed) {
            read.again();
          }
        }}
        focus={focus}
      />
    );
  }
  return children;
}
