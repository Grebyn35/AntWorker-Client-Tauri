// The members of a workspace as the page Members reads and holds them (ARCH-13): the pages of the
// list, and what the frames of the stream change of it, row by row, as they arrive (MEMBERS-010 to
// MEMBERS-017, ADR-0061).

import type { Frame, Member, Role } from '../contract';
import { type List, type ListPage, type RowsShown, type SendFailure, send } from '../shell';

/** The operation that reads the members of a workspace. */
export const MEMBERS = 'GET /v1/workspaces/{workspace_id}/members';

/** How many members a page of the list holds: the contract's default for `limit`. */
const PAGE = 50;

/**
 * How many milliseconds a row that goes stays, while it fades and its gap closes, before it goes,
 * and how long a row that came is drawn as one that comes, as the kit's README of the table says.
 */
const MOVING = 400;

/** What the list's pages are asked for: the search, and the role that the filter chose, or `null` for every one. */
export interface Asks {
  readonly search: string;
  readonly role: Role | null;
}

/** How a row moves: it came while the person watched, or it goes (`Motion-02-Moments.dc.html`). */
export type Move = 'in' | 'out';

/** What the list does for the frames. */
type Handle = Pick<List<Member, Asks>, 'change' | 'follow' | 'now'>;

/** The rows of the list, with what they were read with, as a frame changes them. */
type Shown = Pick<RowsShown<Member, Asks>, 'rows' | 'asks' | 'next_cursor'>;

/**
 * What a frame, or a read that one asked for, says of a member: that they are in the workspace no
 * more, or what the read of them answered, or the role that a frame gave them, or both of these,
 * where the frame came during the read. Each that it doesn't say is `null`.
 */
interface Said {
  readonly gone: boolean;
  readonly member: Member | null;
  readonly role: Role | null;
}

/** What is said of a member who is in the workspace no more. */
const GONE: Said = { gone: true, member: null, role: null };

/** What the frames said of a member, with the number of the last, and that of the read whose answer it holds. */
interface Held extends Said {
  readonly at: number;
  readonly readAt: number;
}

/** The ID `id` in the form in which two texts of one universally unique identifier (UUID) are the same. */
export function idOf(id: string): string {
  return id.toLowerCase();
}

/** Whether the system's setting that reduces motion is on, while which a row goes at once (UI-09). */
function reducesMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The place in `rows` of the row of the member `id`, or -1 where they show none. */
function placeOf(rows: readonly Member[], id: string): number {
  return rows.findIndex((row) => idOf(row.user_id) === id);
}

/**
 * The rows of `shown` with `member` among them, where the list holds them: in the place of the row
 * that shows them, and otherwise by when they joined, the latest first, as the API orders them, and
 * so too where the row that shows them joined at another time. Where the list was read with another
 * role than theirs, without them. A member whom no row shows enters only a list that was read with no
 * search, since the API alone says whom a search finds (UI-13), and not under the last row while
 * there is a next page, whose read gives them.
 */
function withMember({ rows, asks, next_cursor }: Shown, member: Member): readonly Member[] {
  const at = placeOf(rows, idOf(member.user_id));
  const others = rows.filter((_, each) => each !== at);
  if (asks.role !== null && member.role !== asks.role) {
    return others;
  }
  if (at !== -1 && rows[at]?.joined_at === member.joined_at) {
    return rows.map((row, each) => (each === at ? member : row));
  }
  if (asks.search !== '') {
    return rows;
  }
  const joined = Date.parse(member.joined_at);
  const under = others.findIndex((row) => Date.parse(row.joined_at) <= joined);
  if (under !== -1) {
    return [...others.slice(0, under), member, ...others.slice(under)];
  }
  return next_cursor === null ? [...others, member] : others;
}

/** The rows of `shown` as `said` leaves them of the member `id`. */
function rowsAs(shown: Shown, id: string, { gone, member, role }: Said): readonly Member[] {
  const { rows } = shown;
  if (gone) {
    return rows.filter((row) => idOf(row.user_id) !== id);
  }
  const known = member ?? rows[placeOf(rows, id)];
  return known === undefined ? rows : withMember(shown, { ...known, role: role ?? known.role });
}

