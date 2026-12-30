// What the window tests of the page Devices share (TEST-07): four sessions of the person's account, the
// reads of a page of them, the frames that name one, the page as the window's composition file draws it on a
// stand-in whose reads of the list the test gives, and its rows, its search field and its buttons.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect } from 'vitest';
import type { Frame, SessionItem } from '../../src/contract';
import { useDevicesPage } from '../../src/security';
import { Toasts } from '../../src/shell';
import { ConfirmItsYou } from '../../src/sign_in';
import { changeTheSearch } from './list';
import { withProviders } from './providers';
import { LeavablePage } from './security';
import { type Reply, type StandInShell, shellTakingLines } from './shell';
import { aSession, read, signedIn, startedOn } from './start';
import { giveSystemTheme } from './system';
import { rowsIn, wordsIn } from './table';

/** The operations of the page. */
export const SESSIONS = 'GET /v1/users/me/sessions';
export const SIGN_OUT_ONE = 'DELETE /v1/users/me/sessions/{session_id}';
export const SIGN_OUT_OTHERS = 'DELETE /v1/users/me/sessions/others';

/** The session of the window, as the copy of the contract documents one of the list. */
export const THIS: SessionItem = {
  id: aSession.id,
  created_at: '2026-12-03T10:00:00Z',
  access_token_expires_at: '2026-12-11T10:00:00Z',
  refresh_token_expires_at: '2026-12-11T10:00:00Z',
  expires_at: '2026-12-11T10:00:00Z',
  authenticated_at: '2026-12-03T10:00:00Z',
  current: true,
  device_id: null,
  device_name: "Olivia's MacBook Pro",
  provider: null,
};

/** The others of the board: one that began through GitHub, and one of a device that gave no name. */
export const IMAC: SessionItem = {
  ...THIS,
  id: '1a2b3c4d-0001-4e5f-8a6b-7c8d9e0f1a2b',
  created_at: '2026-11-28T10:00:00Z',
  current: false,
  device_name: 'Office iMac',
  provider: 'github',
};
export const UNNAMED: SessionItem = {
  ...IMAC,
  id: '1a2b3c4d-0002-4e5f-8a6b-7c8d9e0f1a2b',
  created_at: '2026-11-14T10:00:00Z',
  device_name: null,
  provider: null,
};

/** The session of a device that signs in later than each of these. */
export const PHONE: SessionItem = {
  ...IMAC,
  id: '1a2b3c4d-0003-4e5f-8a6b-7c8d9e0f1a2b',
  created_at: '2026-12-20T10:00:00Z',
  device_name: 'Phone',
  provider: 'gitlab',
};

/** `session` with the letters of its ID in capitals. */
export const inCapitals = (session: SessionItem): SessionItem => ({
  ...session,
  id: session.id.toUpperCase(),
});

/** The answer of 200 to {@link SESSIONS} with `items`, and `nextCursor`, its `next_cursor`. */
export function sessionsPage(nextCursor: string | null, ...items: SessionItem[]) {
  return { kind: 'success', status: 200, body: { items, next_cursor: nextCursor } } as const;
}

/** The answer of 200 to {@link SESSIONS} with `items`, on its last page. */
export const sessionsRead = (...items: SessionItem[]) => sessionsPage(null, ...items);

/** The read of a page of the sessions, with `asked` in its query. */
export function sessionsAsked(asked: { readonly search?: string; readonly cursor?: string } = {}) {
  return { operation: SESSIONS, query: { limit: 50, ...asked } };
}

/** The frame `event` that names `session`. */
export const sessionFrame = (event: 'session.created' | 'session.ended', session: SessionItem): Frame => ({
  event,
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  data: { session_id: session.id },
  trace_id: null,
});

/** Draws the page on a stand-in that gives each read of a page of the list the next of `replies`. */
export function devicesDrawn(replies: readonly Reply[]): StandInShell {
  giveSystemTheme(window, false);
  const shell = shellTakingLines();
  shell.replies(SESSIONS, ...replies);
  startedOn(
    shell,
    [read(withProviders)],
    [signedIn],
    <>
      <LeavablePage usePage={useDevicesPage} />
      <ConfirmItsYou />
      <Toasts />
    </>,
  );
  return shell;
}

/** Draws the page as {@link devicesDrawn} does, and waits until its list was read. */
export async function devicesShown(...replies: Reply[]): Promise<StandInShell> {
  const shell = devicesDrawn(replies);
  await screen.findByRole('searchbox', { name: 'Search devices' });
  return shell;
}

/** The name of the row of {@link THIS}, with what stands beside it. */
export const THIS_ONE = "Olivia's MacBook ProThis device";

/** The titles of the confirmation that signs {@link IMAC} out, and of the one that signs every other device out. */
export const OF_IMAC = 'Sign out Office iMac?';
export const OF_OTHERS = 'Sign out everywhere else?';

/** The names of the devices whose rows show, in their order. */
export const devicesNow = (): string[] =>
  screen.queryByRole('grid', { name: 'Devices' }) === null
    ? []
    : wordsIn('Devices').map(([name]) => name as string);

/** The row of `session`, where one shows. */
export function rowOf({ device_name }: SessionItem): HTMLElement | undefined {
  return rowsIn('Devices').find((row) => within(row).queryByText(device_name ?? 'Unnamed device') !== null);
}

/** The search field. */
export const field = () => screen.getByRole<HTMLInputElement>('searchbox', { name: 'Search devices' });

/** Changes the words of the search field to `words`, and waits until the list was read with them. */
export function searchFor(words: string): Promise<void> {
  return changeTheSearch((person) => person.type(field(), words));
}

/** The button `name` of the page, or of the confirmation that is open over it. */
export const button = (name: string): HTMLElement => screen.getByRole('button', { name });

/** Whether the page offers to sign every other device out. */
export const offersOthers = (): boolean =>
  screen.queryByRole('button', { name: 'Sign out everywhere else' }) !== null;

/** Presses the button `name`, and waits until the confirmation `title` shows. */
export async function asksToSignOut(name: string, title: string): Promise<HTMLElement> {
  await userEvent.click(button(name));
  return waitFor(() => screen.getByRole('alertdialog', { name: title }));
}

/** Closes the confirmation, and fails unless the rows of {@link THIS} and {@link IMAC} show then. */
export async function expectTheRowsToStay(): Promise<void> {
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(devicesNow()).toEqual([THIS_ONE, 'Office iMac']));
}
