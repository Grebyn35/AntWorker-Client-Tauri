import { screen, waitFor } from '@testing-library/dom';
import { act } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { GONE } from '../../tests/window/answers';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  ACME,
  membershipCreated,
  SIDE_PROJECT,
  streamClosed,
  workspaceRead,
  workspacesRead,
  workspaceUpdated,
} from '../../tests/window/frame_reads';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { opened } from '../../tests/window/start';
import {
  acmeOpen,
  BY_ID,
  drawn,
  FAILURES,
  LIST,
  OTHER_REASONS,
  readOf,
} from '../../tests/window/workspace_again';
import type { Frame } from '../contract';
import { holdKeptWorkspace } from './kept';

/** The frame that says that the person's access changed. */
const ACCESS_CHANGED = streamClosed('access_changed');

/** The frames that have the area read the person's workspaces where they are in none. */
const WHILE_IN_NONE: readonly Frame[] = [ACCESS_CHANGED, membershipCreated(SIDE_PROJECT.id), opened(true)];

beforeEach(() => holdKeptWorkspace(null));
afterEach(undrawAndRemoveStandInShell);

/** Draws the area where the person is in no workspace, whose next reads of their workspaces answer `next`, in turn. */
async function inNone(...next: Reply[]): Promise<StandInShell> {
  const shell = drawn(workspacesRead());
  await screen.findByText('read');
  shell.replies(LIST, ...next);
  return shell;
}

test('workspaces_017_access_changed_while_a_workspace_is_open_reads_it_again_and_holds_its_role', async () => {
  const shell = await acmeOpen(workspaceRead(ACME, { role: 'member', permissions: ['workspace.read'] }));

  await act(() => shell.frame(ACCESS_CHANGED));

  expect(await screen.findByText('role: member; may: workspace.read')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
  expect(shell.requestsOf(LIST)).toHaveLength(1);
});

test('workspaces_017_access_changed_whose_read_is_refused_with_not_found_opens_the_next', async () => {
  const shell = await acmeOpen(GONE);
  shell.replies(LIST, workspacesRead(SIDE_PROJECT));

  await act(() => shell.frame(ACCESS_CHANGED));

  expect(await screen.findByText('open: Side Project')).toBeDefined();
});

test('workspaces_017_each_frame_of_a_change_of_access_while_the_person_is_in_none_reads_their_workspaces_and_opens_the_first', async () => {
  for (const frame of WHILE_IN_NONE) {
    const shell = await inNone(workspacesRead(SIDE_PROJECT));

    await act(() => shell.frame(frame));

    expect(await screen.findByText('open: Side Project')).toBeDefined();
    expect(shell.requestsOf(LIST)).toEqual([
      { operation: LIST, query: { limit: 100 } },
      { operation: LIST, query: { limit: 100 } },
    ]);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_017_while_that_read_is_under_way_the_window_shows_no_workspace', async () => {
  const shell = await inNone({ kind: 'waits' });

  await act(() => shell.frame(ACCESS_CHANGED));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));

  expect(screen.getByText('read')).toBeDefined();
  expect(screen.getByRole('heading', { name: "You're not in a workspace" })).toBeDefined();
});

test('workspaces_017_where_that_read_answers_none_no_workspace_stays_with_nothing_said', async () => {
  const shell = await inNone(workspacesRead());

  await act(() => shell.frame(ACCESS_CHANGED));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));
  await act(async () => undefined);

  expect(screen.getByRole('heading', { name: "You're not in a workspace" })).toBeDefined();
  expect(screen.queryByText(/no longer have access/)).toBeNull();
});

