// The sessions of the account as the page Devices reads and holds them (ARCH-13): the pages of the list,
// and what the frames of the stream change of it (SECURITY-036, SECURITY-039, SECURITY-040).

import { useLayoutEffect, useState } from 'react';
import type { Frame, SessionItem } from '../contract';
import { type List, type ListPage, type Moving, RowMoves, send, useList } from '../shell';
import { useFrames } from '../startup';

/** How many sessions a page of the list holds: the contract's default for `limit`. */
const PAGE = 50;

/** What the list's pages are asked for: the search. */
interface Asks {
  readonly search: string;
}

/** What the list does for the frames. */
type Handle = Pick<List<SessionItem, Asks>, 'change' | 'follow' | 'now'>;

/** What the list is asked for as the page shows: every session. */
const EVERY_SESSION: Asks = { search: '' };

/** The ID `id` in the form in which two texts of one universally unique identifier (UUID) are the same. */
export function idOf(id: string): string {
  return id.toLowerCase();
}

/** The account's sessions: their reads, and what the frames change of the list that shows them. */
class Live {
  /** The sessions that a frame, or an answer, said have ended, by their ID: none comes back. */
  private readonly ended = new Set<string>();
  /** The sessions that a frame said began, by their ID, until a first page has come that was asked for since. */
  private readonly awaited = new Set<string>();
  /** The other sessions that the page knows of, by their ID, whatever the list was read with. */
  private readonly others = new Set<string>();
  /** Whether the pages read with no search have a next one. */
  private hasMore = false;
  /** The rows that come and go, by the session's ID. */
  private readonly moves: RowMoves;
  /** The list, while the page is drawn. */
  private list: Handle | null = null;

  constructor(
    draw: (moving: Moving) => void,
    /** Takes whether the account is signed in elsewhere, as far as the page knows. */
    private readonly elsewhere: (isElsewhere: boolean) => void,
  ) {
    this.moves = new RowMoves(draw);
  }

  /** Changes `list` as the frames ask, until the function that this gives is called, as the page goes. */
  attach(list: Handle): () => void {
    this.list = list;
    return () => {
      this.list = null;
      this.moves.end();
    };
  }

  /** Reads a page of the sessions, as `useList` asks, whose rows then show none that has ended since. */
  readonly readPage = async ({ search }: Asks, cursor: string | null): Promise<ListPage<SessionItem>> => {
    const { body } = await send({
      operation: 'GET /v1/users/me/sessions',
      query: {
        limit: PAGE,
        ...(search === '' ? {} : { search }),
        ...(cursor === null ? {} : { cursor }),
      },
    });
    return {
      ...body,
      settle: (rows) => {
        const items = body.items.filter(({ id }) => !this.ended.has(idOf(id)));
        this.knows(items, search === '', cursor === null, body.next_cursor !== null);
        return [...rows, ...items];
      },
    };
  };

  /** Notes `items`, of a page of the list, the first where `isFirst`, which was read with no search where `isWhole`. */
  private knows(items: readonly SessionItem[], isWhole: boolean, isFirst: boolean, hasMore: boolean): void {
    if (isFirst) {
      for (const id of items.map((item) => idOf(item.id)).filter((id) => this.awaited.has(id))) {
        this.moves.comes(id);
      }
      this.awaited.clear();
    }
    if (isWhole) {
      this.hasMore = hasMore;
      if (isFirst) {
        this.others.clear();
      }
    }
    for (const { id, current } of items) {
      if (!current) {
        this.others.add(idOf(id));
      }
    }
    this.says();
  }

  /**
   * Takes a frame that the page asked for: one that says that a session began, which has the list read its
   * first page again, where no row shows it and it hasn't ended, one that says that a session ended, whose row goes, and
   * `stream.opened`, which has the first page read again where it says that the replay was cut short.
   */
  readonly frame = (frame: Frame): void => {
    if (frame.event === 'session.ended') {
      this.goes(idOf(frame.data.session_id));
    } else if (frame.event === 'session.created') {
      this.began(idOf(frame.data.session_id));
    } else if (frame.event === 'stream.opened' && frame.data.truncated) {
      this.list?.follow();
    }
  };

  /** Holds that the session `id` has ended, and has its row go, where one shows it. */
  readonly goes = (id: string): void => {
    this.ended.add(id);
    this.others.delete(id);
    this.says();
    const { list } = this;
    if (list !== null && this.rows().some((row) => idOf(row.id) === id)) {
      this.moves.goes(id, () => list.change(({ rows }) => rows.filter((row) => idOf(row.id) !== id)));
    }
  };

  /**
   * Gives what is called once every other session was signed out: it takes that each has ended which the page
   * knows of now, as the request goes, and reads the first page again (SECURITY-043). One that begins meanwhile may have come after
   * the API signed the others out, and that read says whether it is still there.
   */
  readonly signsOthersOut = (): (() => void) => {
    const known = [...this.others];
    return () => {
      for (const id of known) {
        this.goes(id);
      }
      this.hasMore = false;
      this.says();
      this.list?.follow();
    };
  };

  private began(id: string): void {
    if (this.ended.has(id) || this.rows().some((row) => idOf(row.id) === id)) {
      return;
    }
    this.awaited.add(id);
    this.others.add(id);
    this.says();
    this.list?.follow();
  }

  /** Says whether the account is signed in elsewhere, as far as the page knows. */
  private says(): void {
    this.elsewhere(this.others.size > 0 || this.hasMore);
  }

  /** The rows that show now, none while no row does. */
  private rows(): readonly SessionItem[] {
    const shown = this.list?.now().shown;
    return shown?.kind === 'rows' ? shown.rows : [];
  }
}

/** The list of the account's sessions, which the page Devices draws. */
export interface Devices {
  readonly list: List<SessionItem, Asks>;
  /** The sessions that the rows show now, none while no row shows. */
  readonly rows: readonly SessionItem[];
  /** How each row that moves does, by the session's ID in small letters. */
  readonly moving: Moving;
  /** Whether the account is signed in elsewhere, as far as the page knows. */
  readonly isElsewhere: boolean;
  /** What takes the ID of a session that has ended, in small letters. */
  readonly goes: (id: string) => void;
  /** Is called as the request that ends every other session goes, and gives what is called once it is done. */
  readonly signsOthersOut: () => () => void;
}

/** The sessions that show while no row does. */
const NONE: readonly never[] = [];

/** The list of the account's sessions, whose pages it reads as it is drawn, and which the frames of the stream change. */
export function useDevices(): Devices {
  const [moving, draw] = useState<Moving>(new Map());
  const [isElsewhere, setElsewhere] = useState(false);
  const [live] = useState(() => new Live(draw, setElsewhere));
  const list = useList(live.readPage, EVERY_SESSION, ({ id }) => idOf(id));
  const { change, follow, now, shown } = list;
  // Attached in the commit that draws the page, as its frames are asked for.
  useLayoutEffect(() => live.attach({ change, follow, now }), [live, change, follow, now]);
  useFrames('session.created', live.frame);
  useFrames('session.ended', live.frame);
  useFrames('stream.opened', live.frame);
  const rows = shown.kind === 'rows' ? shown.rows : NONE;
  return { list, rows, moving, isElsewhere, goes: live.goes, signsOthersOut: live.signsOthersOut };
}
