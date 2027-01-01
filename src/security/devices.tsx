// The page Devices of the account: where it is signed in, a page at a time, with the search, and the
// buttons that sign one device out, or every other (`Acct-05-Devices.dc.html`,
// `Acct-06-Devices-states.dc.html`, SECURITY-036 to SECURITY-044).

import { type ReactNode, useRef, useState } from 'react';
import { Button, SearchField, Skeleton } from '../components';
import type { SessionItem } from '../contract';
import type { Page } from '../navigation';
import {
  Confirmation,
  FailureNote,
  ListCard,
  ListFoot,
  ListRows,
  ListSearching,
  type LostFocus,
  NoneMatch,
  refusedAs,
  type SendFailure,
  send,
  toastDone,
  useListFocus,
  useLosesFocus,
  useLostFocus,
  useOpened,
} from '../shell';
import { useUntilSessionEnds } from '../startup';
import { DeviceBars, DeviceRows, nameOf } from './device_table';
import { type Devices, idOf, useDevices } from './live';
import { say } from './words';

/** The sign-out of one device of `devices`, after a confirmation, once which has closed with the device gone `giveFocus` gives focus on. */
function useSignOutOne({ goes }: Devices, giveFocus: () => void) {
  const untilSessionEnds = useUntilSessionEnds();
  const [asked, setAsked] = useState<SessionItem | null>(null);
  const { isOpen, open, close, forgetOpener } = useOpened(giveFocus);
  const signOut = async (session: SessionItem): Promise<() => void> => {
    try {
      await send({
        operation: 'DELETE /v1/users/me/sessions/{session_id}',
        path: { session_id: session.id },
      });
    } catch (failure) {
      // Where the session ended meanwhile, what the person asked for holds.
      if (!refusedAs(failure as SendFailure, 'auth.session_not_found')) {
        throw failure;
      }
    }
    return () => {
      goes(idOf(session.id));
      // The toast names the device, so it goes with the person's own session (ARCH-13).
      untilSessionEnds(toastDone(say.signedOut(nameOf(session))));
    };
  };
  const dialog =
    asked === null ? null : (
      <Confirmation
        isOpen={isOpen}
        onClose={(done) => {
          if (done) {
            // The row's button goes with the row, so it takes no focus back.
            forgetOpener();
          }
          close();
        }}
        icon="LogOut"
        losesForGood={false}
        title={say.signOutThis(nameOf(asked))}
        line={say.signsInAgain}
        confirm={say.signOut}
        act={() => signOut(asked)}
        failedTitle={say.couldntSignOut(nameOf(asked))}
        // A toast stays past the person's own session, so it names no device (ARCH-13).
        goneTitle={say.couldntSignOutTheDevice}
      />
    );
  const ask = (session: SessionItem, button: Element): void => {
    setAsked(session);
    open(button);
  };
  return { ask, dialog };
}

/** The sign-out of every device of `devices` but this one, after a confirmation. */
function useSignOutOthers({ signsOthersOut }: Devices, giveFocus: () => void) {
  const { isOpen, open, close } = useOpened(giveFocus);
  const signOut = async (): Promise<() => void> => {
    const othersGo = signsOthersOut();
    await send({ operation: 'DELETE /v1/users/me/sessions/others' });
    return () => {
      othersGo();
      toastDone(say.signedOutOthers);
    };
  };
  const dialog = (
    <Confirmation
      isOpen={isOpen}
      onClose={close}
      icon="LogOut"
      losesForGood={false}
      title={say.signOutOthersToo}
      line={say.othersSignInAgain}
      confirm={say.signOutOthers}
      act={signOut}
      failedTitle={say.couldntSignOutOthers}
    />
  );
  return { ask: open, dialog };
}

/** The page's title, beside `children`. */
function Title({ children }: { readonly children?: ReactNode }) {
  return (
    <header className="flex min-h-9 items-center justify-between gap-4">
      <h1 className="type-title m-0">{say.devices}</h1>
      {children}
    </header>
  );
}

/** What the button that signs every other device out takes. */
interface SignOutOthersProps {
  readonly focus: LostFocus;
  readonly onPress: (button: Element) => void;
}

