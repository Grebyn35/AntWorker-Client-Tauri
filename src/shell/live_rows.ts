// The rows of a list whose items the frames of the stream change one by one, as they arrive, for each area that
// gives its list here: what the pages, the reads of one item, the answers to a change and the frames say of
// each item, of which the newest holds (ARCH-13, SHELL-154 to SHELL-159, SHELL-162, ADR-0061, ADR-0081).

import { useLayoutEffect, useReducer, useState } from 'react';
import type { SendFailure } from './bridge';
import { type List, type ListAsks, type ListPage, type ReadPage, useList } from './list';
import { refusedAs } from './refusals';
import { type Moving, RowMoves } from './row_moves';

/** How an area reads one item of its list by its ID. */
interface ReadsOne<Item> {
  /** Reads the item whose ID is `id`. Rejects with a {@link SendFailure}. */
  readonly read: (id: string) => Promise<Item>;
  /** The code of the refusal of that read that says that there is no such item. */
  readonly goneAs: string;
  /** The time by which the API orders the list, the latest first. */
  readonly timeOf: (item: Item) => string;
}

/** What an area gives of a list whose rows change one by one. */
export interface LiveKind<Item, Asks extends ListAsks> {
  /** Reads a page of the list, as {@link useList} asks. */
  readonly readPage: ReadPage<Item, Asks>;
  /** An item that an answer gave, as the list holds it: with its ID in the form in which two texts of one ID are the same. */
  readonly held: (item: Item) => Item;
  /** The ID of an item that the list holds, in that form, in which the area names an item to the list too. */
  readonly idOf: (item: Item) => string;
  /** How one item is read, or `null` where the API has no operation that reads one: the list then reads its first page again for it. */
  readonly one: ReadsOne<Item> | null;
  /** Whether a list that was asked for with `asks` holds `item`, by what its filter chose. */
  readonly fits: (asks: Asks, item: Item) => boolean;
}

/** What the list does for what is said of its items. */
type Handle<Item, Asks extends ListAsks> = Pick<List<Item, Asks>, 'change' | 'follow' | 'now'>;

/** What an answer gave of an item, with the number at which its request was sent. */
interface Answered<Item> {
  readonly item: Item;
  readonly at: number;
}

/** What a frame gave of an item, with the number at which the frame came. */
interface Told<Item> {
  readonly change: (item: Item) => Item;
  readonly at: number;
}

/**
 * What is held of an item beside its row, each part with a number, of which a later one is the newer: what
 * a frame said has the number at which the frame came, and an answer the one at which its request was sent,
 * since it may be older than each frame that came after that.
 */
interface Held<Item> {
  /** The number of the last that said that the item is gone, or 0. */
  readonly gone: number;
  /** What the frames gave of it, in the order in which they came. */
  readonly told: readonly Told<Item>[];
  /** What the last read of it, or the last answer to a change of it, gave. */
  readonly read: Answered<Item> | null;
  /** What the last page that held it gave, which its row is of where no answer of its own is newer, or `null`. */
  readonly page: Answered<Item> | null;
}

/**
 * A page that the rows are of: the number at which its read was sent, and the time in milliseconds of the
 * last item that it held, down to which the list holds each item, `Infinity` where it held none, or
 * `-Infinity` for the last page, under which there is none.
 */
interface PageRead {
  readonly at: number;
  readonly end: number;
}

/**
 * What holds of an item of which `held` is held, beside `row`, what a page gave of it, where one did: the
 * newer of that and of its own last answer, with what the frames gave of it after that, or `null` where
 * neither is there, or where it is gone since.
 */
function latest<Item>({ gone, told, read }: Held<Item>, row: Answered<Item> | null): Answered<Item> | null {
  const answered = read !== null && read.at > (row?.at ?? 0) ? read : row;
  if (answered === null || gone > answered.at) {
    return null;
  }
  const since = told.filter(({ at }) => at > answered.at);
  return { ...answered, item: since.reduce((item, { change }) => change(item), answered.item) };
}

