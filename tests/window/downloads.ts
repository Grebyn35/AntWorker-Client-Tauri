// What the window tests of the downloads share (TEST-07): the places that a person chooses in the
// system's save panel, for which the stand-in for the shell answers, the downloads that the window
// sent, how each ends as a test says, and the shell's word of how far one is.

import { act } from 'react';
import type { DownloadRequest } from '../../src/contract';
import type { DownloadFailure } from '../../src/shell/bridge';
import { deferred } from './page';
import { checkReply } from './reply_checks';
import type { StandInShell } from './shell';

/** A place that a person chooses, as the shell gives the window one: `Q3.pdf`, in Downloads. */
export const PLACE = { place: 3, name: 'Q3.pdf', folder: 'Downloads' };

/** A download, as the window sends it to the shell. */
interface SentDownload {
  readonly request: DownloadRequest;
  readonly place: number;
  readonly size: number;
  readonly transfer: number;
}

/** The downloads that the window sent to `shell`, in the order in which it sent them. */
export function downloadsOf(shell: StandInShell): SentDownload[] {
  return shell.inputsOf('download') as SentDownload[];
}

/** What ends the downloads that the window sends to a stand-in, each as a test says. */
export interface Ends {
  /** Ends the download at `at` of those that the window sent, counted from 0, with the file saved. */
  readonly saved: (at: number) => Promise<void>;
  /**
   * Ends it with `failure`, as the shell gives the window one. Throws where the copy of the contract
   * documents no such refusal of the download's operation (TEST-04).
   */
  readonly failed: (at: number, failure: DownloadFailure) => Promise<void>;
}

/**
 * Has the system's save panel of `shell` give `places`, in turn, each a place or `null` where the
 * person chooses none, and each time after the last the last, and has each download that the window
 * sends wait until the test ends it, by what this gives.
 */
export function holdsDownloads(
  shell: StandInShell,
  ...places: ({ readonly place: number; readonly name: string; readonly folder: string } | null)[]
): Ends {
  const left = [...places];
  shell.answer('choose_place', () => (left.length > 1 ? left.shift() : left[0]));
  shell.answer('stop_transfer', () => null);
  const sent: ReturnType<typeof deferred<null>>[] = [];
  shell.answer('download', () => {
    const ends = deferred<null>();
    sent.push(ends);
    return ends.promise;
  });
  return {
    saved: (at) => act(async () => sent[at]?.resolve(null)),
    failed: (at, failure) => {
      const operation = downloadsOf(shell)[at]?.request.operation;
      if (failure.kind === 'refusal' && operation !== undefined) {
        checkReply(operation, failure);
      }
      return act(async () => sent[at]?.reject(failure));
    },
  };
}

/** Tells the window that the download at `at` of those that it sent to `shell`, counted from 0, is at `percent`. */
export async function comes(shell: StandInShell, at: number, percent: number): Promise<void> {
  const transfer = downloadsOf(shell)[at]?.transfer;
  await act(() => shell.send('transfer', { transfer, percent }));
}
