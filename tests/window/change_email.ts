// What the window tests share that send a request of the dialog which changes the email address (TEST-07):
// each of its three requests, brought about from the page Profile, with what the API answers, and the line
// of the dialog that says a failure.

import { within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { personWithClock } from './clock';
import { expectInOrder } from './page';
import {
  addressTyped,
  button,
  CONFIRM_CHANGE,
  codeTyped,
  dialog,
  dialogs,
  NO_EMAIL,
  newEmailField,
  profileShown,
  SEND_CODE,
  TYPED,
  WITH_BOTH,
} from './profile';
import type { Reply, StandInShell } from './shell';

/** The line of the dialog that a screen reader hears as an alert, over its buttons, or `null` where none shows. */
export const line = (): string | null => {
  const shown = within(dialog()).queryByRole('alert');
  if (shown !== null) {
    expectInOrder(shown, dialogs('button', 'Cancel'));
  }
  return shown?.textContent ?? null;
};

/** Shows the dialog, types {@link TYPED}, and presses Enter, whose requests for a code get `replies`, in turn. */
export async function sends(...replies: Reply[]): Promise<StandInShell> {
  const shell = await profileShown(undefined, WITH_BOTH, NO_EMAIL);
  shell.replies(SEND_CODE, ...replies);
  await addressTyped();
  await userEvent.keyboard('{Enter}');
  return shell;
}

/**
 * Shows the dialog at its second step, types a code, and presses `Send another code`, whose
 * requests, and those after them for a code, get `replies`, in turn.
 */
export async function sendsAnother(...replies: Reply[]): Promise<StandInShell> {
  const shell = await profileShown(undefined, WITH_BOTH, NO_EMAIL);
  await codeTyped(shell, ...replies);
  await userEvent.click(dialogs('link', 'Send another code'));
  return shell;
}

/** Shows the dialog at its second step, types a code, and presses Enter, whose requests of the change get `replies`, in turn. */
export async function confirms(...replies: Reply[]): Promise<StandInShell> {
  const shell = await profileShown(undefined, WITH_BOTH, NO_EMAIL);
  await codeTyped(shell, { kind: 'waits' });
  shell.replies(CONFIRM_CHANGE, ...replies);
  await userEvent.keyboard('{Enter}');
  return shell;
}

/** As {@link sends} of the one `reply`, by a person whose clock the test moves, whom it gives with the stand-in. */
export async function sendsWithClock(reply: Reply) {
  const person = personWithClock();
  const shell = await profileShown();
  shell.replies(SEND_CODE, reply);
  await person.click(button('Change'));
  await person.click(newEmailField());
  await person.keyboard(`${TYPED}{Enter}`);
  return { person, shell };
}