/** The members of one workspace: their reads, and what the frames change of the list that shows them. */
export class Live {
  /** The number of what the frames said last of a member. */
  private last = 0;
  /** What the frames said of each member whom one named, by their ID. */
  private readonly said = new Map<string, Held>();
  /** The members whose read is under way, by their ID, each with whether a frame asked for another meanwhile. */
  private readonly reading = new Map<string, boolean>();
  /** How many reads of the list's pages are under way. */
  private pages = 0;
  /** How each row that moves does, by the member's ID, and the wait after which it moves no more. */
  private readonly moves = new Map<
    string,
    { readonly move: Move; readonly wait: ReturnType<typeof setTimeout> }
  >();
  /** The list, while the page is drawn. */
  private list: Handle | null = null;

  constructor(
    private readonly workspace: string,
    private readonly draw: (moves: ReadonlyMap<string, Move>) => void,
  ) {}

  /** Changes `list` as the frames ask, until the function that this gives is called, as the page goes. */
  attach(list: Handle): () => void {
    this.list = list;
    return () => {
      this.list = null;
      for (const { wait } of this.moves.values()) {
        clearTimeout(wait);
      }
    };
  }

  /**
   * Reads a page of the members, as `useList` asks, whose rows then show what the frames said since
   * the read was sent (MEMBERS-016). The rows of a first page take the place of every row, so none
   * of those that moved moves on.
   */
  readonly readPage = async (asks: Asks, cursor: string | null): Promise<ListPage<Member>> => {
    const { search, role } = asks;
    const since = this.last;
    this.pages += 1;
    try {
      const { body } = await send({
        operation: MEMBERS,
        path: { workspace_id: this.workspace },
        query: {
          limit: PAGE,
          ...(search === '' ? {} : { search }),
          ...(role === null ? {} : { role }),
          ...(cursor === null ? {} : { cursor }),
        },
      });
      const { next_cursor } = body;
      const settle = (rows: readonly Member[]): readonly Member[] => {
        if (cursor === null) {
          this.stillAll();
        }
        return this.settled({ rows, asks, next_cursor }, since);
      };
      return { ...body, settle };
    } finally {
      this.pages -= 1;
    }
  };

  /**
   * Takes a frame that the page asked for: one of a member of the page's workspace, whatever the
   * case of the ID's letters, `workspace.transferred` of it, which changes the roles of two, and
   * `stream.opened`, which has the list read its first page again where it says that the replay was
   * cut short (MEMBERS-015).
   */
  readonly frame = (frame: Frame): void => {
    if (frame.event === 'stream.opened') {
      if (frame.data.truncated) {
        this.list?.follow();
      }
      return;
    }
    if (!('workspace_id' in frame.data) || idOf(frame.data.workspace_id) !== idOf(this.workspace)) {
      return;
    }
    switch (frame.event) {
      case 'member.joined':
      case 'member.updated':
        this.changed(idOf(frame.data.user_id), frame.event === 'member.joined');
        break;
      case 'member.left':
      case 'member.removed':
        this.say(idOf(frame.data.user_id), GONE);
        break;
      case 'member.role_changed':
        this.holds(idOf(frame.data.user_id), frame.data.role);
        break;
      case 'workspace.transferred':
        this.holds(idOf(frame.data.previous_owner_id), 'admin');
        this.holds(idOf(frame.data.owner_id), 'owner');
        break;
    }
  };

  /**
   * The rows of `shown`, one of each member, as what the frames said since the number `since`
   * leaves them.
   */
  private settled(shown: Shown, since: number): readonly Member[] {
    const seen = new Set<string>();
    let rows = shown.rows.filter(({ user_id }) => {
      const id = idOf(user_id);
      return !seen.has(id) && seen.add(id);
    });
    for (const [id, held] of this.said) {
      if (held.at > since) {
        // The page's answer is newer than that of a read of the member that ended before it was sent.
        const member = held.readAt > since ? held.member : null;
        rows = [...rowsAs({ ...shown, rows }, id, { ...held, member })];
      }
    }
    return rows;
  }

  /** Whether the list shows a row of the member `id`. */
  private shows(id: string): boolean {
    const shown = this.list?.now().shown;
    return shown?.kind === 'rows' && placeOf(shown.rows, id) !== -1;
  }

