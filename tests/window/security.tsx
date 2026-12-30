// What the window tests of the page Security share (TEST-07): the page as the window's composition file
// draws it, beside the toasts and Confirm it's you, on a stand-in for the shell, the answers that give the
// ways into the account and its second factors, the frames that name them, and the page's sections, rows
// and dialogs.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, type ReactNode, useState } from 'react';
import { expect } from 'vitest';
import type { Capabilities, Frame, Identities, SecondFactorsResponse } from '../../src/contract';
import { useSecurityPage } from '../../src/security';
import { Toasts } from '../../src/shell';
import { ConfirmItsYou } from '../../src/sign_in';
import { settled } from './draw';
import { withProviders } from './providers';
import { type Reply, type StandInShell, shellTakingLines } from './shell';
import { refusal } from './sign_in';
import { aSession, Next, read, signedIn, startedOn, USER } from './start';
import { giveSystemTheme, reduceMotion } from './system';

/** The operations of the page. */
export const WAYS = 'GET /v1/users/me/identities';
export const ADD_PASSWORD = 'POST /v1/users/me/identities/password';
export const CONNECT = 'POST /v1/users/me/identities/provider';
export const REMOVE_WAY = 'DELETE /v1/users/me/identities/{identity_id}';
export const CHANGE_PASSWORD = 'POST /v1/users/me/password/change';
export const FACTORS = 'GET /v1/users/me/second-factors';
export const NEW_CODES = 'POST /v1/users/me/second-factors/recovery-codes';
export const REMOVE_APP = 'DELETE /v1/users/me/second-factors/totp';
export const START_SETUP = 'POST /v1/users/me/second-factors/totp/setup';
export const CONFIRM_SETUP = 'POST /v1/users/me/second-factors/totp/setup/confirm';

/** A reply of the stand-in that is a success. */
type Success = Extract<Reply, { kind: 'success' }>;

/** The answer of 204, which holds nothing. */
export const NOTHING: Success = { kind: 'success', status: 204, body: null };

/** The account's password, and its identities at the providers of the boards, and at one that no deployment lists. */
export const PASSWORD_WAY = {
  id: '11111111-1a2b-4c3d-8e4f-5a6b7c8d9e01',
  created_at: '2026-03-12T10:00:00Z',
};
export const GITHUB_WAY = {
  id: '22222222-1a2b-4c3d-8e4f-5a6b7c8d9e02',
  provider: 'github',
  created_at: '2026-04-02T10:00:00Z',
};
export const GOOGLE_WAY = {
  id: '33333333-1a2b-4c3d-8e4f-5a6b7c8d9e03',
  provider: 'google',
  created_at: '2026-05-03T10:00:00Z',
};
export const COMPANY_WAY = {
  id: '66666666-1a2b-4c3d-8e4f-5a6b7c8d9e06',
  provider: 'company',
  created_at: '2026-06-04T10:00:00Z',
};
export const GITLAB_WAY = {
  id: '44444444-1a2b-4c3d-8e4f-5a6b7c8d9e04',
  provider: 'gitlab',
  created_at: '2026-01-09T10:00:00Z',
};

/** The ways into an account with a password, and one that is connected to GitHub too, and one that is connected to it alone. */
export const BY_PASSWORD: Identities = { password: PASSWORD_WAY, providers: [] };
export const BY_BOTH: Identities = { password: PASSWORD_WAY, providers: [GITHUB_WAY] };
export const BY_GITHUB: Identities = { password: null, providers: [GITHUB_WAY] };

/** The answer of 200 that gives `ways`, to the read of them and to a change of them. */
export const waysRead = (ways: Identities): Success => ({ kind: 'success', status: 200, body: ways });

/** An account with no authenticator app, and one that has one, of which a code was taken on 3 December 2026, with 8 codes left. */
export const NO_APP: SecondFactorsResponse = { totp: null, recovery_codes_left: 0 };
export const WITH_APP: SecondFactorsResponse = {
  totp: { created_at: '2026-03-12T10:00:00Z', last_used_at: '2026-12-03T10:00:00Z' },
  recovery_codes_left: 8,
};

