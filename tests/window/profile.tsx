// What the window tests of the page Profile share (TEST-07): the page as the window's composition file
// draws it, beside the toasts and Confirm it's you, on a stand-in for the shell, its sections and their
// controls, the answers that give the account with its version, and the dialog that changes the address,
// at its first step and at its second, with the link of Verify your email that opens it too.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, useState } from 'react';
import { expect } from 'vitest';
import type { Capabilities, Profile } from '../../src/contract';
import { HeldAccount, useAccountRead, useProfilePage } from '../../src/profile';
import { type ChosenFile, HeldPictures, HeldTransfers, Toasts } from '../../src/shell';
import { ConfirmItsYou } from '../../src/sign_in';
import { settled } from './draw';
import { toastOf } from './page';
import { AVATAR_PATH, picturesOfPaths } from './pictures';
import { type Reply, type StandInShell, shellTakingLines } from './shell';
import { labeledInput, NOTHING_CHANGED, refusal } from './sign_in';
import { aSession, read, signedIn, startedOn } from './start';
import { giveSystemTheme, reduceMotion } from './system';
import { accountReadWith, userUpdated } from './window_frame_reads';

/** The operations of the area. */
export const ACCOUNT = 'GET /v1/users/me';
export const RENAME = 'PATCH /v1/users/me';
export const SET_AVATAR = 'PUT /v1/users/me/avatar';
export const REMOVE_AVATAR = 'DELETE /v1/users/me/avatar';
export const SEND_CODE = 'POST /v1/users/me/email/change';
export const CONFIRM_CHANGE = 'POST /v1/users/me/email/change/confirm';

/** The refusal of a change of the account that another change came before. */
export const OUTDATED = refusal(412, 'request.precondition_failed');

/** A reply of the stand-in that is a success. */
type Success = Extract<Reply, { kind: 'success' }>;

/** The answer of 200 that gives the account with `changed`, of the version `version`. */
export function versionOf(version: number, changed: Partial<Profile> = {}): Success {
  return { ...accountReadWith(changed), etag: `"${version}"` };
}

/** What a deployment offers that has email and files. */
export const WITH_BOTH: Capabilities = {
  features: { email: true, files: true },
  sign_in_providers: [],
  terms_of_service: null,
};

/** What the same deployment offers once it sends no email. */
export const NO_EMAIL: Capabilities = { ...WITH_BOTH, features: { email: false, files: true } };

/** Has the window on `shell` read the capabilities again, as where the shell says that a feature is off. */
export async function capabilitiesReadAgain(shell: StandInShell): Promise<void> {
  const read = () => shell.requestsOf('GET /v1/capabilities').length;
  const before = read();
  await act(() => shell.send('feature_disabled', null));
  await waitFor(() => expect(read()).toBe(before + 1));
  await settled();
}

/** Has the window on `shell` read that the deployment sends no email, the next of what it was drawn with. */
export async function emailTurnedOff(shell: StandInShell): Promise<void> {
  await capabilitiesReadAgain(shell);
  expect(screen.queryByRole('button', { name: 'Change' })).toBeNull();
}

/**
 * The page, once the account that it shows is read, as the window's frame shows it, beside a button that
 * opens another page, as the sidebar's entries do, and then this one again.
 */
function PageOnceRead() {
  const { page } = useProfilePage();
  const [isOpen, setOpen] = useState(true);
  if (useAccountRead().state !== 'read') {
    return null;
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(!isOpen)}>
        {isOpen ? 'To another page' : 'Back to Profile'}
      </button>
      {isOpen ? page : null}
    </>
  );
}

/** The window's frame, as far as the page needs it, beside a button that has it go, as where the account comes to owe a step. */
function Frame() {
  const [isDrawn, setDrawn] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setDrawn(false)}>
        Owe a step
      </button>
      {isDrawn ? (
        <HeldPictures>
          <HeldTransfers>
            <HeldAccount>
              <PageOnceRead />
            </HeldAccount>
          </HeldTransfers>
        </HeldPictures>
      ) : null}
    </>
  );
}

/** Has the window's frame go, with the account that it holds, as where the account comes to owe a step. */
export async function frameGoes(): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: 'Owe a step' }));
  expect(screen.queryByRole('heading', { name: 'Profile' })).toBeNull();
}

/** Has `person` open another page, and, where `back` holds, the page Profile again. */
export async function leaves(back = false, person = userEvent.setup()): Promise<void> {
  await person.click(screen.getByRole('button', { name: 'To another page' }));
  expect(screen.queryByRole('heading', { name: 'Profile' })).toBeNull();
  if (back) {
    await person.click(screen.getByRole('button', { name: 'Back to Profile' }));
  }
}

/**
 * Draws the page of a deployment that offers `offered`, each read of its capabilities the next, and waits
 * until it shows, on a stand-in whose reads of the account give `accounts`, in turn, one of the version 1
 * where none is given, and whose pictures come.
 */
export async function profileShown(
  accounts: Reply[] = [versionOf(1)],
  ...offered: Capabilities[]
): Promise<StandInShell> {
  // With less motion, a toast goes once it is closed, and a step of the dialog shows at once.
  giveSystemTheme(window, false);
  reduceMotion();
  const shell = shellTakingLines();
  shell.replies(ACCOUNT, ...accounts);
  picturesOfPaths(shell);
  startedOn(
    shell,
    (offered.length === 0 ? [WITH_BOTH] : offered).map((each) => read(each)),
    [signedIn],
    <>
      <Frame />
      <ConfirmItsYou />
      <Toasts />
    </>,
  );
  await screen.findByRole('heading', { name: 'Profile' });
  return shell;
}

