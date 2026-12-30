// The person's own account, `GET /v1/users/me`, which the area reads as the window's frame is
// drawn, and holds while the window's frame is drawn (ARCH-13): the name, the email address and the
// `avatar_url` of the picture that the window's frame and the page Profile show (PROFILE-001,
// PROFILE-004), and what the page's changes of the account do to it (PROFILE-005).

import { createContext, type ReactNode, use, useCallback, useMemo, useState } from 'react';
import type { Profile } from '../contract';
import { type HeldRead, type ReadState, send, useHeldRead } from '../shell';
import { useFrames } from '../startup';

/** The account as the area holds it. */
export interface Account {
  readonly account: Profile;
  /** The `ETag` of the last answer that gave the account, where it had one, which a change of the photo names. */
  readonly etag: string | undefined;
}

/** Where the read of the account is: under way, ended with a failure, or ended with the account. */
type AccountState =
  | Exclude<ReadState<Account>, { readonly state: 'read' }>
  | ({ readonly state: 'read' } & Account);

/** Reads the account, with its `ETag`. */
const read = (): Promise<Account> =>
  send({ operation: 'GET /v1/users/me' }).then(({ body, etag }) => ({ account: body, etag }));

/**
 * What a control of the page Profile begins, of which one of each kind is under way at a time: a change of
 * the name, the removal of the photo, or the choice of a file for one in the system's file picker.
 */
type Change = 'name' | 'removal' | 'choice';

/** What `HeldAccount` gives what it draws, beside what it holds. */
interface Does extends Pick<HeldRead<Account>, 'again' | 'now' | 'readAgain'> {
  /** The `ETag` of the last account named `name` that the area held, also where the window hasn't drawn it. */
  readonly etagOf: (name: string) => string | undefined;
  /**
   * Holds what `change` makes of the account that the area holds, as an answer to a change of it says,
   * with the answer's `etag`, where it has one, and reads the account again (PROFILE-005).
   */
  readonly hold: (change: (account: Profile) => Profile, etag?: string) => void;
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
  // The `ETag` of the last account of each name that the area held.
  const [versions] = useState(() => new Map<string, string | undefined>());
  const [state, reads] = useHeldRead(read, ({ account, etag }) => versions.set(account.name, etag));
  const [changing, setChanging] = useState<ReadonlySet<Change>>(new Set());
  const [unreadable, setUnreadable] = useState(false);
  useFrames('user.updated', reads.told);
  useFrames('stream.opened', reads.told);
  const change = useCallback((change: Change, begins: () => Promise<void>): void => {
    setChanging((before) => new Set(before).add(change));
    void begins().finally(() =>
      setChanging((before) => new Set([...before].filter((underWay) => underWay !== change))),
    );
  }, []);
  const given = useMemo(
    () => ({
      ...(state.state === 'read' ? { state: state.state, ...state.held } : state),
      again: reads.again,
      now: reads.now,
      etagOf: (name: string) => versions.get(name),
      hold: (change: (account: Profile) => Profile, etag?: string) =>
        reads.hold((held) => ({ account: change(held.account), etag: etag ?? held.etag })),
      readAgain: reads.readAgain,
      changing,
      change,
      unreadable,
      setUnreadable,
    }),
    [state, reads, versions, changing, change, unreadable],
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
