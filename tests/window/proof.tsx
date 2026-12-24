// What the window tests of Confirm it's you share: the request of an area's control that the API
// refuses for a fresh proof, with that refusal and the request's answer, which this file gives from
// `answers.ts`, where the shell's tests of the bridge's ask for a proof take them, the answers of the
// proof that they give, a control that holds focus as the dialog opens, the dialog's fields, buttons
// and lines, the dialog shown on a signed-in window, with or without the field of a code, its fade as
// it closes, and the wait of a frame of the page, in which focus comes back as a dialog goes.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, onTestFinished, vi } from 'vitest';
import { send } from '../../src/shell';
import { ENDED, OTHERS, PROOF } from './answers';
import { deferred } from './page';
import type { Reply } from './shell';
import { labeledInput, PASSWORD, refusal, signedInShown } from './sign_in';
import { aSession } from './start';

export { ENDED, OTHERS, PROOF } from './answers';

/** The operation of the proof. */
export const PROVE = 'POST /v1/users/me/sessions/current/reauthenticate';

/** The user whom the session that the proof answers signs in, which no other answer names. */
export const PROVED_USER = '5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b';

/**
 * The answer of 200 to the proof that gives the session of {@link aSession} for {@link PROVED_USER},
 * as the shell gives the window a `SessionResponse`, which holds no token (SHELL-027): the session
 * that the window holds then.
 */
export const PROVED = { kind: 'success', status: 200, body: { ...aSession, user_id: PROVED_USER } } as const;

/** The refusal that asks for the code of the account's authenticator app beside the password. */
export const SECOND_FACTOR = refusal(403, 'auth.second_factor_required');

/** The dialog's lines. */
export const LINE = 'Enter your password to continue.';
export const APP_LINE = 'Enter your password and the 6-digit code from your authenticator app.';
export const RECOVERY_LINE = 'Enter your password and one of your recovery codes.';

/**
 * The lines of a field that the API refused, of which the two-step code shows those of a wrong code
 * and of a wrong recovery code too, and Set up authenticator that of a wrong code.
 */
export const WRONG_PASSWORD = 'That password is not right.';
export const WRONG_CODE = 'That code is not right. Enter the one your app shows now.';
export const WRONG_RECOVERY =
  'That code is not right, or it was used before. Enter another of your recovery codes.';

/** How a request that an area sent ended, once it has. */
export interface Outcome {
  ended: boolean;
  answer?: unknown;
  failure?: unknown;
}

/**
 * Sends the request of {@link OTHERS}, as an area's control does, through `sending`, the bridge's
 * `send`, and gives how it ends. A test that started the window's composition file anew, which
 * reads its own copy of the window's code, gives the `send` of that copy.
 */
export function sendOthers(sending: typeof send = send): Outcome {
  const outcome: Outcome = { ended: false };
  sending({ operation: OTHERS }).then(
    (answer) => Object.assign(outcome, { ended: true, answer }),
    (failure: unknown) => Object.assign(outcome, { ended: true, failure }),
  );
  return outcome;
}

/**
 * Draws a button outside the window's root, as an area's control that sends {@link OTHERS}, and
 * gives it focus, where the dialog then finds it as it opens. The test's end removes it.
 */
export function focusedControl(): HTMLButtonElement {
  const control = document.createElement('button');
  control.textContent = 'Sign out everywhere else';
  document.body.append(control);
  control.focus();
  onTestFinished(() => control.remove());
  return control;
}

/** The dialog Confirm it's you, once it shows. */
export const dialogShown = () => screen.findByRole('dialog', { name: "Confirm it's you" });

/** The dialog Confirm it's you. */
export const dialog = () => screen.getByRole('dialog', { name: "Confirm it's you" });

/** The input that `name` labels in the dialog. */
const fieldOf = (name: string) => labeledInput(name, dialog());

export const passwordOf = () => fieldOf('Password');
export const codeBoxes = () => fieldOf('Code from your authenticator app');
export const recoveryField = () => fieldOf('Recovery code');
export const continueButton = () => within(dialog()).getByRole('button', { name: 'Continue' });
export const cancelButton = () => within(dialog()).getByRole('button', { name: 'Cancel' });

/**
 * Shows the dialog on a signed-in window: a request of {@link OTHERS}, which an area's control that
 * holds focus sends, as {@link focusedControl} draws it, is refused for a fresh proof, and then
 * answered by `after`, and the proof is answered by `proofs`. Gives how the request ends, and the
 * control.
 */
export async function proofAsked(proofs: Reply[], after: Reply = ENDED) {
  const drawn = await signedInShown();
  drawn.shell.replies(OTHERS, PROOF, after);
  drawn.shell.replies(PROVE, ...proofs);
  const control = focusedControl();
  const outcome = sendOthers();
  await dialogShown();
  return { ...drawn, outcome, control };
}

/** Types `password` and presses Enter in the password, which sends the proof. */
export async function proveWith(password = PASSWORD): Promise<void> {
  await userEvent.type(passwordOf(), `${password}{Enter}`);
}

/** Shows the code boxes: the first proof is refused for the second factor, and the rest answer `proofs`. */
export async function codeAsked(proofs: Reply[]) {
  const drawn = await proofAsked([SECOND_FACTOR, ...proofs]);
  await proveWith();
  await waitFor(() => expect(within(dialog()).getByText(APP_LINE)).toBeDefined());
  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
  return drawn;
}

/**
 * Shows the field of a recovery code: shows the code boxes as {@link codeAsked} does, whose proofs
 * after the first answer `proofs`, presses `Use a recovery code`, and waits until the field has focus.
 */
export async function recoveryAsked(proofs: Reply[]) {
  const drawn = await codeAsked(proofs);
  await userEvent.click(within(dialog()).getByRole('link', { name: 'Use a recovery code' }));
  await waitFor(() => expect(document.activeElement).toBe(recoveryField()));
  return drawn;
}

/**
 * Has `close` close the dialog, whose fade the page of a window test, which runs no animation, then
 * holds as a webview does: gives what ends the fade, with which the dialog leaves the page.
 */
export async function closedFading(close: () => Promise<unknown>): Promise<() => Promise<void>> {
  const fade = deferred<void>();
  const animations = vi
    .spyOn(Element.prototype, 'getAnimations')
    .mockReturnValue([{ playState: 'running', finished: fade.promise } as never]);
  await close();
  animations.mockRestore();
  return () => act(async () => fade.resolve());
}

/** Waits until the page has drawn a frame, in which React Aria gives focus back as a dialog goes. */
export async function aFrameDrawn(): Promise<void> {
  await act(() => new Promise<void>((drawn) => requestAnimationFrame(() => drawn())));
}
