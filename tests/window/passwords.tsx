// What the window tests of `security`'s two dialogs of a password share (TEST-07): each dialog opened on the
// page Security, its fields, and the typing in them.

import { waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect } from 'vitest';
import type { Capabilities, SecondFactorsResponse } from '../../src/contract';
import { withProviders } from './providers';
import {
  ADD_PASSWORD,
  BY_GITHUB,
  BY_PASSWORD,
  CHANGE_PASSWORD,
  dialog,
  dialogs,
  factorsRead,
  presses,
  securityShown,
  waysRead,
} from './security';
import type { Reply, StandInShell } from './shell';
import { labeledInput } from './sign_in';

/** The titles of the two dialogs. */
export const CHANGE = 'Change password';
export const ADD = 'Add a password';

/** What the tests type. */
export const OLD = 'the old password';
export const NEW = 'a longer new password';

/** The fields of the dialog that changes the password. */
export const currentField = (): HTMLInputElement => labeledInput('Current password', dialog(CHANGE));
export const newField = (): HTMLInputElement => labeledInput('New password', dialog(CHANGE));
export const codeBoxes = (): HTMLInputElement =>
  labeledInput('Code from your authenticator app', dialog(CHANGE));
export const recoveryField = (): HTMLInputElement => labeledInput('Recovery code', dialog(CHANGE));

/** The field of the dialog that adds one. */
export const addedField = (): HTMLInputElement => labeledInput('Password', dialog(ADD));

/**
 * Opens the dialog that changes the password of an account whose second factors each read gives the next of
 * `factors`, or none, on a stand-in that answers it `replies`.
 */
export async function changing(
  replies: readonly Reply[] = [],
  ...factors: SecondFactorsResponse[]
): Promise<StandInShell> {
  const shell = await securityShown(factors.length === 0 ? {} : { factors: factors.map(factorsRead) });
  shell.replies(CHANGE_PASSWORD, ...replies);
  await presses(CHANGE);
  await waitFor(() => expect(document.activeElement).toBe(currentField()));
  return shell;
}

/** The button of the dialog that sends the change. */
export const sendButton = () => dialogs(CHANGE, 'Change password');

/** The changes that the window sent `shell`. */
export const changesSent = (shell: StandInShell) => shell.requestsOf(CHANGE_PASSWORD);

/** The recovery code that the tests type. */
export const RECOVERY = '7K2M-9QXD-4T8R-HV3N-6WPC-1ZBY';

/** The change with the two passwords that the tests type, and `more`. */
export const change = (more: object = {}) => ({
  operation: CHANGE_PASSWORD,
  body: { current_password: OLD, password: NEW, ...more },
});

/** Types {@link OLD} and {@link NEW}, or `next`, in the dialog's two fields, and `code` in that of a code, where it is given. */
export async function typesPasswords(next = NEW, code?: string): Promise<void> {
  await userEvent.type(currentField(), OLD);
  await userEvent.type(newField(), next);
  if (code !== undefined) {
    await userEvent.type(codeBoxes(), code);
  }
}

/**
 * Opens the dialog that adds a password to an account of GitHub, or of `ways`, in a deployment that offers
 * `offered`, on a stand-in that answers it `replies`.
 */
export async function adding(
  replies: readonly Reply[] = [],
  ways = BY_GITHUB,
  offered: Capabilities = withProviders,
): Promise<StandInShell> {
  const shell = await securityShown({ ways: [waysRead(ways), { kind: 'waits' }], offered: [offered] });
  shell.replies(ADD_PASSWORD, ...replies);
  await presses('Add password');
  await waitFor(() => expect(document.activeElement).toBe(addedField()));
  return shell;
}

/** The answer of 200 that gives the account with its password. */
export const ADDED = waysRead({ password: BY_PASSWORD.password, providers: BY_GITHUB.providers });
