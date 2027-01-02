// What the window tests of the questions that a member's menu asks share (TEST-07): the removal of Mia and the
// handing over of Acme to Adam, each asked and confirmed, and how a test finds the question, its buttons, and
// that it has gone.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect } from 'vitest';
import { ADAM, actionsButtonOf, choosesIn, MIA, managed, OLIVIA, REMOVE, TRANSFER } from './members';
import type { Reply, StandInShell } from './shell';

/** What the two questions ask, of Mia and of Adam. */
export const REMOVAL = 'Remove Mia Member from Acme?';
export const HANDS_OVER = 'Make Adam Admin the owner of Acme?';

/** The question named `title`, which is open. */
export const question = (title: string): HTMLElement => screen.getByRole('alertdialog', { name: title });

/** The button `name` of the question named `title`. */
export const buttonIn = (title: string, name: string): HTMLElement =>
  within(question(title)).getByRole('button', { name });

/** Has a person choose `Remove from workspace` of Mia, or `Make owner` of Adam, and waits for its question. */
export async function asks(title: typeof REMOVAL | typeof HANDS_OVER): Promise<void> {
  await (title === REMOVAL
    ? choosesIn(actionsButtonOf(MIA), 'Remove from workspace')
    : choosesIn(actionsButtonOf(ADAM), 'Make owner'));
  await screen.findByRole('alertdialog', { name: title });
}

/** Draws Mia, Adam and Olivia, and has a person confirm the question named `title`, whose request is answered with `replies`, in turn. */
export async function confirms(
  title: typeof REMOVAL | typeof HANDS_OVER,
  ...replies: Reply[]
): Promise<StandInShell> {
  const shell = await managed([MIA, ADAM, OLIVIA]);
  shell.replies(title === REMOVAL ? REMOVE : TRANSFER, ...replies);
  await asks(title);
  await userEvent.click(buttonIn(title, title === REMOVAL ? 'Remove' : 'Transfer ownership'));
  return shell;
}

/** Waits until no question named `title` is open. */
export const isGone = (title: string): Promise<void> =>
  waitFor(() => expect(screen.queryByRole('alertdialog', { name: title })).toBeNull());