/** The items of one list: their reads, and what is said of each that changes the list that shows them. */
class LiveRows<Item, Asks extends ListAsks> {
  /** The last number given, to what a frame said as it came, or to a request as it was sent. */
  private last = 0;
  /** What is held, by its ID, of each item that a page held, that was read or answered, or of which a frame said something. */
  private readonly held = new Map<string, Held<Item>>();
  /** The items whose read is under way, by their ID, each with whether another was asked for meanwhile. */
  private readonly reading = new Map<string, boolean>();
  /** The items that came and that no operation reads by themselves, by their ID, until a first page has come that was asked for since. */
  private readonly awaited = new Set<string>();
  /** How many reads of the list's pages are under way. */
  private underWay = 0;
  /** The pages that the rows are of, in their order. */
  private pages: readonly PageRead[] = [];
  /** The rows that move, by the item's ID. */
  private readonly moves: RowMoves;
  /** The ID of the item of which the person is asked something, or `null`. */
  private asked: string | null = null;
  /** The list, while it is drawn. */
  private list: Handle<Item, Asks> | null = null;

  constructor(
    private readonly kind: LiveKind<Item, Asks>,
    draw: (moving: Moving) => void,
    /** Has the list drawn again as something is said of an item, also where no row changes, so that what is drawn by {@link known} follows. */
    private readonly said: () => void,
  ) {
    this.moves = new RowMoves(draw);
  }

  /**
   * Changes `list` as is said of its items, until the function that this gives is called, as the list goes,
   * which ends the wait of each row that moves too.
   */
  attach(list: Handle<Item, Asks>): () => void {
    this.list = list;
    return () => {
      this.list = null;
      this.moves.end();
    };
  }

  /** Reads a page of the list, as {@link useList} asks, whose rows then show what is newer than its answer too (SHELL-158). */
  readonly readPage = async (asks: Asks, cursor: string | null): Promise<ListPage<Item>> => {
    const at = this.sends();
    this.underWay += 1;
    try {
      const { items, next_cursor } = await this.kind.readPage(asks, cursor);
      const page = { items: items.map(this.kind.held), next_cursor };
      const settle = (rows: readonly Item[]): readonly Item[] => {
        if (cursor !== null) {
          return this.settled(rows, page, asks, at);
        }
        this.pages = [];
        const first = this.settled(rows, page, asks, at);
        this.awaited.clear();
        return first;
      };
      return { ...page, settle };
    } finally {
      this.underWay -= 1;
    }
  };

  /** The number of a request that is about to be sent, which {@link answered}, {@link gone} and {@link failed} take with what became of it. */
  readonly sends = (): number => {
    this.last += 1;
    return this.last;
  };

  /** Has the list read its first page again, as where a frame says that frames were lost, and the item read of which the person is asked something (SHELL-162). */
  readonly follow = (): void => {
    this.list?.follow();
    this.readsAsked(this.asked);
  };

  /**
   * Takes that the person is asked something of the item `id`, until the function that this gives is called. It is
   * read then, since a page that is under way, or a search that waits to be sent, may leave it out by what was said
   * of it before, and again where something says that it changed, as one that a row shows, whether a row shows it or
   * not, so that {@link known} follows it (SHELL-162).
   */
  readonly asksOf = (id: string): (() => void) => {
    this.asked = id;
    this.readsAsked(id);
    return () => {
      this.asked = null;
    };
  };

  /**
   * Takes that the item `id` is gone, whose row goes, where one shows it (SHELL-155): by a frame, or by the
   * answer to a request that was sent as {@link sends} gave the number `at`, since which it may have come again.
   */
  readonly gone = (id: string, at: number = this.sends()): void =>
    this.hold(id, { gone: Math.max(at, this.heldOf(id).gone) });

  /**
   * Takes that a request of the person's of the item `id`, which was sent as {@link sends} gave the number `at`,
   * ended with `failure`: where that says that there is no such item, as the code of a read of one does, it is gone.
   */
  readonly failed = (id: string, failure: SendFailure, at: number): void => {
    if (this.kind.one !== null && refusedAs(failure, this.kind.one.goneAs)) {
      this.gone(id, at);
    }
  };