/** The answer of 200 that gives `factors`. */
export const factorsRead = (factors: SecondFactorsResponse): Success => ({
  kind: 'success',
  status: 200,
  body: factors,
});

/** The setup of an authenticator app, as the API answers it, and another. */
export const SETUP = {
  secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
  uri: 'otpauth://totp/Workspace:owner%40example.com?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Workspace',
  expires_at: '2026-12-11T10:15:00Z',
};
export const SETUP_READ: Success = { kind: 'success', status: 200, body: SETUP };
const OTHER_SECRET = 'KRSXG5CTMVRXEZLUKRSXG5CTMVRXEZLU';
export const OTHER_SETUP = {
  ...SETUP,
  secret: OTHER_SECRET,
  uri: SETUP.uri.replace(SETUP.secret, OTHER_SECRET),
};
export const OTHER_SETUP_READ: Success = { kind: 'success', status: 200, body: OTHER_SETUP };

/** The recovery codes that the API answers, of which a list shows each as it is. */
export const CODES = Array.from({ length: 10 }, (_, at) => `7K2M-9QXD-4T8R-HV3N-6WPC-1ZB${at}`);
export const CODES_READ: Success = { kind: 'success', status: 200, body: { recovery_codes: CODES } };

/** The user whom the session signs in that a change of the password answers, which no other answer names. */
const CHANGED_USER = '6f7a8b9c-0d1e-4f2a-8b3c-4d5e6f7a8b9c';

/** The answer of 200 to a change of the password: the session, of {@link CHANGED_USER}. */
export const CHANGED: Success = {
  kind: 'success',
  status: 200,
  body: { ...aSession, user_id: CHANGED_USER },
};

/** The same, of the session of {@link aSession} in which the person proved who they are an hour later. */
export const PROVED_LATER: Success = {
  kind: 'success',
  status: 200,
  body: { ...aSession, authenticated_at: '2026-12-11T11:00:00Z' },
};

/** Whether the window holds the session that {@link CHANGED} gives. */
export const holdsTheChanged = (): boolean => screen.queryByText(`Signed in as ${CHANGED_USER}`) !== null;

/** The refusal of the last way into the account, and that of an app that the deployment requires. */
export const LAST_WAY = refusal(422, 'auth.last_identity');
export const REQUIRED = refusal(422, 'auth.second_factor_mandatory');

/** The ID of a frame, which no test reads. */
const FRAME_ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

/** The frame `event` of the way whose ID is `id`. */
export const wayFrame = (event: 'identity.added' | 'identity.removed', id: string): Frame => ({
  event,
  id: FRAME_ID,
  data: { identity_id: id },
  trace_id: null,
});

/** The frame `event` of the person's second factors. */
export const factorsFrame = (
  event: 'second_factor.enabled' | 'second_factor.removed' | 'recovery_codes.issued',
): Frame => ({ event, id: FRAME_ID, data: { user_id: USER }, trace_id: null });

/** The page that `usePage` gives, beside a button that opens another in its place, as the sidebar's entries do. */
export function LeavablePage({ usePage }: { readonly usePage: () => { readonly page: ReactNode } }) {
  const { page } = usePage();
  const [isOpen, setOpen] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setOpen(false)}>
        To another page
      </button>
      {isOpen ? page : null}
    </>
  );
}

/** Opens another page in the place of the one that shows, also while a dialog stands over it. */
export async function leaves(): Promise<void> {
  await act(async () => screen.getByText('To another page').click());
}

/** What the page is shown with: what each read of the ways and of the second factors gives, in turn, and what the deployment offers at each read. */
interface Shown {
  readonly ways?: readonly Reply[];
  readonly factors?: readonly Reply[];
  readonly offered?: readonly Capabilities[];
}

/** Draws the page on a stand-in that gives its reads what `shown` says, and an account with a password and no app where it doesn't. */
export function securityDrawn({
  ways = [waysRead(BY_PASSWORD)],
  factors = [factorsRead(NO_APP)],
  offered = [withProviders],
}: Shown = {}): StandInShell {
  // With less motion, a toast goes once it is closed, and a step of a dialog shows at once.
  giveSystemTheme(window, false);
  reduceMotion();
  const shell = shellTakingLines();
  shell.replies(WAYS, ...ways);
  shell.replies(FACTORS, ...factors);
  startedOn(
    shell,
    offered.map((each) => read(each)),
    [signedIn],
    <>
      <Next />
      <LeavablePage usePage={useSecurityPage} />
      <ConfirmItsYou />
      <Toasts />
    </>,
  );
  return shell;
}

