import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { undraw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  ACME,
  ACME_LABS,
  drawInStart,
  membershipCreated,
  SIDE_PROJECT,
  workspacesRead,
} from '../../tests/window/frame_reads';
import { type Reply, type StandInShell, shellTakingLines } from '../../tests/window/shell';
import { keepEachChoice } from '../../tests/window/window_frame';
import { FAILURES, kept } from '../../tests/window/workspace_again';
import { holdKeptWorkspace } from './kept';
import { HeldWorkspace, useOpenWorkspace } from './open';

// The window holds the workspace that the device keeps across the drawings of `HeldWorkspace`, as
// across the window's frames, so each test starts from none.
beforeEach(() => holdKeptWorkspace(null));
afterEach(undrawAndRemoveStandInShell);

/**
 * What the test reads of the read of the workspace that opens: where it is, the open workspace's
 * name or `none`, a button that sends it again, and one that opens Side Project, as the switcher
 * does.
 */
function Shows() {
  const read = useOpenWorkspace();
  return (
    <>
      <p>{read.state}</p>
      {read.state === 'read' ? <p>{`open: ${read.open?.name ?? 'none'}`}</p> : null}
      <button type="button" onClick={read.again}>
        Again
      </button>
      <button type="button" onClick={() => read.choose(SIDE_PROJECT)}>
        Open Side Project
      </button>
    </>
  );
}

/** Draws `HeldWorkspace` with what the test reads of it, on `shell`, where it takes frames. */
function drawHeld(shell: StandInShell): void {
  drawInStart(
    shell,
    <HeldWorkspace>
      <Shows />
    </HeldWorkspace>,
  );
}

/** A stand-in for the shell that gives the reads of the workspaces `replies`, in turn, and keeps each choice. */
function shellReplying(...replies: Reply[]): StandInShell {
  const shell = shellTakingLines();
  shell.replies('GET /v1/workspaces', ...replies);
  keepEachChoice(shell);
  return shell;
}

test('workspaces_001_the_area_reads_a_hundred_workspaces_as_it_is_drawn_and_opens_the_first_where_the_device_keeps_none', async () => {
  const shell = shellTakingLines();
  shell.replies('GET /v1/workspaces', { kind: 'waits' });

  drawHeld(shell);

  expect(await screen.findByText('reading')).toBeDefined();
  // The area shows that it reads before its effect sends the read.
  await waitFor(() =>
    expect(shell.requestsOf('GET /v1/workspaces')).toEqual([
      { operation: 'GET /v1/workspaces', query: { limit: 100 } },
    ]),
  );
  await act(async () => shell.answerWaiting('GET /v1/workspaces', workspacesRead(ACME, SIDE_PROJECT)));
  expect(await screen.findByText('open: Acme')).toBeDefined();
});

test('workspaces_001_where_the_read_answers_no_workspace_none_is_open', async () => {
  const shell = shellTakingLines();
  shell.replies('GET /v1/workspaces', workspacesRead());

  drawHeld(shell);

  expect(await screen.findByText('open: none')).toBeDefined();
});

test('workspaces_001_a_read_that_ends_with_a_failure_of_any_kind_holds_the_failure_and_is_sent_again_where_asked', async () => {
  for (const failure of FAILURES) {
    const shell = shellTakingLines();
    shell.replies('GET /v1/workspaces', failure, workspacesRead(ACME));

    drawHeld(shell);

    expect(await screen.findByText('failed')).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Again' }));
    expect(await screen.findByText('open: Acme')).toBeDefined();
    expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(2);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_001_where_the_answer_holds_the_workspace_that_the_device_keeps_that_one_opens', async () => {
  holdKeptWorkspace(SIDE_PROJECT.id);
  const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT));

  drawHeld(shell);

  expect(await screen.findByText('open: Side Project')).toBeDefined();
});

test('workspaces_001_the_workspace_that_the_device_keeps_is_found_whatever_the_case_of_its_ids_letters', async () => {
  holdKeptWorkspace(SIDE_PROJECT.id.toUpperCase());
  const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT));

  drawHeld(shell);

  expect(await screen.findByText('open: Side Project')).toBeDefined();
  expect(kept(shell)).toEqual([]);
});

test('workspaces_001_where_the_answer_doesnt_hold_the_workspace_that_the_device_keeps_the_first_opens', async () => {
  holdKeptWorkspace(ACME_LABS.id);
  const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT));

  drawHeld(shell);

  expect(await screen.findByText('open: Acme')).toBeDefined();
});

test('workspaces_011_each_workspace_that_opens_is_held_and_kept_where_the_window_held_another', async () => {
  const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT));
  drawHeld(shell);
  await screen.findByText('open: Acme');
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
  drawHeld(shell);

  expect(await screen.findByText('open: Side Project')).toBeDefined();
  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));
  expect(kept(shell)).toHaveLength(2);
});

test('workspaces_011_the_window_asks_the_shell_to_keep_none_of_the_workspace_that_it_holds_in_capitals', async () => {
  holdKeptWorkspace(SIDE_PROJECT.id.toUpperCase());
  const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT));
  drawHeld(shell);
  await screen.findByText('open: Side Project');

  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));

  expect(kept(shell)).toEqual([]);
  undraw();
  drawHeld(shell);
  expect(await screen.findByText('open: Side Project')).toBeDefined();
  expect(kept(shell)).toEqual([]);
});

test('workspaces_011_where_the_shell_cant_be_asked_to_keep_it_the_log_says_so_and_the_window_holds_it', async () => {
  const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT), workspacesRead(SIDE_PROJECT, ACME));
  shell.refuse('plugin:shell|choose');
  drawHeld(shell);
  await screen.findByText('open: Acme');

  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'error', event: 'choose.unanswered', values: {} },
    }),
  );
  undraw();
  drawHeld(shell);

  expect(await screen.findByText('open: Acme')).toBeDefined();
});

test('workspaces_011_where_no_workspace_opens_the_window_holds_the_one_that_it_held', async () => {
  holdKeptWorkspace(SIDE_PROJECT.id);
  const shell = shellReplying(workspacesRead(), workspacesRead(ACME, SIDE_PROJECT));
  drawHeld(shell);
  await screen.findByText('open: none');

  undraw();
  drawHeld(shell);

  expect(await screen.findByText('open: Side Project')).toBeDefined();
  expect(kept(shell)).toEqual([]);
});

test('workspaces_011_a_workspace_that_opens_while_the_person_is_in_none_is_held_and_kept', async () => {
  const shell = shellReplying(
    workspacesRead(),
    workspacesRead(SIDE_PROJECT, ACME),
    workspacesRead(ACME, SIDE_PROJECT),
  );
  drawHeld(shell);
  await screen.findByText('open: none');

  await act(() => shell.frame(membershipCreated(SIDE_PROJECT.id)));

  expect(await screen.findByText('open: Side Project')).toBeDefined();
  await waitFor(() => expect(kept(shell)).toEqual([{ choice: { workspace_id: SIDE_PROJECT.id } }]));
  undraw();
  drawHeld(shell);
  expect(await screen.findByText('open: Side Project')).toBeDefined();
  expect(kept(shell)).toHaveLength(1);
});
