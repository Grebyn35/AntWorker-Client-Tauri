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
 * What the list's place shows: the bars, while the read of the first page that the opening or the
 * note's `Try again` sent is under way, the note of that read's failure, or the rows that the reads
 * of the first page and of each next page read, with the cursor of the next page, or `null` where
 * there is none, the words of the search that they were read with, and the number of the read of
 * the first page that they were read from.
 */
export type Shown =
  | { readonly kind: 'bars' }
  | { readonly kind: 'failed'; readonly failure: SendFailure }
  | {
      readonly kind: 'rows';
      readonly rows: readonly WorkspaceItem[];
      readonly next: string | null;
      readonly search: string;
      readonly first: number;
    };

/** Where the read of the next page is: none under way, under way, or ended with a failure that `Try again` takes. */
export type More = 'idle' | 'reading' | 'failed';

/** What the list holds, and what reads it. */
export interface List {
  readonly shown: Shown;
  /** Whether a read of the first page that a change of the search sent is under way. */
  readonly searching: boolean;
  readonly more: More;
  /** The time until which `Load more` waits after a refusal of `request.rate_limited`, or `null`. */
  readonly waitsUntil: Date | null;
  /** Reads the first page again with `words`, as a change of the search field does. */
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
 * What the list's place shows once a read of the first page that showed as `shows` says failed with
 * `failure`, where it showed `showing`: the rows that showed, after a frame's read (WORKSPACES-019),
 * whose next page `Load more` reads again where the read of it was dropped, and otherwise the note
 * of the failure (WORKSPACES-006).
 */
function afterFailure(shows: Shows, showing: Shown, failure: SendFailure): Shown {
  return shows === 'shown' && showing.kind === 'rows' ? showing : { kind: 'failed', failure };
}

/**
 * The list of the person's workspaces, whose first page it reads as it is drawn, with no search.
 * The answer of a read is dropped where a read of the first page was sent after the first page that
 * it is or follows (WORKSPACES-009), and where the list is not drawn when it ends.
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
          setShown({
            kind: 'rows',
            rows: answer.body.items,
            next: answer.body.next_cursor,
            search,
            first,
          });
          setSearching(false);
          setMore('idle');
        }
      },
      (failure: SendFailure) => {
        if (drawn.current && first === last.current) {
          setShown((showing) => afterFailure(shows, showing, failure));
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
    if (shown.kind !== 'rows' || shown.next === null) {
      return;
    }
    const { rows, next, search, first } = shown;
    setMore('reading');
    send({ operation: 'GET /v1/workspaces', query: queryOf(search, next) }).then(
      (answer) => {
        if (drawn.current && first === last.current) {
          setShown({
            kind: 'rows',
            rows: [...rows, ...answer.body.items],
            next: answer.body.next_cursor,
            search,
            first,
          });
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

  const follow = useCallback(() => readFirst(words.current, 'shown'), [readFirst]);

  return {
    shown,
    searching,
    more,
    waitsUntil,
    search: (search) => readFirst(search, 'searching'),
    again: () => readFirst(words.current, 'bars'),
    follow,
    loadMore,
  };
}
