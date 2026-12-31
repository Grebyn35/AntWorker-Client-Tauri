// The reads of the workspace that is open (ARCH-13): the read of the person's workspaces, which
// opens the one that the device keeps, else the first, else none, as the window's frame is drawn
// (WORKSPACES-001), after the open one went (WORKSPACES-015), and while the person is in none
// (WORKSPACES-017), and the reads of the open workspace again by its ID, where a frame says that it
// changed, a refusal of a permission or of the workspace asks, or the page Settings does (WORKSPACES-012 to
// WORKSPACES-014, WORKSPACES-020, WORKSPACES-026), one of each at a time, with what each answer that waits
// for them is told (WORKSPACES-018, WORKSPACES-023, ADR-0054 to ADR-0056). What the person's own changes of
// the open workspace do to it, and their leaving or deleting it, is held here too (WORKSPACES-027,
// WORKSPACES-039).

import type { Frame, Permission, WorkspaceItem } from '../contract';
import { type SendFailure, send, sendAsIs } from '../shell';
import {
  type Ended,
  endedWith,
  give,
  type OpenedOne,
  type OpenState,
  type OpenWorkspace,
  ofWorkspace,
  opens,
  UNREAD,
  type Waiting,
  withAnswer,
} from './held';
import { isKept, keep, sameWorkspace } from './kept';
import { News } from './news';

/** How many workspaces a read of the person's workspaces asks for: the most that the contract's `limit` takes. */
const LIMIT = 100;

/**
 * How the window draws what the area holds: as React draws an update, or at once, before the
 * answers that wait for the read that changed it are given (WORKSPACES-014).
 */
interface Draws {
  readonly draw: (state: OpenState) => void;
  readonly drawNow: (state: OpenState) => void;
}

/** The reads of the workspace that is open, and what the area holds of them, which `draws` draws. */
export class Reads {
  private held: OpenState = { state: 'reading' };
  /** Whether the area is drawn, so that a read that ends once it is gone holds nothing. */
  private drawn = false;
  /** Whether a read of the person's workspaces is under way. */
  private listing = false;
  /**
   * How many workspaces opened, by a read of the person's workspaces, by the switcher or as the person created
   * one, so that a read, of the person's workspaces or of the open one, that ends after another opened holds nothing.
   */
  private openings = 0;
  /** The workspace that went, whose message waits for the read of the person's workspaces that follows (WORKSPACES-016). */
  private went: OpenWorkspace | null = null;
  /** The IDs, in small letters, of the workspaces that `workspaceChanged` took while a read of the person's workspaces was under way. */
  private readonly named = new Set<string>();
  /** Whether a frame said, while that read was under way, that the replay was cut short, or that the person's access changed. */
  private changed = false;
  /** Whether a frame `membership.created` came while that read was under way. */
  private joined = false;
  /** Whether a read of the open workspace again is under way. */
  private reading = false;
  /** Whether a frame or an answer asked for a read again while one was under way. */
  private more = false;
  /** The answers that wait for the next read again that begins, each with the workspace that its ask named. */
  private waiting: Waiting[] = [];
  /** The answers that the read again under way gives how it ended. */
  private answering: Waiting[] = [];
  /** The answers that wait for the read of the person's workspaces after the open one went. */
  private going: Waiting[] = [];
  /** How many answers to a change of the open workspace were held: a read that began before one may answer what held before it. */
  private changes = 0;
  /** What is said of a workspace that went (WORKSPACES-016). */
  private readonly news = new News();

  constructor(private readonly draws: Draws) {}

  /** Reads the person's workspaces, for the workspace that opens, as the area is drawn (WORKSPACES-001). */
  start(): void {
    this.drawn = true;
    this.readWorkspaces(true);
  }

  /**
   * Holds nothing more of a read that ends, as the area stops being drawn, and drops what it held,
   * with each toast that says which workspace went (WORKSPACES-016, ARCH-13).
   */
  stop(): void {
    this.drawn = false;
    this.held = { state: 'reading' };
    this.went = null;
    this.news.goes();
  }

