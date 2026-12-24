import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { opened } from '../../tests/window/start';
import { openSwitcher } from '../../tests/window/switcher';
import {
  ACME,
  ACME_LABS,
  membershipCreated,
  SIDE_PROJECT,
  streamClosed,
  workspaceRead,
  workspacesRead,
  workspaceTransferred,
  workspaceUpdated,
} from '../../tests/window/window_frame_reads';
import { acmeOpen, BY_ID, LIST, readOf } from '../../tests/window/workspace_again';
import type { Frame } from '../contract';
import { holdKeptWorkspace } from './index';

afterEach(undrawAndRemoveStandInShell);

/** The read of Side Project by its ID that gives its new name. */
const RENAMED = workspaceRead(SIDE_PROJECT, { name: 'Moonshot' });

/**
 * Draws the area with Acme open and the switcher open, whose list shows Acme and Side Project, has
 * the window take `frame`, for which the list's read again gets `reply`, where a frame is given,
 * and presses Side Project's row. Gives the stand-in, whose reads of a workspace by its ID give Side
 * Project's new name.
 */
async function sideProjectPressedAfter(frame: Frame | null, reply: Reply): Promise<StandInShell> {
  // The window holds the workspace that opened last, as the one before this one of a loop.
  holdKeptWorkspace(null);
  const shell = await acmeOpen(RENAMED);
  const both = workspacesRead(ACME, SIDE_PROJECT);
  shell.replies(LIST, both, reply);
  const switcher = await openSwitcher();
  const row = await within(switcher).findByRole('option', { name: SIDE_PROJECT.name });
  const reads = shell.requestsOf(LIST).length;
  if (frame !== null) {
    await act(async () => shell.frame(frame));
    expect(shell.requestsOf(LIST)).toHaveLength(reads + 1);
    await settled();
  }
  await userEvent.click(row);
  return shell;
}

test('workspaces_005_a_workspace_that_a_frame_may_have_changed_since_the_switcher_opened_is_read_again_as_it_opens', async () => {
  for (const frame of [
    workspaceUpdated(SIDE_PROJECT.id.toUpperCase()),
    workspaceTransferred(SIDE_PROJECT.id),
    membershipCreated(SIDE_PROJECT.id),
    streamClosed('access_changed'),
    opened(true),
  ]) {
    // The list's read for the frame is under way as the row is pressed, or failed and left the rows.
    for (const reply of [{ kind: 'waits' }, { kind: 'no_answer' }] as const) {
      const shell = await sideProjectPressedAfter(frame, reply);

      await screen.findByText('open: Moonshot');
      expect(shell.requestsOf(BY_ID).at(-1)).toEqual(readOf(SIDE_PROJECT.id));
      undrawAndRemoveStandInShell();
    }
  }
});

test('workspaces_005_a_workspace_that_no_frame_may_have_changed_opens_with_its_row_and_no_read', async () => {
  for (const frame of [null, workspaceUpdated(ACME_LABS.id), membershipCreated(ACME_LABS.id)]) {
    const shell = await sideProjectPressedAfter(frame, workspacesRead(ACME, SIDE_PROJECT));

    await waitFor(() => expect(screen.getByText('open: Side Project')).toBeDefined());
    await settled();
    expect(shell.requestsOf(BY_ID)).toEqual([]);
    undrawAndRemoveStandInShell();
  }
});