test('workspaces_017_where_that_read_fails_of_any_kind_the_area_keeps_no_workspace', async () => {
  for (const failure of FAILURES) {
    const shell = await inNone(failure);

    await act(() => shell.frame(ACCESS_CHANGED));
    await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));
    await act(async () => undefined);

    expect(screen.getByText('read')).toBeDefined();
    expect(screen.getByRole('heading', { name: "You're not in a workspace" })).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_017_each_frame_that_comes_while_the_persons_workspaces_are_read_reads_once_that_read_has_ended', async () => {
  for (const frame of WHILE_IN_NONE) {
    const shell = drawn({ kind: 'waits' });
    await waitFor(() => expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(1));

    await act(() => shell.frame(frame));
    expect(shell.requestsOf(LIST)).toHaveLength(1);
    shell.replies(LIST, workspacesRead(SIDE_PROJECT));
    await act(async () => shell.answerWaiting(LIST, workspacesRead()));

    expect(await screen.findByText('open: Side Project')).toBeDefined();
    expect(shell.requestsOf(LIST)).toHaveLength(2);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_017_membership_created_while_a_read_of_the_persons_workspaces_that_opens_one_is_under_way_reads_nothing_once_it_opened', async () => {
  const shell = drawn({ kind: 'waits' });
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(1));
  await act(() => shell.frame(membershipCreated(SIDE_PROJECT.id)));

  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME)));

  expect(await screen.findByText('open: Acme')).toBeDefined();
  await settled();
  expect(shell.requestsOf(LIST)).toHaveLength(1);
  expect(shell.requestsOf(BY_ID)).toEqual([]);
});

test('workspaces_017_a_frame_that_comes_while_the_workspace_that_opens_is_read_reads_it_again_once_it_opened', async () => {
  const shell = drawn(
    { kind: 'waits' },
    workspaceRead(ACME, { role: 'member', permissions: ['workspace.read'] }),
  );
  await waitFor(() => expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(1));

  await act(() => shell.frame(ACCESS_CHANGED));
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME)));

  expect(await screen.findByText('role: member; may: workspace.read')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
});

test('workspaces_013_a_frame_that_names_the_workspace_that_opens_while_the_persons_workspaces_are_read_where_they_are_in_none_has_it_read_again_once_it_opened', async () => {
  const shell = await inNone({ kind: 'waits' });
  shell.replies(BY_ID, workspaceRead(SIDE_PROJECT, { name: 'Side Project Ltd' }));
  await act(() => shell.frame(membershipCreated(SIDE_PROJECT.id)));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));

  await act(() => shell.frame(workspaceUpdated(SIDE_PROJECT.id)));
  await act(async () => undefined);
  expect(shell.requestsOf(BY_ID)).toEqual([]);
  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));

  expect(await screen.findByText('open: Side Project Ltd')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(SIDE_PROJECT.id)]);
});

test('workspaces_017_several_frames_during_one_read_of_the_persons_workspaces_make_one_read', async () => {
  const shell = await inNone({ kind: 'waits' });
  await act(() => shell.frame(ACCESS_CHANGED));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));

  for (const frame of WHILE_IN_NONE) {
    await act(() => shell.frame(frame));
  }
  shell.replies(LIST, workspacesRead(SIDE_PROJECT));
  await act(async () => shell.answerWaiting(LIST, workspacesRead()));

  expect(await screen.findByText('open: Side Project')).toBeDefined();
  expect(shell.requestsOf(LIST)).toHaveLength(3);
});

test('workspaces_017_stream_closed_of_another_reason_reads_nothing_with_a_workspace_open_or_none', async () => {
  for (const reason of OTHER_REASONS) {
    const open = await acmeOpen(workspaceRead(ACME));
    await act(() => open.frame(streamClosed(reason)));
    await act(async () => undefined);
    expect(open.requestsOf(BY_ID)).toEqual([]);
    undrawAndRemoveStandInShell();

    const none = await inNone(workspacesRead(SIDE_PROJECT));
    await act(() => none.frame(streamClosed(reason)));
    await act(async () => undefined);
    expect(none.requestsOf(LIST)).toHaveLength(1);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_017_membership_created_while_a_workspace_is_open_reads_nothing', async () => {
  const shell = await acmeOpen(workspaceRead(ACME));

  await act(() => shell.frame(membershipCreated(SIDE_PROJECT.id)));
  await act(async () => undefined);

  expect(shell.requestsOf(BY_ID)).toEqual([]);
  expect(shell.requestsOf(LIST)).toHaveLength(1);
});