  /** Reads the person's workspaces again after their read failed, as `Try again` asks (STARTUP-032). */
  readonly again = (): void => this.readWorkspaces(true);

  /**
   * Holds `workspace`, which the switcher opened, or which the person created, as the open one
   * (WORKSPACES-005, WORKSPACES-048), which the device keeps (WORKSPACES-011), and reads it again, as where a frame names it, where a frame that
   * may have changed it came since the switcher opened, as `changed` says.
   */
  readonly choose = (workspace: OpenWorkspace, changed: boolean): void => {
    this.openings += 1;
    keep(workspace.id);
    this.hold(opens(workspace), false);
    if (changed) {
      this.workspaceChanged(workspace.id);
    }
  };

  /**
   * Takes a frame that the area asked for: `workspace.updated` and `workspace.transferred`, which
   * have it read the open workspace again where they name it (WORKSPACES-012), `stream.opened`
   * where it says that the replay was cut short, and `stream.closed` of the reason
   * `access_changed`, which have it read the open workspace again, or the person's workspaces where
   * they are in none, and `membership.created`, which has it read the person's workspaces where they
   * are in none (WORKSPACES-017). A frame that comes while a read of the person's workspaces is
   * under way is held until it ends (WORKSPACES-013), and one that comes before the first read is
   * sent, as the area is drawn, is read by nothing: that read answers what it changed.
   */
  readonly frame = (frame: Frame): void => {
    if (!this.drawn) {
      return;
    }
    if (frame.event === 'workspace.updated' || frame.event === 'workspace.transferred') {
      this.workspaceChanged(frame.data.workspace_id);
    } else if (
      (frame.event === 'stream.opened' && frame.data.truncated) ||
      (frame.event === 'stream.closed' && frame.data.reason === 'access_changed')
    ) {
      this.accessChanged();
    } else if (frame.event === 'membership.created') {
      this.joinedOne();
    }
  };

  /**
   * Answers whether `permission` went from the workspace `workspace`, where the bridge asks after a
   * refusal of `request.permission_denied` (SHELL-082): `true` where the read of it again that
   * the ask waits for answered permissions that don't hold `permission` (WORKSPACES-014), or where
   * that read, or the read under way as it asks, found that it went, or where it went and the
   * person's workspaces are read after it as it asks (WORKSPACES-018), where the area is still
   * drawn as that read ends (WORKSPACES-023), and otherwise `false`.
   */
  readonly permissionDenied = (workspace: string, permission: Permission): Promise<boolean> =>
    this.ask(workspace).then(
      (ended) =>
        ended.kind === 'gone' || (ended.kind === 'read' && !ended.workspace.permissions.includes(permission)),
    );

  /**
   * Answers whether the person is no member of the workspace `workspace`, where the bridge
   * asks after a refusal of `request.not_found` (SHELL-085): `true` where the read of it again that
   * the ask waits for, or the read under way as it asks, was refused so, or where it went while the
   * person's workspaces are read after it, where the area is still drawn as that read ends
   * (WORKSPACES-023), and otherwise `false` (WORKSPACES-020).
   */
  readonly notFound = (workspace: string): Promise<boolean> =>
    this.ask(workspace).then((ended) => ended.kind === 'gone');

  /** What the area holds now, as a handler reads it between drawings. */
  readonly now = (): OpenState => this.held;

  /**
   * Reads the open workspace again, where it is the one of the ID `id`, and gives how the first read of it that
   * begins after this is called ended ({@link ask}), after which the area holds what that read answered. Where
   * it opened while the person's workspaces are read, as the switcher or the person's creating it opens one, that
   * read of it begins once they are, as after a frame that names it (WORKSPACES-013, WORKSPACES-026).
   */
  readonly readOne = (id: string): Promise<Ended> => this.ask(id, true);