  /**
   * Takes that the item `id` is gone, as {@link gone} does, but leaves its row, of which the area says something,
   * until a first page comes, or {@link leaves} has it go.
   */
  readonly goneButShown = (id: string): void => {
    this.held.set(id, { ...this.heldOf(id), gone: this.sends() });
  };

  /** Has the row of the item `id` go, where {@link goneButShown} took that it is gone and no page has held it since. */
  readonly leaves = (id: string): void => this.hold(id, {});

  /** Takes what a frame gave of the item `id`, which `change` makes of it: its row shows that, with no request (SHELL-156). */
  readonly told = (id: string, change: (item: Item) => Item): void =>
    this.hold(id, { told: [...this.heldOf(id).told, { change, at: this.sends() }] });

  /**
   * Takes that the item `id` changed, or, where `comes` is true, that it came to the list, and has it read:
   * where a row shows it, or `comes` is true, or a read of it, or of a page that may hold it, is under way
   * (SHELL-154). Where a search holds, and where no operation reads one item, has the list read its first
   * page again instead (SHELL-157), which brings the row of one that came. The item of which the person is asked
   * something is read in each case, where an operation reads one (SHELL-162).
   */
  readonly changed = (id: string, comes: boolean): void => {
    if (this.list === null) {
      return;
    }
    const isRead = this.readsAsked(id);
    const { shown, asks } = this.list.now();
    if (shown.kind !== 'rows' && this.underWay === 0) {
      return;
    }
    if (this.kind.one === null && comes) {
      if (this.rowOf(id) === undefined) {
        this.awaited.add(id);
      }
      // It is there again, also before the page that is read for it comes.
      this.held.set(id, { ...this.heldOf(id), gone: 0 });
    }
    if (asks.search !== '' || this.kind.one === null) {
      this.list.follow();
    } else if (
      !isRead &&
      (comes || this.underWay > 0 || this.reading.has(id) || this.rowOf(id) !== undefined)
    ) {
      this.read(id, this.kind.one);
    }
  };

  /**
   * Takes `given`, what the API answered to a request that made it or changed it, which was sent as
   * {@link sends} gave the number `at`: its row shows it, or comes (SHELL-159). Where a search holds and no
   * row shows the item, has the list read its first page again instead.
   */
  readonly answered = (given: Item, at: number): void => {
    const item = this.kind.held(given);
    const id = this.kind.idOf(item);
    if (this.list !== null && this.list.now().asks.search !== '' && this.rowOf(id) === undefined) {
      this.list.follow();
    } else if (at > (this.heldOf(id).read?.at ?? 0)) {
      this.hold(id, { read: { item, at } });
    }
  };

  /** The row that the list shows of the item `id`, or `undefined` where it shows none. */
  readonly rowOf = (id: string): Item | undefined => {
    const shown = this.list?.now().shown;
    return shown?.kind === 'rows' ? shown.rows[this.placeOf(shown.rows, id)] : undefined;
  };

  /**
   * The item `id` by what was said last of it, whether a row shows it or not, also where it is gone since, as what
   * the person is asked of it reads it, or `undefined` where neither a page nor an answer of its own gave it.
   */
  readonly known = (id: string): Item | undefined => {
    const held = this.heldOf(id);
    return latest({ ...held, gone: 0 }, held.page)?.item;
  };

  /** The row of the item `id`, as {@link rowOf} gives it, but none where it is going. */
  readonly staying = (id: string): Item | undefined => (this.moves.isGoing(id) ? undefined : this.rowOf(id));

  /** Whether the rows may lack the item `id`: none shows it, or a page is read whose answer may be older than what was said of it. */
  readonly mayLack = (id: string): boolean => this.underWay > 0 || this.rowOf(id) === undefined;

  /** What is held of the item `id`, of which nothing may have been said yet. */
  private heldOf(id: string): Held<Item> {
    return this.held.get(id) ?? { gone: 0, told: [], read: null, page: null };
  }

  /** The place in `rows` of the row of the item `id`, or -1 where they show none. */
  private placeOf(rows: readonly Item[], id: string): number {
    return rows.findIndex((row) => this.kind.idOf(row) === id);
  }

