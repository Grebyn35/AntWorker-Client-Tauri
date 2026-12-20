// The list of the person's workspaces that the switcher shows, a page at a time, with a search:
// its reads, `GET /v1/workspaces`, and what the switcher holds of their answers while it is open,
// which a frame that changes the person's workspaces has it read again (WORKSPACES-004,
// WORKSPACES-006 to WORKSPACES-010, WORKSPACES-019, ARCH-13).

import { useCallback, useEffect, useRef, useState } from 'react';
import type { WorkspaceItem } from '../contract';
import { type SendFailure, send, useWait } from '../shell';

/** How many workspaces a page of the list holds: the contract's default for `limit`. */
const PAGE = 50;

/**
 * How many milliseconds the list waits, after a change of the search field's words, for no further
 * change, before it reads its first page with them (WORKSPACES-009, UI-13).
 */
export const SEARCH_WAIT = 300;

/**
 * What the list's place shows: the bars, while the read of the first page that the opening or the
 * note's `Try again` sent is under way, the note of a failure of a read of the first page, as
 * {@link afterFailure} says where, or the rows that the reads
 * of the first page and of each next page read, with the `next_cursor` of the last page's answer,
 * the cursor of the next page, or `null` where there is none, the words of the search that they
 * were read with, and the number of the read of the first page that they were read from, or, where
 * a frame's read failed and they stayed, the number of that read.
 */
export type Shown =
  | { readonly kind: 'bars' }
  | { readonly kind: 'failed'; readonly failure: SendFailure }
  | {
      readonly kind: 'rows';
      readonly rows: readonly WorkspaceItem[];
      readonly next_cursor: string | null;
      readonly search: string;
      readonly first: number;
    };

/** Where the read of the next page is: none under way, under way, or ended with a failure that `Try again` takes. */
export type More = 'idle' | 'reading' | 'failed';

/** What the list holds, and what reads it. */
export interface List {
  readonly shown: Shown;
  /**
   * Whether the switcher shows `Searching`: from a change of the search until the last read of the
   * first page sent since, with its words, ends, whichever sent it, the wait after the change or a
   * frame (WORKSPACES-009, WORKSPACES-019), but until the note's `Try again` sends one, whose bars
   * show in its place (WORKSPACES-006).
   */
  readonly searching: boolean;
  readonly more: More;
  /** The time until which `Load more` waits after a refusal of `request.rate_limited`, or `null`. */
  readonly waitsUntil: Date | null;
  /**
   * Reads the first page again with `words`, as a change of the search field does, once
   * {@link SEARCH_WAIT} has passed with no further change, and drops the answer of each read that
   * was sent before.
   */
  readonly search: (words: string) => void;
  /** Reads the first page again with the search that the field holds, as the note's `Try again` does. */
  readonly again: () => void;
  /**
   * Reads the first page again with the search that the field holds, while the list shows what it
   * shows, as a frame that changes the person's workspaces asks (WORKSPACES-019).
   */
  readonly follow: () => void;
  /** Reads the next page of the rows that show, as `Load more` and its `Try again` do. */
  readonly loadMore: () => void;
}

/** The query of a read of the list: a page of {@link PAGE}, after `cursor`, of the workspaces whose names hold `words`. */
function queryOf(words: string, cursor: string | null) {
  return {
    limit: PAGE,
    ...(words === '' ? {} : { search: words }),
    ...(cursor === null ? {} : { cursor }),
  };
}

/**
 * How a read of the first page shows while it is under way: with the bars in the list's place, as
 * the opening and the note's `Try again` read it, with `Searching`, as a change of the search does,
 * or as the list showed, as a frame does.
 */
type Shows = 'bars' | 'searching' | 'shown';

/**
 * What the list's place shows once the read of the first page numbered `first`, which showed as
 * `shows` says, failed with `failure`, where it showed `showing`: the rows that showed, after a
 * frame's read, where at least one row showed (WORKSPACES-019), with the number `first`, so that the
 * answer of the next page that `Load more` reads after it is held, and otherwise the note of the
 * failure (WORKSPACES-006), in the place of an answer that held no workspace too (WORKSPACES-010).
 */
function afterFailure(shows: Shows, showing: Shown, failure: SendFailure, first: number): Shown {
  return shows === 'shown' && showing.kind === 'rows' && showing.rows.length > 0
    ? { ...showing, first }
    : { kind: 'failed', failure };
}

/**
 * The rows that show once `page`, a page of the list read with `search`, comes after `rows`, which
 * carry the number `first`, as {@link Shown} says, with the cursor of the page after `page`.
 */