  /**
   * Holds what `how` makes of what the area holds while the workspace `id` is open, as the answer to a change
   * of that workspace says, and reads it again, so that no read that began before the change shows what held
   * then (WORKSPACES-027). Does nothing where another workspace is open, or none.
   */
  readonly change = (id: string, how: (held: OpenedOne) => OpenedOne): void => {
    const open = this.openOne();
    if (this.held.state === 'read' && open !== null && sameWorkspace(open.id, id)) {
      this.changes += 1;
      this.hold(how({ ...this.held, open }), false);
      this.readAgain();
    }
  };

  /**
   * Sends `request`, by which the person leaves or deletes the workspace `id`, and resolves once what opens in
   * its place shows, where it was the open one (WORKSPACES-039), or rejects with the request's
   * failure. That the workspace went is said as of any other only where the request failed: a frame can say so,
   * and the next workspace open, before the request is answered.
   */
  readonly ends = async (id: string, request: () => Promise<unknown>): Promise<void> => {
    this.news.awaits(id);
    try {
      await request();
    } catch (failure) {
      this.news.ended(id, false);
      throw failure;
    }
    await this.left(id);
    this.news.ended(id, true);
    // `Try again` after a failed read of the person's workspaces says nothing of it either.
    if (this.went !== null && sameWorkspace(this.went.id, id)) {
      this.went = null;
    }
  };

  /** Has the next workspace open, where the workspace `id` is the open one, which the person left or deleted, and resolves once it did. */
  private left(id: string): Promise<void> {
    const open = this.openOne();
    if (open !== null && sameWorkspace(open.id, id)) {
      // What waits for a read of it that is under way learns that it went too, whatever that read answers.
      const { answering } = this;
      this.answering = [];
      this.goes(open, answering);
    }
    if (!this.isGoing(id)) {
      return Promise.resolve();
    }
    return new Promise((told) => this.going.push({ workspace: id, answer: () => told() }));
  }

  /**
   * Reads the person's workspaces after `open`, the open one, went, for which `answering`, the answers of the
   * read of it that found so, or that was under way, and those that wait for the next read of it then wait (WORKSPACES-015).
   */
  private goes(open: OpenWorkspace, answering: readonly Waiting[]): void {
    this.went = open;
    this.going.push(...answering, ...ofWorkspace(this.waiting, open.id));
    this.waiting = [];
    this.more = false;
    this.readWorkspaces(false);
  }

  /** Whether the workspace `id` went, and the person's workspaces are read after it. */
  private isGoing(id: string): boolean {
    return this.listing && this.went !== null && sameWorkspace(this.went.id, id);
  }

  /** The open workspace, where the area is drawn, holds one, and reads none of the person's workspaces. */
  private openOne(): OpenWorkspace | null {
    return this.drawn && !this.listing && this.held.state === 'read' ? this.held.open : null;
  }

  /** Holds `state`, and has the window draw it, at once where `now` is true. */
  private hold(state: OpenState, now: boolean): void {
    this.held = state;
    (now ? this.draws.drawNow : this.draws.draw)(state);
  }

  /**
   * Reads the open workspace again where it is the one of the ID `id`, which a frame may have
   * changed, or holds the ID until the read of the person's workspaces under way ends.
   */
  private workspaceChanged(id: string): void {
    if (this.listing) {
      this.named.add(id.toLowerCase());
      return;
    }
    const open = this.openOne();
    if (open !== null && sameWorkspace(open.id, id)) {
      this.readAgain();
    }
  }

  /**
   * Reads the open workspace again, or the person's workspaces where they are in none, where a
   * frame says that the replay was cut short or that their access changed, or holds the frame until
   * the read of the person's workspaces ends.
   */
  private accessChanged(): void {
    if (this.listing) {
      this.changed = true;
    } else if (this.held.state === 'read') {
      if (this.held.open === null) {
        this.readWorkspaces(false);
      } else {
        this.readAgain();
      }
    }
  }