/** The link of Verify your email that opens the dialog that changes the address. */
export function changeEmailLink(): HTMLElement {
  return screen.getByRole('link', { name: 'Change email address' });
}

/** The section `name` of the page. */
export function section(name: 'Photo' | 'Name' | 'Email'): HTMLElement {
  return screen.getByRole('region', { name });
}

/** The button `name` of the page, or of the dialog that is open over it. */
export function button(name: string): HTMLElement {
  return screen.getByRole('button', { name });
}

/** The field of the person's name. */
export function nameField(): HTMLInputElement {
  return labeledInput('Your name');
}

/** Types `name` in the field of the person's name, in the place of what it holds. */
export async function typesName(name: string): Promise<void> {
  await userEvent.clear(nameField());
  await userEvent.type(nameField(), name);
}

/** The renames that the window sent `shell`. */
export const renames = (shell: StandInShell) => shell.requestsOf(RENAME);

/** Shows the page, types the name `Olivia Smith`, and has the account be read again meanwhile, which gives `second`. */
export async function typedWhile(second: Reply): Promise<StandInShell> {
  const shell = await profileShown([versionOf(1), second]);
  await typesName('Olivia Smith');
  await act(() => shell.frame(userUpdated));
  await waitFor(() => expect(shell.requestsOf(ACCOUNT)).toHaveLength(2));
  await settled();
  return shell;
}

/** What the toast of a failure of each kind says, whose title names what was tried where it is `null` here (SHELL-059, SHELL-060). */
const TOASTS = {
  refusal: { title: null, line: NOTHING_CHANGED },
  undocumented: { title: null, line: 'Nothing was changed. Try again.' },
  no_answer: {
    title: 'No connection',
    line: 'Nothing was changed. Check your connection, then try again.',
  },
} as const;

/**
 * Waits until the toast of `failure` shows, of a request of a control whose failure has the title `title`,
 * and closes it, or fails where one shows after a failure that an area answered.
 */
export async function expectToastOf(failure: Reply, title: string): Promise<void> {
  if (failure.kind === 'answered') {
    await settled();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    return;
  }
  const said = TOASTS[failure.kind as keyof typeof TOASTS];
  const toast = await waitFor(() => toastOf(said.title ?? title));
  expect(within(toast).getByText(said.line)).toBeDefined();
  await userEvent.click(within(toast).getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
}

/** The account of the version 1 with a photo, as a read of it gives it. */
export const WITH_PHOTO: Success = versionOf(1, { avatar_url: AVATAR_PATH });

/** The path of the photo that the person uploads, and the file that they choose for it. */
export const NEW_AVATAR_PATH = '/v1/public/avatars/2a3b4c5d-6e7f-4a8b-9c0d-1e2f3a4b5c6d';
export const FACE: ChosenFile = { file: 6, name: 'face.png', size: 90_000 };

/** The address that the person types, and the one that the API answers of it. */
export const TYPED = 'Olivia@NewMail.example';
export const NEW_EMAIL = 'olivia@newmail.example';

/** A code as a person types one, in letters of either case, with a space after it, as the copy's `ChangeCode` takes it. */
export const TYPED_CODE = 'k7qm 2XHD 9T4R nv3w ';

/** The answer of 202 to the request that sends a code to {@link NEW_EMAIL}. */
export const CODE_SENT: Success = { kind: 'success', status: 202, body: { email: NEW_EMAIL } };

/** The answer of 200 that changes the address: the session. */
export const EMAIL_CHANGED: Success = { kind: 'success', status: 200, body: aSession };

/** The dialog that changes the address, which is open. */
export function dialog(): HTMLElement {
  return screen.getByRole('dialog', { name: 'Change email address' });
}

/** The field of the new address, and the field of the code, in the dialog. */
export const newEmailField = (): HTMLInputElement => labeledInput('New email address', dialog());
export const codeField = (): HTMLInputElement => labeledInput('Code from the email', dialog());

/** The control `name` of the dialog, a button or a link. */
export function dialogs(role: 'button' | 'link', name: string): HTMLElement {
  return within(dialog()).getByRole(role, { name });
}

/** Opens the dialog by `Change`, and types {@link TYPED} in its field, on the page that shows. */
export async function addressTyped(): Promise<void> {
  await userEvent.click(button('Change'));
  await waitFor(() => expect(document.activeElement).toBe(newEmailField()));
  await userEvent.keyboard(TYPED);
}

/**
 * Brings the dialog of the page that shows to its second step, on `shell`, which answers the request of
 * the first with {@link CODE_SENT}, and gives each request after it `then`, in turn, and types
 * {@link TYPED_CODE} in its field.
 */
export async function codeTyped(shell: StandInShell, ...then: Reply[]): Promise<void> {
  shell.replies(SEND_CODE, CODE_SENT, ...then);
  await addressTyped();
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(document.activeElement).toBe(codeField()));
  await userEvent.keyboard(TYPED_CODE);
}