  /**
   * Has the member `id`, who joined where `joined` is true, or whose name, address or picture
   * changed, read again, where the list holds them or may come to, by a read of its pages that is
   * under way, and has the list read its first page again where a search holds, since the API alone
   * says whether it finds them (MEMBERS-010, MEMBERS-013, MEMBERS-014).
   */
  private changed(id: string, joined: boolean): void {
    if (this.list === null) {
      return;
    }
    const { shown, asks } = this.list.now();
    if (shown.kind !== 'rows' && this.pages === 0) {
      return;
    }
    if (asks.search !== '') {
      this.list.follow();
    } else if (joined || this.pages > 0 || this.shows(id)) {
      this.read(id);
    }
  }

  /**
   * Holds that the member `id` has the role `role`, and has them read where the list is asked for
   * that role and may not hold them yet (MEMBERS-012).
   */
  private holds(id: string, role: Role): void {
    if (this.list === null) {
      return;
    }
    const { asks } = this.list.now();
    const enters = asks.role === role && (this.pages > 0 || !this.shows(id));
    this.say(id, { gone: false, member: null, role });
    if (enters) {
      this.changed(id, true);
    }
  }

  /** Reads the member `id`, once the read of them under way has ended where one is (ARCH-13). */
  private read(id: string): void {
    if (this.reading.has(id)) {
      this.reading.set(id, true);
      return;
    }
    this.reading.set(id, false);
    const since = this.last;
    send({
      operation: 'GET /v1/workspaces/{workspace_id}/members/{user_id}',
      path: { workspace_id: this.workspace, user_id: id },
    }).then(
      (answer) => this.readEnded(id, since, { gone: false, member: answer.body, role: null }),
      (failure: SendFailure) =>
        this.readEnded(
          id,
          since,
          failure.kind === 'refusal' && failure.code === 'workspaces.member_not_found' ? GONE : null,
        ),
    );
  }

  /**
   * Holds `said`, what the read of the member `id` that was sent after the number `since` answered,
   * with the role that a frame gave them since, or nothing where the read failed, as `null` says,
   * where a frame said since that they are gone, and where one asked for another read, which this
   * sends.
   */
  private readEnded(id: string, since: number, said: Said | null): void {
    const again = this.reading.get(id) === true;
    this.reading.delete(id);
    if (this.list === null) {
      return;
    }
    if (again) {
      this.read(id);
      return;
    }
    const before = this.said.get(id);
    const newer = before !== undefined && before.at > since ? before : undefined;
    if (said !== null && newer?.gone !== true) {
      this.say(id, { ...said, role: newer?.role ?? null });
    }
  }

  /**
   * Holds `said` of the member `id`, over what was said of them before, but for what the last read
   * of them answered, where `said` gives their role alone, and changes the list by it: a row that
   * comes moves in, one that goes moves out and goes once it has, or at once while the system's
   * setting that reduces motion is on, and one that changes changes in its place.
   */
  private say(id: string, said: Said): void {
    this.last += 1;
    const at = this.last;
    const { member, readAt } = this.said.get(id) ?? { member: null, readAt: 0 };
    const answered = said.gone || said.member !== null;
    this.said.set(id, { ...said, at, ...(answered ? { readAt: at } : { member, readAt }) });
    this.still(id);
    const shown = this.list?.now().shown;
    if (shown?.kind !== 'rows') {
      return;
    }
    const before = placeOf(shown.rows, id) !== -1;
    const after = placeOf(rowsAs(shown, id, said), id) !== -1;
    const change = (): void => this.list?.change((now) => rowsAs(now, id, said));
    if (before && !after && !reducesMotion()) {
      this.move(id, 'out', change);
      return;
    }
    if (!before && after) {
      this.move(id, 'in', () => undefined);
    }
    change();
  }

  /** Has the row of the member `id` move as `move` says for {@link MOVING}, and calls `then` once it has. */
  private move(id: string, move: Move, then: () => void): void {
    const wait = setTimeout(() => {
      this.moves.delete(id);
      this.drawMoves();
      then();
    }, MOVING);
    this.moves.set(id, { move, wait });
    this.drawMoves();
  }

  /** Ends the move of the row of the member `id`, where it moves. */
  private still(id: string): void {
    const moving = this.moves.get(id);
    if (moving !== undefined) {
      clearTimeout(moving.wait);
      this.moves.delete(id);
      this.drawMoves();
    }
  }

  /** Ends the move of each row that moves. */
  private stillAll(): void {
    for (const id of [...this.moves.keys()]) {
      this.still(id);
    }
  }

  /** Draws how each row that moves does. */
  private drawMoves(): void {
    this.draw(new Map([...this.moves].map(([id, { move }]) => [id, move])));
  }
}