  /** Reads the person's workspaces where they are in none, as a frame `membership.created` asks, or holds it until their read ends. */
  private joinedOne(): void {
    if (this.listing) {
      this.joined = true;
    } else if (this.held.state === 'read' && this.held.open === null) {
      this.readWorkspaces(false);
    }
  }

  /**
   * How the read that answers an ask of the workspace `workspace` ended. Where the area isn't
   * drawn, there is none, of which the ask learns at once. Where `workspace` went and the person's
   * workspaces are read after it, that read answers. Where `workspace` is the open one, the first
   * read of it again that begins after the ask answers, or the read of the person's workspaces where
   * the read again under way finds that it went (`readEnded`). So it does where `waits` holds and `workspace`
   * opened while the person's workspaces are read, once they are. Otherwise there is none.
   */
  private ask(workspace: string, waits = false): Promise<Ended> {
    if (!this.drawn) {
      return Promise.resolve(UNREAD);
    }
    if (this.isGoing(workspace)) {
      return new Promise((answer) => this.going.push({ workspace, answer }));
    }
    const { held } = this;
    if (waits && this.listing && held.state === 'read' && held.open?.id === workspace) {
      this.workspaceChanged(workspace);
      return new Promise((answer) => this.waiting.push({ workspace, answer }));
    }
    const open = this.openOne();
    if (open === null || !sameWorkspace(open.id, workspace)) {
      return Promise.resolve(UNREAD);
    }
    return new Promise((answer) => {
      this.waiting.push({ workspace, answer });
      this.readAgain();
    });
  }

  /**
   * Reads the person's workspaces, `GET /v1/workspaces` with `limit` 100, with the window waiting
   * where `waits` is true, and otherwise showing what the area holds while the read is under way
   * (WORKSPACES-001, WORKSPACES-015, WORKSPACES-017).
   */
  private readWorkspaces(waits: boolean): void {
    this.listing = true;
    const { openings } = this;
    if (waits) {
      this.hold({ state: 'reading' }, false);
    }
    send({ operation: 'GET /v1/workspaces', query: { limit: LIMIT } }).then(
      (answer) => this.listed(openings, answer.body.items),
      () => this.listed(openings, null),
    );
  }

  /**
   * Holds what the read of the person's workspaces sent where `openings` workspaces had opened
   * answered, `items`, or `null` where it failed, where the area is still drawn and none opened
   * since: the workspace that the device keeps, else the first, else none, and
   * the failure where the window waited for the read or the open workspace went before it
   * (WORKSPACES-015). Says which workspace went, where one went before it and another opens or
   * none does (WORKSPACES-016), gives the answers that waited for it, which learn that no read of
   * theirs ended where the area isn't drawn (WORKSPACES-023), and reads what the frames that came
   * during it ask for.
   */
  private listed(openings: number, items: readonly WorkspaceItem[] | null): void {
    this.listing = false;
    const went = this.went;
    if (this.drawn && openings === this.openings) {
      if (items === null) {
        if (went !== null || this.held.state !== 'read') {
          this.hold({ state: 'failed' }, true);
        }
      } else {
        this.went = null;
        this.openings += 1;
        const open = items.find((item) => isKept(item.id)) ?? items[0] ?? null;
        if (open !== null) {
          keep(open.id);
        }
        const before = this.held.state === 'read' ? this.held.went : null;
        this.hold(opens(open, open === null ? before : null), true);
        if (went !== null) {
          this.tellWhichWent(went, open);
        }
      }
    } else {
      this.went = null;
    }
    const going = this.going;
    this.going = [];
    give(going, this.drawn ? { kind: 'gone' } : UNREAD);
    this.readFramesHeld();
  }

