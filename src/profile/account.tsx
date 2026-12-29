// The person's own account, `GET /v1/users/me`, which the area reads as the window's frame is
// drawn, and holds while the window's frame is drawn (ARCH-13): the name, the email address and the
// `avatar_url` of the picture that the window's frame and the page Profile show (PROFILE-001,
// PROFILE-004), and what the page's changes of the account do to it (PROFILE-005).

import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useState } from 'react';
import type { Frame, Profile } from '../contract';
import { send } from '../shell';
import { useFrames } from '../startup';

/** The account as the area holds it. */
export interface Account {
  readonly account: Profile;
  /** The `ETag` of the last answer that gave the account, where it had one, which a change of the account names. */
  readonly etag: string | undefined;
}

/** Where the read of the account is: under way, ended with a failure, or ended with the account. */
type AccountState =
  | { readonly state: 'reading' }
  | { readonly state: 'failed' }
  | ({ readonly state: 'read' } & Account);

/** Is called once a read of the account has ended, however it did, or once none begins any more, since `HeldAccount` has gone. */
type Told = () => void;

/**
 * The account, as the area holds it, which `draw` draws at each change, and its reads, of which one is
 * under way at a time (PROFILE-003).
 */
class HeldReads {
  private held: AccountState = { state: 'reading' };
  /** The `ETag` of the last account of each name that the area held. */
  private readonly versions = new Map<string, string | undefined>();
  /** Whether `HeldAccount` is drawn: a read that ends once it is gone holds nothing, and none begins. */
  private drawn = false;
  /** Whether a read is under way, and whether it is to be followed by another. */
  private reading = false;
  private more = false;
  /** How many answers to a change of the account were held: a read that began before one may answer what held before it. */
  private changes = 0;
  /** What waits for the end of the next read that begins. */
  private waiting: Told[] = [];

  constructor(private readonly draw: (held: AccountState) => void) {}

  /** Reads the account from now on, as `HeldAccount` is drawn. */
  readonly comes = (): void => {
    this.drawn = true;
    this.again();
  };

  /** Reads and holds nothing any more, as `HeldAccount` goes, and tells what waits for the next read, which doesn't begin. */
  readonly goes = (): void => {
    this.drawn = false;
    for (const tell of this.waiting) {
      tell();
    }
  };

  /** The account that the area holds now, as a handler reads it between drawings, or `null` where it holds none. */
  readonly now = (): Account | null => (this.held.state === 'read' ? this.held : null);

  /** The `ETag` of the last account named `name` that the area held, also where the window hasn't drawn it. */
  readonly etagOf = (name: string): string | undefined => this.versions.get(name);

  /** Sends the first read, and again where it failed, which shows that it is under way, and its failure. */
  readonly again = (): void => {
    this.show({ state: 'reading' });
    this.read(true);
  };

  /** Reads the account again where `frame` says that it may have changed, while the area holds it (PROFILE-002). */
  readonly told = (frame: Frame): void => {
    if (frame.event !== 'stream.opened' || frame.data.truncated) {
      this.follow();
    }
  };

  /**
   * Reads the account again, and resolves once a read that began after this was called has ended, after
   * which the area holds what it answered, or what it held before, where it failed. Once `HeldAccount` has
   * gone, a read that ends has the area hold nothing, and none begins: this resolves all the same.
   */
  readonly readAgain = (): Promise<void> =>
    new Promise((told) => {
      if (this.drawn) {
        this.waiting.push(told);
        this.follow();
      } else {
        told();
      }
    });

  /**
   * Holds what `change` makes of the account that the area holds, as an answer to a change of it says,
   * with the answer's `etag`, where it has one, and reads the account again (PROFILE-005).
   */
  readonly hold = (change: (account: Profile) => Profile, etag?: string): void => {
    if (this.held.state === 'read') {
      this.changes += 1;
      this.show({ state: 'read', account: change(this.held.account), etag: etag ?? this.held.etag });
      this.follow();
    }
  };

  /** Reads the account again, once the read that is under way has ended, where one is, while `HeldAccount` is drawn. */
  private follow(): void {
    if (this.reading) {
      this.more = true;
    } else if (this.drawn && this.held.state === 'read') {
      this.read(false);
    }
  }

  /** Reads the account, and shows a failure where the read is the `first`: a read again that fails leaves the area what it holds. */
  private read(first: boolean): void {
    this.reading = true;
    this.more = false;
    const { changes, waiting } = this;
    this.waiting = [];
    send({ operation: 'GET /v1/users/me' }).then(
      ({ body, etag }) => {
        if (changes === this.changes) {
          this.show({ state: 'read', account: body, etag });
        }
        this.ended(changes, waiting);
      },
      () => {
        if (first) {
          this.show({ state: 'failed' });
        }
        this.ended(changes, waiting);
      },
    );
  }

