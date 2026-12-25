// The reading of a list of the API's, a page at a time, with a search, for every area that shows
// one: its reads, and what the list holds of their answers while it is drawn (UI-08, UI-13,
// ADR-0060).

import { useEffect, useState } from 'react';
import type { SendFailure } from './bridge';
import { useWait } from './wait';

/**
 * How many milliseconds a list waits, after a change of its search field's words, for no further
 * change, before it reads its first page with them (UI-13).
 */
const SEARCH_WAIT = 300;

/**
 * A page of a list: its items, and the cursor of the next page, or `null` on the last. Where an area
 * gives `settle`, the list shows the rows that it makes of those that show as the page comes, which
 * are none for a first page, in place of these with the page's items under them, such as without an
 * item that a frame said is gone since the read was sent.
 */
export interface ListPage<Item> {
  readonly items: readonly Item[];
  readonly next_cursor: string | null;
  readonly settle?: (rows: readonly Item[]) => readonly Item[];
}

/**
 * What the pages of a list are asked for: the words of its search, empty where there is none, and
 * what its area adds, such as the role of a filter.
 */
export interface ListAsks {
  readonly search: string;
}

/**
 * Reads a page of a list, asked for with `asks`: the first, where `cursor` is `null`, or the one
 * that `cursor` names. Rejects with a {@link SendFailure}.
 */
export type ReadPage<Item, Asks extends ListAsks> = (
  asks: Asks,
  cursor: string | null,
) => Promise<ListPage<Item>>;

/**
 * What the list's place shows: the bars, from the list's drawing or a press of the note's
 * `Try again` until a read of the first page ends whose answer or failure the list takes, the note of a failure of a
 * read of the first page, as {@link afterFailure} says where, or the rows that the reads of the first
 * page and of each next page read, with the `next_cursor` of the last page's answer, what they were
 * asked for with, the number of the read of the first page that they were read from, or, where the
 * read of {@link List.follow} failed and they stayed, the number of that read, and the row that the
 * last next page added, as {@link RowsShown.added} says which.
 */
export type ListShown<Item, Asks extends ListAsks> =
  | { readonly kind: 'bars' }
  | { readonly kind: 'failed'; readonly failure: SendFailure }
  | RowsShown<Item, Asks>;

/** The rows that a list shows, as {@link ListShown} says. */
interface RowsShown<Item, Asks extends ListAsks> {
  readonly kind: 'rows';
  readonly rows: readonly Item[];
  readonly next_cursor: string | null;
  readonly asks: Asks;
  readonly first: number;
  /**
   * The first row that the last page that {@link List.loadMore} read added, or, where it added none,
   * the last row then, and `null` where no such page came since the first was read, or no row
   * showed once it had.
   */
  readonly added: Item | null;
}

/**
 * What the list's foot says of the read of the next page: that none is under way, that one is, also
 * where its answer or its failure was dropped, until a read of the first page ends that the list
 * takes, or that one ended with a failure that `Try again` takes.
 */
export type ListMore = 'idle' | 'reading' | 'failed';

/** What a list holds of its reads. */
interface Held<Item, Asks extends ListAsks> {
  readonly shown: ListShown<Item, Asks>;
  /**
   * Whether the list says `Searching`: from a change of the search or of a filter until the last
   * read of the first page sent since, with it, ends, whichever sent it, the wait after the change of
   * the search, `filter` or `follow`, but until `again` sends one, whose bars show in its place.
   */
  readonly searching: boolean;
  readonly more: ListMore;
}

/** What a list holds as it is first drawn: the bars. */
const AT_FIRST = { shown: { kind: 'bars' }, searching: false, more: 'idle' } as const;