  /**
   * Says that the workspace `went` went, where the workspace `open` opened after it, or none where it is
   * `null`: on No workspace, or by a toast that names the workspace that is open as it shows, where one is,
   * and nothing where that is the one that went (WORKSPACES-016). The two may be other ones by the time that a
   * request of the person's own, for which this waits, has ended (WORKSPACES-040).
   */
  private tellWhichWent(went: OpenWorkspace, open: OpenWorkspace | null): void {
    this.news.tells(went.id, () => {
      const now = this.openOne();
      if (open === null) {
        if (this.held.state === 'read' && this.held.open === null) {
          this.hold(opens(null, went.name), true);
        }
      } else if (now !== null && !sameWorkspace(now.id, went.id)) {
        this.news.toast(went.name, now.name);
      }
    });
  }

  /**
   * Reads what the frames that came while the read of the person's workspaces was under way ask
   * for, by what the area holds now: the open workspace again, where `workspaceChanged` took its ID,
   * or a frame said that the replay was cut short or that the person's access changed, and the
   * person's workspaces where they are in none, and one of the latter two or `membership.created`
   * came (WORKSPACES-013, WORKSPACES-017).
   */
  private readFramesHeld(): void {
    const named = [...this.named];
    const { changed, joined } = this;
    this.named.clear();
    this.changed = false;
    this.joined = false;
    const open = this.openOne();
    if (open !== null) {
      if (changed || named.includes(open.id.toLowerCase())) {
        this.readAgain();
      }
    } else if (this.drawn && this.held.state === 'read' && (changed || joined)) {
      this.readWorkspaces(false);
    }
  }

  /**
   * Reads the workspace that `openOne` gives again, `GET /v1/workspaces/{workspace_id}`, where no
   * read again is under way, and once the read under way has ended where one is (WORKSPACES-013).
   * Its read asks the bridge for no answer to its refusal, since it is the answers' own (ADR-0054).
   * The answers that wait whose ask named another workspace, and every one where `openOne` gives
   * none, learn that no read of theirs began.
   */
  private readAgain(): void {
    if (this.reading) {
      this.more = true;
      return;
    }
    const open = this.openOne();
    const waiting = this.waiting;
    this.waiting = [];
    if (open === null) {
      give(waiting, UNREAD);
      return;
    }
    this.reading = true;
    const { id } = open;
    const { openings, changes } = this;
    this.answering = ofWorkspace(waiting, id);
    sendAsIs({ operation: 'GET /v1/workspaces/{workspace_id}', path: { workspace_id: id } }).then(
      ({ body: workspace, etag }) => this.readEnded(openings, changes, { kind: 'read', workspace, etag }),
      (failure: SendFailure) => this.readEnded(openings, changes, endedWith(failure)),
    );
  }

  /**
   * Holds how the read again of the open workspace that was sent where `openings` workspaces had opened,
   * and `changes` answers to a change of the open one were held, ended, `ended`, where none opened since: what it read in the open one's place, or, where it went, the read of the person's workspaces
   * ({@link goes}). Where the answer to a change was held since, what the read answered may be older, so it
   * holds nothing, and the workspace is read once more, for which the read's answers then wait
   * (WORKSPACES-027). A failure of another kind leaves the area what it holds (WORKSPACES-012). Otherwise gives
   * the read's answers how it ended, or, where the area isn't drawn, that no read of theirs ended
   * (WORKSPACES-023), and reads the open workspace again where a frame or an answer asked for it meanwhile.
   */
  private readEnded(openings: number, changes: number, ended: Ended): void {
    this.reading = false;
    const answering = this.answering;
    this.answering = [];
    const open = openings === this.openings ? this.openOne() : null;
    if (open !== null && ended.kind === 'read' && changes !== this.changes) {
      this.waiting.push(...answering);
      this.more = false;
      this.readAgain();
      return;
    }
    if (open !== null && ended.kind === 'gone') {
      this.goes(open, answering);
      return;
    }
    if (open !== null && ended.kind === 'read' && this.held.state === 'read') {
      this.hold(withAnswer({ ...this.held, open }, ended.workspace, ended.etag), true);
    }
    give(answering, this.drawn ? ended : UNREAD);
    if (this.more) {
      this.more = false;
      this.readAgain();
    }
  }
}