  /**
   * Tells `waiting` that the read which began after `changes` answers to a change has ended, and reads the
   * account again, where that was asked for meanwhile. Where an answer to a change overtook the read, what
   * waits for the account waits for the read that then follows.
   */
  private ended(changes: number, waiting: readonly Told[]): void {
    this.reading = false;
    const overtaken = changes !== this.changes && this.drawn;
    if (overtaken) {
      this.waiting.push(...waiting);
    }
    if (this.more) {
      this.follow();
    }
    for (const tell of overtaken ? [] : waiting) {
      tell();
    }
  }

  private show(held: AccountState): void {
    if (this.drawn) {
      this.held = held;
      if (held.state === 'read') {
        this.versions.set(held.account.name, held.etag);
      }
      this.draw(held);
    }
  }
}

/**
 * What a control of the page Profile begins, of which one of each kind is under way at a time: a change of
 * the name, the removal of the photo, or the choice of a file for one in the system's file picker.
 */
type Change = 'name' | 'removal' | 'choice';

/** What `HeldAccount` gives what it draws, beside what it holds. */
interface Does {
  readonly again: HeldReads['again'];
  readonly now: HeldReads['now'];
  readonly etagOf: HeldReads['etagOf'];
  readonly hold: HeldReads['hold'];
  readonly readAgain: HeldReads['readAgain'];
  /** The changes that are under way, also where the page that began one has gone since. */
  readonly changing: ReadonlySet<Change>;
  /** Whether the shell couldn't read the last file for a photo as it was chosen, until the next press of `Upload photo`, also where the page has gone since. */
  readonly unreadable: boolean;
  readonly setUnreadable: (unreadable: boolean) => void;
  /** Has `change` be under way until what `begins` gives has ended. */
  readonly change: (change: Change, begins: () => Promise<void>) => void;
}

/** The account that `HeldAccount` holds, with what reads and changes it. */
const Held = createContext<(AccountState & Does) | null>(null);

/**
 * Reads the account, `GET /v1/users/me`, as it is drawn, and holds what the read answers, or that
 * it failed, for what it draws, `children` (PROFILE-001). Where a frame `user.updated` comes, or a frame
 * `stream.opened` whose `truncated` is `true`, while it holds the account, and where the page asks for it,
 * as after a refusal of a change that names an older version (PROFILE-012, PROFILE-016), it reads the
 * account again, and holds what that read answers, or keeps what it holds where that read fails
 * (PROFILE-002), one read at a time (PROFILE-003). What the answer to a change of the account says it holds
 * at once, and then reads the account again (PROFILE-005).
 */
export function HeldAccount({ children }: { readonly children: ReactNode }) {
  const [held, draw] = useState<AccountState>({ state: 'reading' });
  const [reads] = useState(() => new HeldReads(draw));
  const [changing, setChanging] = useState<ReadonlySet<Change>>(new Set());
  const [unreadable, setUnreadable] = useState(false);
  useFrames('user.updated', reads.told);
  useFrames('stream.opened', reads.told);
  useEffect(() => {
    reads.comes();
    return reads.goes;
  }, [reads]);
  const change = useCallback((change: Change, begins: () => Promise<void>): void => {
    setChanging((before) => new Set(before).add(change));
    void begins().finally(() =>
      setChanging((before) => new Set([...before].filter((underWay) => underWay !== change))),
    );
  }, []);
  const given = useMemo(
    () => ({
      ...held,
      again: reads.again,
      now: reads.now,
      etagOf: reads.etagOf,
      hold: reads.hold,
      readAgain: reads.readAgain,
      changing,
      change,
      unreadable,
      setUnreadable,
    }),
    [held, reads, changing, change, unreadable],
  );
  return <Held value={given}>{children}</Held>;
}

/** The read of the account that `HeldAccount` holds, in what it draws. Throws in what it doesn't draw. */
export function useAccountRead(): AccountState & Does {
  const read = use(Held);
  if (read === null) {
    throw new Error('the account is read by what HeldAccount draws');
  }
  return read;
}

/** The account that `HeldAccount` holds, for the page Profile, which shows once it does. Throws where it holds none. */
export function useAccount(): Account & Does {
  const read = useAccountRead();
  if (read.state !== 'read') {
    throw new Error('the page Profile shows once the account is read');
  }
  return read;
}
