// The members of a workspace as the page Members reads and holds them (ARCH-13): the pages of the
// list, and what the frames of the stream change of it, row by row, as they arrive (MEMBERS-010 to
// MEMBERS-017, ADR-0061).

import type { Frame, Member, Role } from '../contract';
import { type List, type ListPage, type SendFailure, send } from '../shell';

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

/** What a read of the member, or of a page, answered of them, with the number at which it was sent. */
interface Answered {
  readonly member: Member;
  readonly at: number;
}

/**
 * What is held of a member beside their row, each part with a number, of which a later one is the
 * newer: what a frame said, that they left or which role they were given, has the number at which
 * the frame came, and an answer the one at which its read was sent, since it may be older than each
 * such frame that came after that.
 */
interface Held {
  /** The number of the last that said that they are in the workspace no more, or 0. */
  readonly gone: number;
  /** The role that a frame gave them last. */
  readonly role: { readonly role: Role; readonly at: number } | null;
  /** What the last read of them answered. */
  readonly read: Answered | null;
  /** The number of the last page that held them, which their row is of where no read of them is newer, or 0. */
  readonly page: number;
}

/** What is held of a member of whom nothing was said. */
const NOTHING: Held = { gone: 0, role: null, read: null, page: 0 };

/**
 * A page that the rows are of: the number at which its read was sent, and the time in milliseconds
 * at which the last member that it held had joined, down to which the list holds each member who
 * joined, `Infinity` where it held none, or `-Infinity` for the last page, under which there is none.
 */
interface PageRead {
  readonly at: number;
  readonly end: number;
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
 * What holds of a member of whom `held` is held, beside `row`, what a page answered of them, where
 * one did: the newer of that and of what a read of them answered, with the role that a frame gave
 * them after it, or `null` where neither is there, or where they are gone since.
 */
function latest({ gone, role, read }: Held, row: Answered | null): Answered | null {
  const answered = read !== null && read.at > (row?.at ?? 0) ? read : row;
  if (answered === null || gone > answered.at) {
    return null;
  }
  return role !== null && role.at > answered.at
    ? { ...answered, member: { ...answered.member, role: role.role } }
    : answered;
}

/** Whether a list that was asked for with `asks` holds `member` by their role. */
function fits({ role }: Asks, member: Member): boolean {
  return role === null || role === member.role;
}

/**
 * `rows` with `member` among them: in the place of the row that shows them, where they joined when
 * it says, and otherwise by when they joined, the latest first, as the API orders them.
 */
function withMember(rows: readonly Member[], member: Member): readonly Member[] {
  const at = placeOf(rows, idOf(member.user_id));
  if (rows[at]?.joined_at === member.joined_at) {
    return rows.map((row, each) => (each === at ? member : row));
  }
  const others = rows.filter((_, each) => each !== at);
  const joined = Date.parse(member.joined_at);
  const under = others.findIndex((row) => Date.parse(row.joined_at) <= joined);
  return under === -1 ? [...others, member] : [...others.slice(0, under), member, ...others.slice(under)];
}

/** The members of one workspace: their reads, and what the frames change of the list that shows them. */
export class Live {
  /** The last number given, to a frame that said that a member left or gave one a role as it came, or to a read as it was sent. */
  private last = 0;
  /** What is held, by their ID, of each member whom a page held, who was read, or of whom a frame said that they left or gave them a role. */
  private readonly held = new Map<string, Held>();
  /** The members whose read is under way, by their ID, each with whether a frame asked for another meanwhile. */
  private readonly reading = new Map<string, boolean>();
  /** How many reads of the list's pages are under way. */
  private underWay = 0;
  /** The pages that the rows are of, in their order. */
  private pages: readonly PageRead[] = [];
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