/** The button that signs every other device out, which tells `focus` where it goes while it holds focus. */
function SignOutOthers({ focus, onPress }: SignOutOthersProps) {
  const own = useLosesFocus(focus);
  return (
    <Button ref={own} variant="secondary" onPress={({ target }) => onPress(target)}>
      {say.signOutOthers}
    </Button>
  );
}

/** What stands in the list's place once its first page was read, or couldn't be. */
interface PlaceProps {
  readonly devices: Devices;
  readonly focus: ReturnType<typeof useListFocus>;
  readonly rowFocus: LostFocus;
  readonly clearSearch: () => void;
  readonly onSignOut: (session: SessionItem, button: Element) => void;
}

/** The note of a read that failed, that the search finds no device, or the table over its foot (SECURITY-036 to SECURITY-038). */
function Place({ devices, focus, rowFocus, clearSearch, onSignOut }: PlaceProps) {
  const { list, rows, moving } = devices;
  const { shown } = list;
  if (shown.kind === 'failed') {
    return (
      <ListCard>
        <FailureNote
          title={say.couldntLoadDevices}
          failure={shown.failure}
          onTryAgain={list.again}
          focus={focus.note}
        />
      </ListCard>
    );
  }
  if (shown.kind === 'rows' && shown.asks.search !== '' && rows.length === 0 && shown.next_cursor === null) {
    return (
      <ListCard>
        <NoneMatch title={say.noneMatch(shown.asks.search)} onClear={clearSearch} focus={focus} />
      </ListCard>
    );
  }
  const read = shown.kind === 'rows' ? shown : null;
  return (
    <ListRows focus={rowFocus}>
      <DeviceRows
        sessions={rows}
        moving={moving}
        added={read?.added ?? null}
        addedRow={focus.addedRow}
        focus={rowFocus}
        onSignOut={onSignOut}
        foot={(read?.next_cursor ?? null) === null ? null : <ListFoot list={list} focus={focus.foot} />}
      />
    </ListRows>
  );
}

/**
 * The page Devices: its title, with the button that signs every other device out while the page knows of
 * one, over the search field and the list, or still bars in their place while the list is first read.
 */
function DevicesPage() {
  const devices = useDevices();
  const { list, isElsewhere } = devices;
  const [searched, setSearched] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const focus = useListFocus(field);
  const giveFocus = (): void => field.current?.focus();
  const rowFocus = useLostFocus(giveFocus);
  const one = useSignOutOne(devices, giveFocus);
  const others = useSignOutOthers(devices, giveFocus);
  const searchFor = (next: string): void => {
    setSearched(next);
    list.search(next);
  };
  if (list.shown.kind === 'bars') {
    return (
      <>
        <Title />
        <Skeleton animationType="none" className="h-9 w-[280px] rounded-control" />
        <ListRows focus={rowFocus}>
          <DeviceBars />
        </ListRows>
      </>
    );
  }
  return (
    <>
      <Title>
        {/* Fades in with the page's content, and not where another device signs in later (SECURITY-044). */}
        <span className="motion-fade-in flex">
          {isElsewhere ? <SignOutOthers focus={rowFocus} onPress={others.ask} /> : null}
        </span>
      </Title>
      <div className="motion-fade-in flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-3">
          <SearchField
            aria-label={say.searchDevices}
            value={searched}
            onChange={searchFor}
            className="w-[280px]"
          >
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input ref={field} placeholder={say.searchDevices} />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
          <ListSearching searching={list.searching} />
        </div>
        <Place
          devices={devices}
          focus={focus}
          rowFocus={rowFocus}
          clearSearch={() => {
            searchFor('');
            // The button that clears goes with what it stood in, so focus goes to the list's first control.
            giveFocus();
          }}
          onSignOut={one.ask}
        />
      </div>
      {one.dialog}
      {others.dialog}
    </>
  );
}

/** The page Devices, for the window's frame's section `Account`, which has it whatever the deployment offers (SECURITY-001). */
export function useDevicesPage(): Page {
  return { key: 'devices', icon: 'Laptop', words: say.devices, page: <DevicesPage /> };
}
