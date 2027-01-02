import { waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { withNoFrameDrawn } from '../../tests/window/controls';
import {
  devicesShown,
  field,
  IMAC,
  OF_IMAC,
  OF_OTHERS,
  SIGN_OUT_ONE,
  SIGN_OUT_OTHERS,
  sessionsRead,
  THIS,
  UNNAMED,
} from '../../tests/window/devices';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { doneWhileTheProofFades, PROOF, provesOn } from '../../tests/window/proof';
import {
  BY_BOTH,
  button,
  CODES_READ,
  CONFIRM_SETUP,
  dialogs,
  factorsRead,
  isGone,
  presses,
  REMOVE_APP,
  REMOVE_WAY,
  SETUP_READ,
  START_SETUP,
  savesTheCodes,
  securityShown,
  WITH_APP,
  waysRead,
} from '../../tests/window/security';
import type { Reply, StandInShell } from '../../tests/window/shell';
import type { OperationName } from '../contract';

/** The reads of the second factors of an account with an app: the page's, that of Confirm it's you, and the page's after a change. */
const APP_UNTIL_CHANGED: readonly Reply[] = [factorsRead(WITH_APP), factorsRead(WITH_APP), { kind: 'waits' }];

/**
 * Presses `name` on the page of `shell` and `does` in the confirmation `title`, whose request, of `operation`, is
 * answered while Confirm it's you still fades out, as `doneWhileTheProofFades` of `proof.tsx` has it.
 */
async function confirmed(
  shell: StandInShell,
  operation: OperationName,
  [name, title, does]: readonly [string, string, string],
): Promise<void> {
  await presses(name);
  await doneWhileTheProofFades(shell, operation, () => dialogs(title, does));
  await isGone(title);
}

test('security_015_the_focus_goes_on_also_where_the_answer_comes_while_the_proof_still_fades', async () => {
  const shell = await securityShown({ ways: [waysRead(BY_BOTH), waysRead(BY_BOTH), { kind: 'waits' }] });

  await confirmed(shell, REMOVE_WAY, ['Remove password', 'Remove your password?', 'Remove password']);

  await waitFor(() => expect(document.activeElement).toBe(button('Add password')));
});

test('security_034_the_focus_is_on_set_up_also_where_the_answer_comes_while_the_proof_still_fades', async () => {
  const shell = await securityShown({ factors: [...APP_UNTIL_CHANGED] });

  await confirmed(shell, REMOVE_APP, [
    'Remove authenticator app',
    'Remove your authenticator app?',
    'Remove app',
  ]);

  await waitFor(() => expect(document.activeElement).toBe(button('Set up')));
});

test('security_041_the_focus_is_on_the_search_field_also_where_the_answer_comes_while_the_proof_still_fades', async () => {
  const shell = await devicesShown(sessionsRead(THIS, IMAC, UNNAMED));

  await confirmed(shell, SIGN_OUT_ONE, ['Sign out Office iMac', OF_IMAC, 'Sign out']);

  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('security_043_the_focus_is_on_the_search_field_also_where_the_answer_comes_while_the_proof_still_fades', async () => {
  const shell = await devicesShown(sessionsRead(THIS, IMAC, UNNAMED), sessionsRead(THIS));

  await confirmed(shell, SIGN_OUT_OTHERS, [
    'Sign out everywhere else',
    OF_OTHERS,
    'Sign out everywhere else',
  ]);

  await waitFor(() => expect(document.activeElement).toBe(field()));
});

/** Presses `Replace`, and has the setup's dialog open in the turn in which Confirm it's you goes, before a frame is drawn. */
async function openedAsTheProofGoes(): Promise<string> {
  const title = 'Replace authenticator app';
  const shell = await securityShown({ factors: [...APP_UNTIL_CHANGED] });
  shell.replies(START_SETUP, PROOF, SETUP_READ);
  shell.replies(CONFIRM_SETUP, CODES_READ);
  await presses(title);
  await provesOn(shell);
  await withNoFrameDrawn(async () => {
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(dialogs(title, 'Replace app')).toBeDefined());
  });
  return title;
}

test('security_027_the_focus_goes_back_to_the_button_also_where_nothing_held_it_as_the_dialog_opened', async () => {
  const title = await openedAsTheProofGoes();

  await userEvent.click(dialogs(title, 'Cancel'));

  await isGone(title);
  await waitFor(() => expect(document.activeElement).toBe(button(title)));
  undrawAndRemoveStandInShell();

  await openedAsTheProofGoes();
  await userEvent.keyboard('482915{Enter}');
  await savesTheCodes();
  await waitFor(() => expect(document.activeElement).toBe(button(title)));
});