  /**
   * Changes `list` as the frames ask, until the function that this gives is called, as the page
   * goes, which ends the wait of each row that moves too.
   */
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
   * Reads a page of the members, as `useList` asks, whose rows then show what is newer than its
   * answer too (MEMBERS-016).
   */
  readonly readPage = async (asks: Asks, cursor: string | null): Promise<ListPage<Member>> => {
    const { search, role } = asks;
    const at = this.number();
    this.underWay += 1;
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
      const settle = (rows: readonly Member[]): readonly Member[] => {
        if (cursor === null) {
          this.pages = [];
        }
        return this.settled(rows, body, asks, at);
      };
      return { ...body, settle };
    } finally {
      this.underWay -= 1;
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
        this.hold(idOf(frame.data.user_id), { gone: this.number() });
        break;
      case 'member.role_changed':
        this.given(idOf(frame.data.user_id), frame.data.role);
        break;
      case 'workspace.transferred':
        this.given(idOf(frame.data.previous_owner_id), 'admin');
        this.given(idOf(frame.data.owner_id), 'owner');
        break;
    }
  };

  /** The next number, for a frame that says such as it comes, or for a read as it is sent. */
  private number(): number {
    this.last += 1;
    return this.last;
  }

  /** What is held of the member `id`. */
  private heldOf(id: string): Held {
    return this.held.get(id) ?? NOTHING;
  }

  /**
   * The rows once `page`, which was asked for with `asks` by the read numbered `at`, came under
   * `rows`, one row of each member: each member that the page holds, as {@link latest} says, and
   * each one whom a read answered that is newer than the page that would hold them ({@link enters}).
   * A row that is going stays until it has gone, but where the page holds the member again.
   */
  private settled(
    rows: readonly Member[],
    { items, next_cursor }: ListPage<Member>,
    asks: Asks,
    at: number,
  ): readonly Member[] {
    const last = items.at(-1);
    const end = last === undefined ? Infinity : Date.parse(last.joined_at);
    this.pages = [...this.pages, { at, end: next_cursor === null ? -Infinity : end }];
    let all = rows;
    for (const item of items) {
      const id = idOf(item.user_id);
      const held = this.heldOf(id);
      this.held.set(id, { ...held, page: at });
      const member = latest(held, { member: item, at })?.member;
      if (member !== undefined && fits(asks, member)) {
        this.stays(id);
        // A member of whom a newer read says that they joined at another time stands where that has them.
        const asAnswered = placeOf(all, id) === -1 && member.joined_at === item.joined_at;
        all = asAnswered ? [...all, member] : withMember(all, member);
      }
    }
    for (const [id, held] of this.held) {
      const answered = latest(held, null);
      if (answered !== null && this.enters(answered, held, asks)) {
        this.stays(id);
        all = withMember(all, answered.member);
      }
    }
    return all;
  }

  /**
   * Whether a list that was asked for with `asks` holds the member that a read of them answered, as
   * `answered` says, whether a row shows them or not: not while it holds a search, since the API
   * alone says whom that finds (UI-13), not where their role isn't the filter's, and only where the
   * page that would hold them, by when they joined, and the last page that did hold them, as `held`
   * says, were asked for before the read of them. A member who joined before the end of the last
   * page is given by the read of the next.
   */
  private enters({ member, at }: Answered, held: Held, asks: Asks): boolean {
    const joined = Date.parse(member.joined_at);
    const page = this.pages.find(({ end }) => joined >= end);
    return (
      asks.search === '' && fits(asks, member) && page !== undefined && Math.max(page.at, held.page) < at
    );
  }

  /** The row that the list shows of the member `id`, or `undefined` where it shows none. */
  private rowOf(id: string): Member | undefined {
    const shown = this.list?.now().shown;
    return shown?.kind === 'rows' ? shown.rows[placeOf(shown.rows, id)] : undefined;
  }