  /** The time of `item` in milliseconds, or 0 where the area gives none, as it gives none where nothing reads one item. */
  private timeOf(item: Item): number {
    return this.kind.one === null ? 0 : Date.parse(this.kind.one.timeOf(item));
  }

  /**
   * `rows` with `item` among them: in the place of the row that shows it, where its time is that row's, and
   * otherwise by its time, the latest first, as the API orders them.
   */
  private withItem(rows: readonly Item[], item: Item): readonly Item[] {
    const at = this.placeOf(rows, this.kind.idOf(item));
    const before = rows[at];
    const time = this.timeOf(item);
    if (before !== undefined && this.timeOf(before) === time) {
      return rows.map((row, each) => (each === at ? item : row));
    }
    const others = rows.filter((_, each) => each !== at);
    const under = others.findIndex((row) => this.timeOf(row) <= time);
    return under === -1 ? [...others, item] : [...others.slice(0, under), item, ...others.slice(under)];
  }

  /**
   * The rows once `page`, which was asked for with `asks` by the read numbered `at`, came under `rows`, one
   * row of each item: each item that the page holds, as {@link latest} says, and each one that an answer of
   * its own gave that is newer than the page that would hold it ({@link enters}). A row that is going stays
   * until it has gone, but where the page holds the item again.
   */
  private settled(
    rows: readonly Item[],
    { items, next_cursor }: ListPage<Item>,
    asks: Asks,
    at: number,
  ): readonly Item[] {
    const last = items.at(-1);
    const end = last === undefined ? Infinity : this.timeOf(last);
    this.pages = [...this.pages, { at, end: next_cursor === null ? -Infinity : end }];
    let all = rows;
    for (const given of items) {
      const id = this.kind.idOf(given);
      const held = this.heldOf(id);
      const page = { item: given, at };
      this.held.set(id, { ...held, page });
      const item = latest(held, page)?.item;
      if (item !== undefined && this.kind.fits(asks, item)) {
        this.moves[this.awaited.has(id) ? 'comes' : 'stays'](id);
        // It stands where this page has it (SHELL-093), or, where a newer answer gives it another time, where that has it.
        all =
          this.timeOf(item) === this.timeOf(given)
            ? [...all.filter((row) => this.kind.idOf(row) !== id), item]
            : this.withItem(all, item);
      }
    }
    for (const [id, held] of this.held) {
      const answered = latest(held, null);
      if (answered !== null && this.enters(answered, held, asks)) {
        this.moves.stays(id);
        all = this.withItem(all, answered.item);
      }
    }
    return all;
  }

  /**
   * Whether a list that was asked for with `asks` holds the item that an answer of its own gave, as
   * `answered` says, whether a row shows it or not: not while it holds a search, since the API alone says
   * which items that finds (UI-13), not where the filter doesn't hold it, and only where the page that would
   * hold it, by its time, and the last page that did hold it, as `held` says, were asked for before that
   * answer's request. An item whose time is before the end of the last page is given by the read of the next.
   */
  private enters({ item, at }: Answered<Item>, held: Held<Item>, asks: Asks): boolean {
    const time = this.timeOf(item);
    const page = this.pages.find(({ end }) => time >= end);
    return (
      asks.search === '' &&
      this.kind.fits(asks, item) &&
      page !== undefined &&
      Math.max(page.at, held.page?.at ?? 0) < at
    );
  }

  /** Reads the item `id` where the person is asked something of it, and gives whether it does. */
  private readsAsked(id: string | null): boolean {
    const { one } = this.kind;
    if (one === null || id === null || id !== this.asked) {
      return false;
    }
    this.read(id, one);
    return true;
  }

  /** Reads the item `id` as `one` says, once the read of it under way has ended where one is (ARCH-13). */
  private read(id: string, one: ReadsOne<Item>): void {
    if (this.reading.has(id)) {
      this.reading.set(id, true);
      return;
    }
    this.reading.set(id, false);
    const at = this.sends();
    one.read(id).then(
      (item) => this.readEnded(id, one, { item: this.kind.held(item), at }, 0),
      (failure: SendFailure) => this.readEnded(id, one, null, refusedAs(failure, one.goneAs) ? at : 0),
    );
  }