/** What a list holds, and what reads it. */
export interface List<Item, Asks extends ListAsks> extends Held<Item, Asks> {
  /** The time until which `Load more` waits after a refusal of `request.rate_limited`, or `null`. */
  readonly waitsUntil: Date | null;
  /**
   * Reads the first page again with `words`, as a change of the search field does, once 300
   * milliseconds have passed with no further change (UI-13), and drops the answer or the failure of
   * each read that was sent before.
   */
  readonly search: (words: string) => void;
  /**
   * Reads the first page again at once with `chosen` in the place of what it was asked for of the
   * same, as a choice of a filter does, and with the search that the field holds.
   */
  readonly filter: (chosen: Omit<Partial<Asks>, 'search'>) => void;
  /**
   * Reads the first page again with the search that the field holds and the filter that is chosen,
   * as the note's `Try again` does.
   */
  readonly again: () => void;
  /**
   * Reads the first page again with the search that the field holds and the filter that is chosen,
   * while the list shows what it shows, as a frame that changes the list asks (ARCH-13).
   */
  readonly follow: () => void;
  /** Reads the next page of the rows that show, as `Load more` and its `Try again` do. */
  readonly loadMore: () => void;
  /**
   * Shows what `how` makes of the rows that show, or of none where the list was read and holds no
   * item, which were read as `shown` says, as where a frame changes one of them (ARCH-13), and does
   * nothing while the bars or the note show.
   */
  readonly change: (how: (shown: RowsShown<Item, Asks>) => readonly Item[]) => void;
  /**
   * What the list shows as this is called, and what it is asked for then, the search that the field
   * holds and the filter that is chosen, as the handler of a frame reads them.
   */
  readonly now: () => { readonly shown: ListShown<Item, Asks>; readonly asks: Asks };
}

/**
 * What a list that held `held` holds once the read of the first page numbered `first` failed with
 * `failure`: the rows that showed, where at least one row showed and the list didn't say `Searching`,
 * as where a frame asked for the read, since they are then of the search and the filter that hold,
 * with the number `first`, so that the answer of the next page that `Load more` reads after it is
 * held, and otherwise the note of the failure, in the place of an answer that held no item too.
 */
function afterFailure<Item, Asks extends ListAsks>(
  { shown, searching, more }: Held<Item, Asks>,
  failure: SendFailure,
  first: number,
): Held<Item, Asks> {
  const stay = !searching && shown.kind === 'rows' && shown.rows.length > 0;
  return {
    shown: stay ? { ...shown, first } : { kind: 'failed', failure },
    searching: false,
    more: more === 'reading' ? 'idle' : more,
  };
}

/**
 * `rows` with each item once, by the ID that `idOf` gives of it, where the last of them that holds it
 * stands. The contract says in which order a list comes, and not that two of its pages hold no item
 * twice, and a list box or a table of React Aria's throws on two rows of one ID.
 */
function once<Item>(rows: readonly Item[], idOf: (item: Item) => string): readonly Item[] {
  const last = new Map(rows.map((row, at) => [idOf(row), at]));
  return rows.filter((row, at) => last.get(idOf(row)) === at);
}

/**
 * The rows of the first page, `page`, read with `asks`, which carry the number `first`, as the page's
 * `settle` leaves them, each item once ({@link once}).
 */
function firstRows<Item, Asks extends ListAsks>(
  { items, next_cursor, settle }: ListPage<Item>,
  asks: Asks,
  first: number,
  idOf: (item: Item) => string,
): RowsShown<Item, Asks> {
  const rows = once(settle?.([]) ?? items, idOf);
  return { kind: 'rows', rows, next_cursor, asks, first, added: null };
}

/**
 * The rows of `shown` once the next page, `page`, came under them, as the page's `settle` leaves
 * them, each item once ({@link once}), with the first that `shown` held no row of, by the ID that
 * `idOf` gives of each, or the last where it held each.
 */
function nextRows<Item, Asks extends ListAsks>(
  shown: RowsShown<Item, Asks>,
  { items, next_cursor, settle }: ListPage<Item>,
  idOf: (item: Item) => string,
): RowsShown<Item, Asks> {
  const rows = once(settle?.(shown.rows) ?? [...shown.rows, ...items], idOf);
  const before = new Set(shown.rows.map(idOf));
  const added = rows.find((row) => !before.has(idOf(row))) ?? rows.at(-1) ?? null;
  return { ...shown, rows, next_cursor, added };
}

/**
 * The reads of a list whose pages `read` reads, and what the list holds of them, which `draw` draws.
 * The answer or the failure of a read is dropped where the search changed, or another read of the
 * first page was sent, as a choice of a filter sends one, after the read of the first page that it is, or, for a next page, after the
 * one whose number the rows carried as it was sent: the one that they were read from, or the
 * frame's read after whose failure they stayed.
 */
