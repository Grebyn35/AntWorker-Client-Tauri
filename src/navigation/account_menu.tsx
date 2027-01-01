// The account's control at the sidebar's foot, and the account menu that it opens over the page:
// the person's name and address, `Account`, the theme, `Sign out` and the version that runs
// (`Nav-04-Menus.dc.html`, `Desk-04-Update.dc.html`, ADR-0049).

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, Icons, Popover, SegmentedControl, Sidebar, Tooltip } from '../components';
import {
  type SendFailure,
  type Theme,
  toastFailure,
  useOpening,
  usePicture,
  useWait,
  version,
  WaitLine,
  write,
} from '../shell';
import { heldChoices, makeChoice } from './chosen';
import { say } from './words';

/**
 * The person whose account the window's frame shows: their name, their email address, and
 * `avatar_url`, the path of their picture, as an answer gives it, where they have one.
 */
export interface Account {
  readonly name: string;
  readonly email: string;
  readonly avatar_url?: string;
}

/** The themes that the menu offers, in its order, each with its words. */
const THEMES: readonly (readonly [Theme, string])[] = [
  ['system', say.system],
  ['light', say.light],
  ['dark', say.dark],
];

/** The words of `theme`. */
function wordsOf(theme: Theme): string {
  return THEMES.find(([each]) => each === theme)?.[1] ?? say.system;
}

/** The theme whose words are `words`. */
function themeOf(words: string): Theme {
  return THEMES.find(([, each]) => each === words)?.[0] ?? 'system';
}

/** The classes of a row of the menu that is a button: as wide as the menu, its words at its start. */
const ROW = 'h-9 w-full justify-start rounded-control px-2';

/** What the account's control takes. */
interface AccountMenuProps {
  readonly account: Account;
  /** Whether the sidebar is folded to its rail, where the control carries a tooltip of the name. */
  readonly folded: boolean;
  /** Opens the Account sidebar, where the menu offers `Account`: it offers none where this is not given. */
  readonly onAccount?: () => void;
  /** Signs the person out, and settles once the sign-out has ended, with its failure where `Sign out` waits after it, and otherwise with `null`. */
  readonly signOut: () => Promise<SendFailure | null>;
  /** Whether an action stands beside the control, which then shows no three dots, to make room. */
  readonly beside: boolean;
}

/**
 * The account's control, named `<name>, account menu`, which shows the person's picture once the
 * window holds it (SHELL-088), and their initials until then and where they have none, and which
 * opens the account menu, a popover
 * whose focus starts on its first row, `Account` where it is given `onAccount`, or else the theme
 * that the window holds: `Account` closes it and opens the Account sidebar, the theme
 * shows the theme that the person chooses, which the window holds and asks the shell to keep
 * (NAVIGATION-007, SHELL-074), `Sign out` is
 * working until the sign-out that it asks for has ended, and takes no press, with a line under it,
 * until the time that a refusal of the sign-out with a `Retry-After` names, which a toast says too
 * where the menu has closed by then (NAVIGATION-008), and
 * the version that runs is the last
 * row, where the shell answered it, of which the log gets the line `version.unanswered`, at
 * `error`, where it didn't.
 */
export function AccountMenu({ account, folded, onAccount, signOut, beside }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const opening = useOpening(open);
  // Read as the sign-out ends: the person may have closed the menu meanwhile.
  const shows = useRef(open);
  useLayoutEffect(() => {
    shows.current = open;
  }, [open]);
  const [theme, setTheme] = useState<Theme>(() => heldChoices().theme);
  const [signingOut, setSigningOut] = useState(false);
  const [waitsUntil, waitOn] = useWait();
  const [running, setRunning] = useState<string | null>(null);
  useEffect(() => {
    let drawn = true;
    version().then(
      (answered) => {
        if (drawn) {
          setRunning(answered);
        }
      },
      () => write('error', 'version.unanswered', {}),
    );
    return () => {
      drawn = false;
    };
  }, []);
  const name = say.accountMenu(account.name);
  const picture = usePicture(account.avatar_url);
  const choose = (words: string): void => {
    const chosen = themeOf(words);
    setTheme(chosen);
    makeChoice(window, { theme: chosen });
  };
  const out = (): void => {
    setSigningOut(true);
    signOut().then(
      (failure) => {
        setSigningOut(false);
        if (failure !== null) {
          waitOn(failure);
          if (!shows.current) {
            toastFailure(say.couldntSignOut, failure);
          }
        }
      },
      () => setSigningOut(false),
    );
  };
  return (
    <Popover isOpen={open} onOpenChange={setOpen}>
      <Tooltip isDisabled={!folded}>
        <Popover.Trigger className="sidebar__account" aria-label={name} aria-haspopup="dialog">
          <Sidebar.AccountLabel
            name={account.name}
            chevron={!beside}
            {...(picture === undefined ? {} : { src: picture })}
          />
        </Popover.Trigger>
        <Tooltip.Content placement="right">{account.name}</Tooltip.Content>
      </Tooltip>
      <Popover.Content placement="top start" className="w-[256px]">
        <Popover.Dialog key={opening} aria-label={name} className="flex flex-col gap-1 p-1.5">
          <div className="flex flex-col px-2 py-1.5">
            <span className="type-label-strong text-ink">{account.name}</span>
            <span className="type-meta text-ink-2">{account.email}</span>
          </div>
          <div className="mx-2 border-line border-t" />
          {onAccount === undefined ? null : (
            <>
              <Button
                variant="quiet"
                size="sm"
                className={ROW}
                autoFocus={true}
                onPress={() => {
                  setOpen(false);
                  onAccount();
                }}
              >
                <Icons.UserCircle width={15} height={15} />
                {say.account}
              </Button>
              <div className="mx-2 border-line border-t" />
            </>
          )}
          <fieldset aria-label={say.theme} className="m-0 flex min-w-0 flex-col gap-2 border-0 px-2 py-1.5">
            <span className="type-ui flex items-center gap-2 text-ink">
              <Icons.HalfMoon width={15} height={15} />
              <span aria-hidden={true}>{say.theme}</span>
            </span>
            <SegmentedControl
              options={THEMES.map(([, words]) => words)}
              value={wordsOf(theme)}
              onChange={choose}
              autoFocus={onAccount === undefined}
              className="w-full"
            />
          </fieldset>
          <div className="mx-2 border-line border-t" />
          <Button
            variant="quiet"
            size="sm"
            className={ROW}
            isPending={signingOut}
            isWaiting={waitsUntil !== null}
            onPress={out}
          >
            {signingOut ? null : <Icons.LogOut width={15} height={15} />}
            {say.signOut}
          </Button>
          {waitsUntil === null ? null : (
            <div className="px-2">
              <WaitLine until={waitsUntil} words={say.tooManyTries} />
            </div>
          )}
          {running === null ? null : (
            <>
              <div className="mx-2 border-line border-t" />
              <p className="type-meta m-0 px-2 py-1.5 text-ink-2 tabular-nums">{say.version(running)}</p>
            </>
          )}
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