function rowsOf(
  rows: readonly WorkspaceItem[],
  page: { readonly items: readonly WorkspaceItem[]; readonly next_cursor: string | null },
  search: string,
  first: number,
): Shown {
  return { kind: 'rows', rows: [...rows, ...page.items], next_cursor: page.next_cursor, search, first };
}

/**
 * The wait after a change of the search: `start` runs `then` once {@link SEARCH_WAIT} has passed,
 * in the place of a wait under way, and `end` ends a wait under way, as the list's going does.
 */
function usePause(): { readonly start: (then: () => void) => void; readonly end: () => void } {
  const pause = useRef<ReturnType<typeof setTimeout> | null>(null);
  const end = useCallback((): void => {
    if (pause.current !== null) {
      clearTimeout(pause.current);
      pause.current = null;
    }
  }, []);
  const start = useCallback(
    (then: () => void): void => {
      end();
      pause.current = setTimeout(() => {
        pause.current = null;
        then();
      }, SEARCH_WAIT);
    },
    [end],
  );
  useEffect(() => end, [end]);
  return { start, end };
}

/**
 * The list of the person's workspaces, whose first page it reads as it is drawn, with no search.
 * The answer of a read is dropped where the search changed, or another read of the first page was
 * sent, after the read of the first page that it is, or, for a next page, after the one whose number
 * the rows carried as it was sent: the one that they were read from, or the frame's read after
 * whose failure they stayed (WORKSPACES-009, WORKSPACES-019). It is dropped too where the list is
 * not drawn when it ends.
 */
export function useList(): List {
  const [shown, setShown] = useState<Shown>({ kind: 'bars' });
  const [searching, setSearching] = useState(false);
  const [more, setMore] = useState<More>('idle');
  const [waitsUntil, waitOn] = useWait();
  // The number of the last read of the first page that was sent.
  const last = useRef(0);
  // The words of the search that the field holds.
  const words = useRef('');
  // Whether the list is drawn, so that a read that ends once it is gone holds nothing.
  const drawn = useRef(true);
  const { start, end } = usePause();

  const readFirst = useCallback((search: string, shows: Shows) => {
    last.current += 1;
    const first = last.current;
    words.current = search;
    if (shows === 'searching') {
      setSearching(true);
    } else if (shows === 'bars') {
      setShown({ kind: 'bars' });
      setSearching(false);
      setMore('idle');
    }
    send({ operation: 'GET /v1/workspaces', query: queryOf(search, null) }).then(
      (answer) => {
        if (drawn.current && first === last.current) {
          setShown(rowsOf([], answer.body, search, first));
          setSearching(false);
          setMore('idle');
        }
      },
      (failure: SendFailure) => {
        if (drawn.current && first === last.current) {
          setShown((showing) => afterFailure(shows, showing, failure, first));
          setSearching(false);
          setMore((more) => (shows === 'shown' && more === 'failed' ? more : 'idle'));
        }
      },
    );
  }, []);

  useEffect(() => {
    drawn.current = true;
    readFirst('', 'bars');
    return () => {
      drawn.current = false;
    };
  }, [readFirst]);

  const loadMore = (): void => {
    if (shown.kind !== 'rows' || shown.next_cursor === null) {
      return;
    }
    const { rows, search, first } = shown;
    setMore('reading');
    send({ operation: 'GET /v1/workspaces', query: queryOf(search, shown.next_cursor) }).then(
      (answer) => {
        if (drawn.current && first === last.current) {
          setShown(rowsOf(rows, answer.body, search, first));
          setMore('idle');
        }
      },
      (failure: SendFailure) => {
        if (drawn.current && first === last.current) {
          // After a refusal that asks it to wait, `Load more` waits, and after an answered one it
          // shows again with nothing said (WORKSPACES-008).
          setMore(waitOn(failure) || failure.kind === 'answered' ? 'idle' : 'failed');
        }
      },
    );
  };

  const follow = useCallback(() => {
    end();
    readFirst(words.current, 'shown');
  }, [readFirst, end]);

  const search = (search: string): void => {
    words.current = search;
    // A read sent before the change shows no answer, and neither does a next page that follows it.
    last.current += 1;
    setSearching(true);
    start(() => readFirst(words.current, 'searching'));
  };

  return {
    shown,
    searching,
    more,
    waitsUntil,
    search,
    again: () => {
      end();
      readFirst(words.current, 'bars');
    },
    follow,
    loadMore,
  };
}