  /**
   * Holds what a read of the item `id` gave, `read`, or that it says that the item is gone, at the number
   * `gone`, or nothing where it failed otherwise, but where another read was asked for meanwhile, which this
   * sends in its place.
   */
  private readEnded(id: string, one: ReadsOne<Item>, read: Answered<Item> | null, gone: number): void {
    const again = this.reading.get(id) === true;
    this.reading.delete(id);
    if (this.list === null) {
      return;
    }
    if (again) {
      this.read(id, one);
    } else if (read === null) {
      // A read that says that it is gone says less than a frame that said so after it was sent.
      this.hold(id, { gone: Math.max(gone, this.heldOf(id).gone) });
    } else if (read.at > (this.heldOf(id).read?.at ?? 0)) {
      this.hold(id, { read });
    }
  }

  /**
   * Holds `said` of the item `id`, over what is held of the same, and has the list show what then holds of
   * it ({@link latest}): a row that comes moves in, one that is to go moves out and goes once it has, or at
   * once while the system's setting that reduces motion is on, and one that changes changes in its place. An
   * answer alone brings a row: of an item that no row shows, what a frame gave shows nothing.
   */
  private hold(id: string, said: Partial<Held<Item>>): void {
    const held = { ...this.heldOf(id), ...said };
    this.held.set(id, held);
    const { list } = this;
    if (list === null) {
      return;
    }
    this.said();
    const { shown } = list.now();
    if (shown.kind !== 'rows') {
      return;
    }
    const { asks } = shown;
    const row = this.rowOf(id);
    if (row === undefined) {
      const answered = said.read === undefined ? null : latest(held, null);
      if (answered !== null && this.enters(answered, held, asks)) {
        this.moves.comes(id);
        list.change(({ rows }) => this.withItem(rows, answered.item));
      }
      return;
    }
    const item = latest(held, held.page)?.item;
    if (item !== undefined && this.kind.fits(asks, item)) {
      this.moves.stays(id);
      list.change(({ rows }) => this.withItem(rows, item));
      return;
    }
    this.moves.goes(id, () => list.change(({ rows }) => rows.filter((each) => this.kind.idOf(each) !== id)));
  }
}

/** A list whose rows change one by one, as the area that draws it reads it. */
export interface LiveList<Item, Asks extends ListAsks> {
  readonly list: List<Item, Asks>;
  /** What takes what is said of the list's items. */
  readonly live: LiveRows<Item, Asks>;
  /** How each row that moves does, by the item's ID. */
  readonly moving: Moving;
}

/**
 * The list of `kind`, whose first page is read as it is drawn, asked for with `asks`, as {@link useList}
 * reads it, and whose rows change as the area tells `live` of its items. It keeps to the `kind` and the
 * `asks` that it is first drawn with: an area draws the list of other things, such as another workspace's,
 * as another.
 */
export function useLiveList<Item, Asks extends ListAsks>(
  kind: LiveKind<Item, Asks>,
  asks: Asks,
): LiveList<Item, Asks> {
  const [moving, draw] = useState<Moving>(new Map());
  const [, drawAgain] = useReducer((times: number) => times + 1, 0);
  const [live] = useState(() => new LiveRows(kind, draw, drawAgain));
  const list = useList(live.readPage, asks, kind.idOf);
  const { change, follow, now } = list;
  // Attached in the commit that draws the list, as the frames that change it are asked for.
  useLayoutEffect(() => live.attach({ change, follow, now }), [live, change, follow, now]);
  return { list, live, moving };
}

/** Has the list that `live` is of follow the item `id`, of which the person is asked something, or none where it is `null`, as {@link LiveRows.asksOf} says. */
export function useAskedOf<Item, Asks extends ListAsks>(
  live: LiveList<Item, Asks>['live'],
  id: string | null,
): void {
  useLayoutEffect(() => (id === null ? undefined : live.asksOf(id)), [live, id]);
}
