// What the window tests of how a workspace ends by the person's own hand share (TEST-07): the two endings, Acme
// left and Acme deleted, each asked for on the page Settings until its confirmation is open, and confirmed, and
// Acme that a frame has the area find gone while the person's request to leave it is under way.

import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect } from 'vitest';
import type { Role } from '../../src/contract';
import { settled } from './draw';
import { ADAM, OLIVIA } from './members';
import { BY_ID, DELETE, dialogs, GONE, LEAVE, presses, readOf, settingsShown, versionOf } from './settings';
import type { Reply, StandInShell } from './shell';
import { streamClosed } from './window_frame_reads';
import { LIST } from './workspace_again';
import { ACME, MEMBERS, membersRead } from './workspaces';

/** The toast of Acme, where it went and another opened. */
export const WENT = 'You no longer have access to Acme';
/** What the two confirmations ask. */
export const LEAVE_IT = 'Leave Acme?';
export const DELETE_IT = 'Delete Acme?';

/** How a workspace ends by the person: the role that may do it, the button, what is asked, the request, and the toast. */
interface Ending {
  readonly role: Role;
  readonly name: string;
  readonly asks: string;
  readonly operation: typeof LEAVE | typeof DELETE;
  readonly done: string;
  readonly failed: string;
}

export const LEAVING: Ending = {
  role: 'admin',
  name: 'Leave workspace',
  asks: LEAVE_IT,
  operation: LEAVE,
  done: 'You left Acme',
  failed: "Couldn't leave Acme",
};
export const DELETION: Ending = {
  role: 'owner',
  name: 'Delete workspace',
  asks: DELETE_IT,
  operation: DELETE,
  done: 'Acme deleted',
  failed: "Couldn't delete Acme",
};

/**
 * Shows the page of who may end Acme as `ending` says, whose members' read gives Olivia and Adam, and whose reads
 * of the person's workspaces after the first give `lists`, in turn, or wait, and presses the button, until the
 * confirmation is open.
 */
export async function asked({ role, name, asks }: Ending, ...lists: Reply[]): Promise<StandInShell> {
  const shell = await settingsShown({ role, reads: [versionOf(1, role), { kind: 'waits' }] });
  shell.replies(MEMBERS, membersRead(ADAM, OLIVIA));
  shell.replies(LIST, ...lists, { kind: 'waits' });
  await presses(name);
  await screen.findByRole('alertdialog', { name: asks });
  return shell;
}

/** Confirms `ending`, whose request `shell` answers with `replies`, in turn. */
export async function confirms(
  shell: StandInShell,
  { operation, asks, name }: Ending,
  ...replies: Reply[]
): Promise<void> {
  shell.replies(operation, ...replies);
  await userEvent.click(dialogs(asks, name));
  await waitFor(() => expect(shell.requestsOf(operation)).toHaveLength(1));
}

/**
 * Asks to leave Acme, whose request waits, and has a frame have the area find meanwhile that Acme went, whose
 * reads of the person's workspaces after it give `lists`, in turn, or wait.
 */
export async function goesMeanwhile(...lists: Reply[]): Promise<StandInShell> {
  const shell = await asked(LEAVING, ...lists);
  await confirms(shell, LEAVING, { kind: 'waits' });
  await act(() => shell.frame(streamClosed('access_changed')));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id), readOf(ACME.id)]));
  await act(async () => shell.answerWaiting(BY_ID, GONE));
  await settled();
  return shell;
}
