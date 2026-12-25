import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { beforeEach, expect, test } from 'vitest';
import { undraw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import type { StandInShell } from '../../tests/window/shell';
import {
  ACME,
  ACME_LABS,
  drawInStart,
  membershipCreated,
  SIDE_PROJECT,
  workspacesRead,
} from '../../tests/window/window_frame_reads';
import {
  acmeOpen,
  drawn,
  drawTheArea,
  FAILURES,
  inNone,
  kept,
  LIST,
  LIST_READ,
  shellKeeping,
  shellReplying,
} from '../../tests/window/workspace_again';
import { NORTHWIND } from '../../tests/window/workspaces';
import { HeldWorkspace, useOpenWorkspace } from './index';
import { holdKeptWorkspace } from './kept';

// The window holds the workspace that the device keeps across the drawings of `HeldWorkspace`, as
// across the window's frames, so each test starts from none.
beforeEach(() => holdKeptWorkspace(null));

test('workspaces_001_the_area_reads_a_hundred_workspaces_as_it_is_drawn_and_opens_the_first_where_the_device_keeps_none', async () => {
  const shell = shellReplying({ kind: 'waits' });

  drawTheArea(shell);

  expect(await screen.findByText('reading')).toBeDefined();
  // The area shows that it reads before its effect sends the read.
  await waitFor(() => expect(shell.requestsOf(LIST)).toEqual([LIST_READ]));
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME, SIDE_PROJECT)));
  expect(await screen.findByText('open: Acme')).toBeDefined();
});

test('workspaces_001_where_the_read_answers_no_workspace_none_is_open', async () => {
  await inNone();
});

test('workspaces_001_a_read_that_ends_with_a_failure_of_any_kind_holds_the_failure_and_is_sent_again_where_asked', async () => {
  for (const failure of FAILURES) {
    const shell = shellReplying(failure, workspacesRead(ACME));

    drawTheArea(shell);

    expect(await screen.findByText('failed')).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('open: Acme')).toBeDefined();
    expect(shell.requestsOf(LIST)).toHaveLength(2);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_001_where_the_answer_holds_the_workspace_that_the_device_keeps_that_one_opens', async () => {
  holdKeptWorkspace(SIDE_PROJECT.id);

  drawn(workspacesRead(ACME, SIDE_PROJECT));

  expect(await screen.findByText('open: Side Project')).toBeDefined();
});

test('workspaces_001_the_workspace_that_the_device_keeps_is_found_whatever_the_case_of_its_ids_letters', async () => {
  holdKeptWorkspace(SIDE_PROJECT.id.toUpperCase());

  const shell = drawn(workspacesRead(ACME, SIDE_PROJECT));

  expect(await screen.findByText('open: Side Project')).toBeDefined();
  expect(kept(shell)).toEqual([]);
});

test('workspaces_001_where_the_answer_doesnt_hold_the_workspace_that_the_device_keeps_the_first_opens', async () => {
  holdKeptWorkspace(ACME_LABS.id);

  drawn(workspacesRead(ACME, SIDE_PROJECT));

  expect(await screen.findByText('open: Acme')).toBeDefined();
});

test('workspaces_011_each_workspace_that_opens_is_held_and_kept_where_the_window_held_another', async () => {
  const shell = await acmeOpen();
  await waitFor(() => expect(kept(shell)).toEqual([{ choice: { workspace_id: ACME.id } }]));

  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));
  expect(await screen.findByText('open: Side Project')).toBeDefined();
  await waitFor(() =>
    expect(kept(shell)).toEqual([
      { choice: { workspace_id: ACME.id } },
      { choice: { workspace_id: SIDE_PROJECT.id } },
    ]),
  );
  undraw();
  drawTheArea(shell);

  expect(await screen.findByText('open: Side Project')).toBeDefined();
  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));
  expect(kept(shell)).toHaveLength(2);
});

/** Draws the area again, as after a sign-in, and fails unless Side Project opens and the shell was asked to keep nothing. */
async function expectSideProjectAgain(shell: StandInShell): Promise<void> {
  undraw();
  drawTheArea(shell);
  expect(await screen.findByText('open: Side Project')).toBeDefined();
  expect(kept(shell)).toEqual([]);
}

test('workspaces_011_the_window_asks_the_shell_to_keep_none_of_the_workspace_that_it_holds_in_capitals', async () => {
  holdKeptWorkspace(SIDE_PROJECT.id.toUpperCase());
  const shell = drawn(workspacesRead(ACME, SIDE_PROJECT));
  await screen.findByText('open: Side Project');

  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));

  expect(kept(shell)).toEqual([]);
  await expectSideProjectAgain(shell);
});

test('workspaces_011_where_the_shell_cant_be_asked_to_keep_it_the_log_says_so_and_the_window_holds_it', async () => {
  const shell = shellKeeping(workspacesRead(ACME, SIDE_PROJECT), workspacesRead(NORTHWIND, ACME));
  shell.refuse('plugin:shell|choose');
  drawTheArea(shell);
  await screen.findByText('open: Acme');

  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'error', event: 'choose.unanswered', values: {} },
    }),
  );
  undraw();
  drawTheArea(shell);

  expect(await screen.findByText('open: Acme')).toBeDefined();
});

test('workspaces_011_where_no_workspace_opens_the_window_holds_the_one_that_it_held', async () => {
  holdKeptWorkspace(SIDE_PROJECT.id);
  const shell = await inNone(workspacesRead(ACME, SIDE_PROJECT));

  await expectSideProjectAgain(shell);
});

/** Each state of the open workspace that {@link State} was drawn with, in turn. */
let states: string[] = [];

/** What the area draws, which keeps the state that each of its drawings reads. */
function State() {
  states.push(useOpenWorkspace().state);
  return <p>Drawn</p>;
}

test('workspaces_001_what_the_area_draws_reads_from_its_first_drawing_that_the_workspace_is_read', async () => {
  states = [];

  drawInStart(
    shellReplying({ kind: 'waits' }),
    <HeldWorkspace>
      <State />
    </HeldWorkspace>,
  );
  await screen.findByText('Drawn');

  expect(states[0]).toBe('reading');
});

test('workspaces_011_a_workspace_that_opens_while_the_person_is_in_none_is_held_and_kept', async () => {
  const shell = await inNone(workspacesRead(SIDE_PROJECT, ACME_LABS), workspacesRead(ACME, SIDE_PROJECT));

  await act(() => shell.frame(membershipCreated(SIDE_PROJECT.id)));

  expect(await screen.findByText('open: Side Project')).toBeDefined();
  await waitFor(() => expect(kept(shell)).toEqual([{ choice: { workspace_id: SIDE_PROJECT.id } }]));
  undraw();
  drawTheArea(shell);
  expect(await screen.findByText('open: Side Project')).toBeDefined();
  expect(kept(shell)).toHaveLength(1);
});