class Reads<Item, Asks extends ListAsks> {
  private held: Held<Item, Asks> = AT_FIRST;
  /** The number of the last read of the first page that was sent, or of the last change of the search. */
  private last = 0;
  /** The wait after a change of the search, while one is under way. */
  private pause: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly read: ReadPage<Item, Asks>,
    /** The ID of an item, which no other item of the list has. */
    private readonly idOf: (item: Item) => string,
    /** What the list is asked for: the search that the field holds, and the filter that is chosen. */
    private asks: Asks,
    private readonly draw: (held: Held<Item, Asks>) => void,
    /** Has `Load more` wait after a failure that asks it to, and gives whether it does. */
    private readonly waitOn: (failure: SendFailure) => boolean,
  ) {}

  /** As {@link List.search} says. */
  readonly search = (words: string): void => {
    this.asks = { ...this.asks, search: words };
    // A read sent before the change shows no answer, and neither does a next page that follows it.
    this.last += 1;
    this.hold({ searching: true });
    this.endPause();
    this.pause = setTimeout(() => this.readFirst(), SEARCH_WAIT);
  };

  /** As {@link List.filter} says. */
  readonly filter = (chosen: Omit<Partial<Asks>, 'search'>): void => {
    this.asks = { ...this.asks, ...chosen };
    this.hold({ searching: true });
    this.readFirst();
  };

  /** As {@link List.again} says. */
  readonly again = (): void => {
    this.hold({ shown: { kind: 'bars' }, searching: false });
    this.readFirst();
  };

  /** As {@link List.follow} says. */
  readonly follow = (): void => this.readFirst();

  /** As {@link List.loadMore} says. */
  readonly loadMore = (): void => {
    const { shown } = this.held;
    if (shown.kind !== 'rows' || shown.next_cursor === null) {
      return;
    }
    const { asks, first } = shown;
    this.hold({ more: 'reading' });
    this.read(asks, shown.next_cursor).then(
      (page) => {
        const { shown } = this.held;
        if (this.takes(first) && shown.kind === 'rows') {
          this.hold({ shown: nextRows(shown, page, this.idOf), more: 'idle' });
        }
      },
      (failure: SendFailure) => {
        if (this.takes(first)) {
          // After a refusal that asks it to wait, `Load more` waits, and after an answered one it
          // shows again with nothing said.
          this.hold({ more: this.waitOn(failure) || failure.kind === 'answered' ? 'idle' : 'failed' });
        }
      },
    );
  };

  /** As {@link List.change} says. */
  readonly change = (how: (shown: RowsShown<Item, Asks>) => readonly Item[]): void => {
    const { shown } = this.held;
    if (shown.kind === 'rows') {
      this.hold({ shown: { ...shown, rows: how(shown) } });
    }
  };

  /** As {@link List.now} says. */
  readonly now = (): { readonly shown: ListShown<Item, Asks>; readonly asks: Asks } => ({
    shown: this.held.shown,
    asks: this.asks,
  });

  /** Whether the list takes what a read of the number `first` answered, or how it failed. */
  private takes(first: number): boolean {
    return first === this.last;
  }

  /** Holds `changed` in the place of what it holds of the same, and draws it. */
  private hold(changed: Partial<Held<Item, Asks>>): void {
    this.held = { ...this.held, ...changed };
    this.draw(this.held);
  }

  /** Ends the wait after a change of the search, where one is under way, also as the list goes. */
  readonly endPause = (): void => clearTimeout(this.pause);

  /**
   * Reads the first page with what the list is asked for, in the place of the read that the wait
   * after a change of the search would send. The list shows what it holds while the read is under way.
   */
  private readFirst(): void {
    this.endPause();
    this.last += 1;
    const first = this.last;
    const { asks } = this;
    this.read(asks, null).then(
      (page) => {
        if (this.takes(first)) {
          this.hold({ shown: firstRows(page, asks, first, this.idOf), searching: false, more: 'idle' });
        }
      },
      (failure: SendFailure) => {
        if (this.takes(first)) {
          this.hold(afterFailure(this.held, failure, first));
        }
      },
    );
  }
}

/**
 * The list whose pages `read` reads, which reads the first as it is drawn, asked for with `asks`,
 * and holds what {@link List} says of the reads that follow, while it is drawn. `idOf` gives the ID
 * of an item, by which the list tells the rows that a page added. It takes of the three what it is
 * given as it is first drawn.
 */
export function useList<Item, Asks extends ListAsks>(
  read: ReadPage<Item, Asks>,
  asks: Asks,
  idOf: (item: Item) => string,
): List<Item, Asks> {
  const [held, draw] = useState<Held<Item, Asks>>(AT_FIRST);
  const [waitsUntil, waitOn] = useWait();
  const [reads] = useState(() => new Reads(read, idOf, asks, draw, waitOn));
  useEffect(() => {
    reads.again();
    return reads.endPause;
  }, [reads]);
  const { search, filter, again, follow, loadMore, change, now } = reads;
  return { ...held, waitsUntil, search, filter, again, follow, loadMore, change, now };
}