  /**
   * Has the member `id` read, whose name, address or picture changed, or, where `comes` is true, who
   * joined or was given the role of the filter: where a row shows them, or `comes` is true, or a
   * read of them, or of a page that may hold them, is under way. Where a search holds, has the list
   * read its first page again instead, since the API alone says whether it finds them (MEMBERS-010,
   * MEMBERS-012 to MEMBERS-014).
   */
  private changed(id: string, comes: boolean): void {
    if (this.list === null) {
      return;
    }
    const { shown, asks } = this.list.now();
    if (shown.kind !== 'rows' && this.underWay === 0) {
      return;
    }
    if (asks.search !== '') {
      this.list.follow();
    } else if (comes || this.underWay > 0 || this.reading.has(id) || this.rowOf(id) !== undefined) {
      this.read(id);
    }
  }

  /**
   * Holds that a frame gave the member `id` the role `role`, and has them read where the list is
   * asked for that role and may not hold them yet (MEMBERS-012).
   */
  private given(id: string, role: Role): void {
    if (this.list === null) {
      return;
    }
    const { asks } = this.list.now();
    const comes = asks.role === role && (this.underWay > 0 || this.rowOf(id) === undefined);
    this.hold(id, { role: { role, at: this.number() } });
    if (comes) {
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
    const at = this.number();
    send({
      operation: 'GET /v1/workspaces/{workspace_id}/members/{user_id}',
      path: { workspace_id: this.workspace, user_id: id },
    }).then(
      ({ body }) => this.readEnded(id, { read: { member: body, at } }),
      (failure: SendFailure) =>
        this.readEnded(
          id,
          failure.kind === 'refusal' && failure.code === 'workspaces.member_not_found' ? { gone: at } : {},
        ),
    );
  }

  /**
   * Holds `said`, what a read of the member `id` answered, which is nothing where it failed, but
   * where a frame asked for another read meanwhile, which this sends in its place.
   */
  private readEnded(id: string, said: Partial<Held>): void {
    const again = this.reading.get(id) === true;
    this.reading.delete(id);
    if (this.list === null) {
      return;
    }
    if (again) {
      this.read(id);
      return;
    }
    // A read that says that they are gone says less than a frame that said so after it was sent.
    const gone = Math.max(said.gone ?? 0, this.heldOf(id).gone);
    this.hold(id, { ...said, gone });
  }

  /**
   * Holds `said` of the member `id`, over what is held of the same, and has the list show what then
   * holds of them ({@link latest}): a row that comes moves in, one that is to go moves out and goes
   * once it has, or at once while the system's setting that reduces motion is on, and one that
   * changes changes in its place. A role alone brings no row: {@link given} has the member read.
   */
  private hold(id: string, said: Partial<Held>): void {
    const held = { ...this.heldOf(id), ...said };
    this.held.set(id, held);
    const { list } = this;
    const shown = list?.now().shown;
    if (list === null || shown?.kind !== 'rows') {
      return;
    }
    const { asks } = shown;
    const row = this.rowOf(id);
    if (row === undefined) {
      const answered = said.read === undefined ? null : latest(held, null);
      if (answered !== null && this.enters(answered, held, asks)) {
        this.move(id, 'in', () => undefined);
        list.change(({ rows }) => withMember(rows, answered.member));
      }
      return;
    }
    const member = latest(held, { member: row, at: held.page })?.member;
    if (member !== undefined && fits(asks, member)) {
      this.stays(id);
      list.change(({ rows }) => withMember(rows, member));
      return;
    }
    const goes = (): void => list.change(({ rows }) => rows.filter((each) => idOf(each.user_id) !== id));
    if (reducesMotion()) {
      goes();
    } else if (this.moves.get(id)?.move !== 'out') {
      this.move(id, 'out', goes);
    }
  }

  /** Has the row of the member `id` move as `move` says for {@link MOVING}, and calls `then` once it has. */
  private move(id: string, move: Move, then: () => void): void {
    this.still(id);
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

  /** Ends the move of the row of the member `id` where it goes, since they are to stay: one that comes moves on. */
  private stays(id: string): void {
    if (this.moves.get(id)?.move === 'out') {
      this.still(id);
    }
  }

  /** Draws how each row that moves does. */
  private drawMoves(): void {
    this.draw(new Map([...this.moves].map(([id, { move }]) => [id, move])));
  }
}