/** Draws the page as {@link securityDrawn} does, and waits until its two sections show. */
export async function securityShown(shown: Shown = {}): Promise<StandInShell> {
  const shell = securityDrawn(shown);
  await screen.findByRole('heading', { name: 'Sign-in methods' });
  return shell;
}

/** The section `name` of the page. */
export function section(name: 'Sign-in methods' | 'Two-step verification'): HTMLElement {
  return screen.getByRole('region', { name });
}

/** The words of each row of the section `name`, its name, its line and what stands at its end. */
export function rowsOf(name: Parameters<typeof section>[0]): string[][] {
  return within(section(name))
    .getAllByRole('listitem')
    .map((row) =>
      [...row.children]
        .filter((part) => part.getAttribute('aria-hidden') !== 'true')
        .flatMap((part) => [...part.children])
        .map(({ textContent }) => textContent ?? ''),
    );
}

/** The button `name` of the page, or of the dialog that is open over it. */
export function button(name: string): HTMLElement {
  return screen.getByRole('button', { name });
}

/** Whether the page shows a button `name`. */
export const hasButton = (name: string): boolean => screen.queryByRole('button', { name }) !== null;

/** Presses the button `name` of the page, or of the dialog that is open over it. */
export async function presses(name: string): Promise<void> {
  await userEvent.click(button(name));
}

/** The dialog `name`, or the confirmation, which is open. */
export function dialog(name: string): HTMLElement {
  return screen.queryByRole('dialog', { name }) ?? screen.getByRole('alertdialog', { name });
}

/** The button or the link `name` of the dialog `of`. */
export function dialogs(of: string, name: string, role: 'button' | 'link' = 'button'): HTMLElement {
  return within(dialog(of)).getByRole(role, { name });
}

/** Waits until the dialog `name`, or the confirmation, has gone. */
export async function isGone(name: string): Promise<void> {
  await waitFor(() => {
    expect(screen.queryByRole('dialog', { name })).toBeNull();
    expect(screen.queryByRole('alertdialog', { name })).toBeNull();
  });
}

/** Waits until the window has sent `shell` `count` requests of `operation` in all. */
export async function requestsSent(
  shell: StandInShell,
  operation: Parameters<StandInShell['requestsOf']>[0],
  count: number,
): Promise<void> {
  await waitFor(() => expect(shell.requestsOf(operation)).toHaveLength(count));
  await settled();
}

/** Waits until Confirm it's you stands over what asked for the proof, and gives the proof up. */
export async function givesTheProofUp(): Promise<void> {
  const proof = await screen.findByRole('dialog', { name: "Confirm it's you" });
  await waitFor(() => expect(proof.contains(document.activeElement)).toBe(true));
  await userEvent.keyboard('{Escape}');
  await isGone("Confirm it's you");
}

/** Fails unless the dialog of the recovery codes stays through Esc and a press outside it, and has no `Cancel`, and then says that they are saved. */
export async function savesTheCodes(): Promise<void> {
  const title = 'Save your recovery codes';
  await waitFor(() => expect(document.activeElement).toBe(dialogs(title, 'Copy all codes')));
  await userEvent.keyboard('{Escape}');
  await userEvent.click(document.querySelector('.modal__backdrop') as Element);
  await settled();
  expect(within(dialog(title)).queryByRole('button', { name: 'Cancel' })).toBeNull();
  expect(screen.queryByRole('alertdialog')).toBeNull();
  await userEvent.click(dialogs(title, 'I have saved them'));
  await isGone(title);
}

/** Presses `act` in the confirmation `title`, and fails unless it then says `said`, above its buttons. */
export async function expectSaidIn(title: string, act: string, said: string): Promise<void> {
  await userEvent.click(dialogs(title, act));
  const line = await within(dialog(title)).findByRole('alert');
  expect(line.textContent?.startsWith(said)).toBe(true);
  await settled();
}
