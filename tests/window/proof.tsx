// What the window tests of Confirm it's you share: the request of an area's control that the API
// refuses for a fresh proof, with that refusal and the request's answer, which this file gives from
// `answers.ts`, where the shell's tests of the bridge's ask for a proof take them, the answers of the
// proof that they give, a control that holds focus as the dialog opens, the dialog's fields, buttons
// and lines, the dialog shown on a signed-in window, with or without the field of a code, and what a person
// confirmed done while the dialog still fades out over the question.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, onTestFinished } from 'vitest';
import type { OperationName } from '../../src/contract';
import { send } from '../../src/shell';
import { ENDED, OTHERS, PROOF } from './answers';
import { closedFading } from './controls';
import type { Reply, StandInShell } from './shell';
import { labeledInput, PASSWORD, refusal, signedInAnew, signedInShown } from './sign_in';
import { aSession, USER } from './start';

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

/**
 * Has the session of the window on `shell` end from elsewhere, whatever of a proof is under way, the person sign
 * in again, and a request of {@link OTHERS} of the new session open the dialog, and gives how that request ends.
 */
export async function askedAnew(shell: StandInShell): Promise<Outcome> {
  await signedInAnew(shell);
  await screen.findByText(`Signed in as ${USER}`);
  shell.replies(OTHERS, PROOF, ENDED);
  const outcome = sendOthers();
  await dialogShown();
  return outcome;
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

/** Types the password of the proof that the API on `shell` asks for, and takes, but for the Enter that sends it. */
export async function provesOn(shell: StandInShell): Promise<void> {
  shell.replies(PROVE, { ...PROVED, body: aSession });
  await dialogShown();
  await waitFor(() => expect(passwordOf()).toBeDefined());
  await userEvent.type(passwordOf(), PASSWORD);
}

/**
 * Presses the button that `acts` finds in the question that is open, and has the API on `shell` ask for a proof of
 * its request, of `operation`, and then answer 204 while Confirm it's you still fades out over the question, which
 * fades out after it.
 */
export async function doneWhileTheProofFades(
  shell: StandInShell,
  operation: OperationName,
  acts: () => HTMLElement,
): Promise<void> {
  shell.replies(operation, PROOF, { kind: 'waits' });
  await userEvent.click(acts());
  await provesOn(shell);
  const endTheProof = await closedFading(() => userEvent.keyboard('{Enter}'));
  await waitFor(() => expect(shell.requestsOf(operation)).toHaveLength(2));
  const endTheQuestion = await closedFading(() => act(async () => shell.answerWaiting(operation, ENDED)));
  await endTheProof();
  // The proof gave the focus back to the question, which still fades out.
  await waitFor(() => expect(document.activeElement).toBe(acts()));
  await endTheQuestion();
}
