// What the window tests of Create account, Forgot password and Reset password share: the operations that
// they send, each screen shown from Sign in, and how a person fills it in.

import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect } from 'vitest';
import type { Capabilities } from '../../src/contract';
import { expectDisabled, expectWaiting, waitLine } from './controls';
import { expectRightUnder } from './page';
import type { Reply, SessionReply } from './shell';
import { EMAIL, PASSWORD, signInShown } from './sign_in';
import { read, withTerms } from './start';
import { emailField, labeledInput, passwordField } from './typing';

/** The operations that register an account, send a code that resets a password, and reset it. */
export const REGISTER = 'POST /v1/users';
export const ASK_FOR_A_CODE = 'POST /v1/password-resets';
export const RESET = 'POST /v1/password-resets/confirm';

/** The name that a test types, a code that resets a password, of the form of the copy's `ResetCode`, and a new password. */
export const NAME = 'Olivia Owner';
export const RESET_CODE = 'K7M2 9QXD 4T8R HV3N';
export const NEW_PASSWORD = 'staple battery';

/** The answers of 202 to {@link ASK_FOR_A_CODE} and of 204 to {@link RESET}. */
export const ASKED = { kind: 'success', status: 202, body: null } as const;
export const IS_RESET = { kind: 'success', status: 204, body: null } as const;

/** The capabilities that name terms of service of `version`, with the feature `email` on. */
const termsOf = (version: string): Capabilities => ({
  ...withTerms,
  terms_of_service: { version, url: 'https://example.com/terms' },
});

export const nameField = () => labeledInput('Name');
export const createButton = () => screen.getByRole('button', { name: 'Create account' });
export const linkNamed = (name: string) => screen.getByRole('link', { name });
const formShown = (name: string) => screen.findByRole('heading', { name });

/** Shows Create account from Sign in, whose reads of the capabilities answer `reads`. */
export async function createShown(reads?: Reply[], session?: SessionReply) {
  const drawn = await signInShown(session, reads);
  await userEvent.click(linkNamed('Create account'));
  await formShown('Create account');
  return drawn;
}

/** Fills Create account's form in as `person`, with `password`, and presses its button. */
export async function createAs(
  person: Pick<typeof userEvent, 'type' | 'click'> = userEvent,
  password = PASSWORD,
): Promise<void> {
  await person.type(nameField(), NAME);
  await person.type(emailField(), EMAIL);
  await person.type(passwordField(), password);
  await person.click(createButton());
}

/** Shows Forgot password from Sign in, whose reads of the capabilities answer `reads`. */
export async function forgotShown(reads?: Reply[]) {
  const drawn = await signInShown(undefined, reads);
  await userEvent.click(linkNamed('Forgot password?'));
  await formShown('Forgot password');
  return drawn;
}

export const sendCodeButton = () => screen.getByRole('button', { name: 'Send code' });
export const resetCodeField = () => labeledInput('Code from the email');
export const newPasswordField = () => labeledInput('New password');
export const resetButton = () => screen.getByRole('button', { name: 'Reset password' });

/** Shows Reset password of {@link EMAIL}, as {@link forgotShown} shows the screen before it. */
export async function resetShown(reads?: Reply[]) {
  const drawn = await forgotShown(reads);
  drawn.shell.replies(ASK_FOR_A_CODE, ASKED);
  await userEvent.type(emailField(), `${EMAIL}{Enter}`);
  await formShown('Reset password');
  return drawn;
}

/** Fills Reset password's two fields in as `person`, with `password`, and presses its button. */
export async function resetAs(
  person: Pick<typeof userEvent, 'type' | 'click'> = userEvent,
  password = NEW_PASSWORD,
): Promise<void> {
  await person.type(resetCodeField(), RESET_CODE);
  await person.type(newPasswordField(), password);
  await person.click(resetButton());
}

/** Fails unless `field` is marked invalid, with `line` under it as an alert, and has focus. */
export async function expectFieldRefused(field: () => HTMLInputElement, line: string): Promise<void> {
  const alert = await screen.findByText(line, { selector: '[role="alert"]' });
  expect(field().getAttribute('aria-invalid')).toBe('true');
  expect(field().getAttribute('aria-describedby')?.split(' ')).toContain(alert.parentElement?.id);
  await waitFor(() => expect(document.activeElement).toBe(field()));
}

/** Types a letter into each of `fields`, and fails unless the lines of what the API refused all show on after it. */
export async function expectLinesKeptAtTyping(...fields: HTMLInputElement[]): Promise<void> {
  const lines = () => screen.getAllByRole('alert').map((alert) => alert.textContent);
  const before = lines();
  for (const field of fields) {
    await userEvent.type(field, 'x');
    expect(lines()).toEqual(before);
  }
}

/** Fails unless `button` waits with the line of 12 minutes right under it. */
export function expectToWaitTwelveMinutes(button: HTMLElement): void {
  expect(waitLine().textContent).toBe('Too many tries. Try again in 12 minutes.');
  expectRightUnder(waitLine(), button);
  expectWaiting(button, true);
}

/** Fails unless each link that shows is disabled, where `disabled`, and none is otherwise. */
export function expectLinksDisabled(disabled: boolean): void {
  for (const link of screen.getAllByRole('link')) {
    expectDisabled(link, disabled);
  }
}

/** The answer of 200 to a read of the capabilities that names terms of `version`. */
export const readTermsOf = (version: string) => read(termsOf(version));
