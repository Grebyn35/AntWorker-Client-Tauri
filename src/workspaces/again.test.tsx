import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  ACME,
  SIDE_PROJECT,
  workspaceRead,
  workspacesRead,
  workspaceTransferred,
  workspaceUpdated,
} from '../../tests/window/frame_reads';
import { opened } from '../../tests/window/start';
import { acmeOpen, BY_ID, drawn, FAILURES, GONE, PICTURE, readOf } from '../../tests/window/workspace_again';
import { holdKeptWorkspace } from './kept';

beforeEach(() => holdKeptWorkspace(null));
afterEach(undrawAndRemoveStandInShell);

test('workspaces_012_a_frame_workspace_updated_that_names_the_open_workspace_has_it_read_again_and_its_control_shows_the_name', async () => {
  const shell = await acmeOpen({ kind: 'waits' });

  await act(() => shell.frame(workspaceUpdated(ACME.id)));

  await waitFor(() => expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]));
  expect(screen.getByText('open: Acme')).toBeDefined();
  expect(screen.getByText('read')).toBeDefined();
  await act(async () => shell.answerWaiting(BY_ID, workspaceRead(ACME, { name: 'Acme Corp' })));
  expect(await screen.findByText('open: Acme Corp')).toBeDefined();
  expect(screen.getByRole('button', { name: 'Acme Corp, switch workspace' })).toBeDefined();
});

test('workspaces_012_a_frame_workspace_transferred_that_names_the_open_workspace_has_it_hold_the_role_and_the_permissions_that_it_reads', async () => {
  const shell = await acmeOpen(
    workspaceRead(ACME, { role: 'admin', permissions: ['workspace.read', 'members.read', 'members.update'] }),
  );

  await act(() => shell.frame(workspaceTransferred(ACME.id)));

  expect(
    await screen.findByText('role: admin; may: workspace.read members.read members.update'),
  ).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
});

test('workspaces_012_the_area_holds_the_picture_that_a_read_again_answers_or_none_where_it_answers_none', async () => {
  const shell = await acmeOpen(workspaceRead(ACME, { picture_url: PICTURE }), workspaceRead(ACME));

  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  expect(await screen.findByText(`picture: ${PICTURE}`)).toBeDefined();
  await act(() => shell.frame(workspaceUpdated(ACME.id)));

  expect(await screen.findByText('picture: none')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toHaveLength(2);
});

test('workspaces_012_a_frame_names_the_open_workspace_whatever_the_case_of_the_ids_letters', async () => {
  const shell = await acmeOpen(workspaceRead(ACME, { name: 'Acme Corp' }));

  await act(() => shell.frame(workspaceUpdated(ACME.id.toUpperCase())));

  expect(await screen.findByText('open: Acme Corp')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
});

test('workspaces_012_a_frame_that_names_another_workspace_reads_nothing', async () => {
  const shell = await acmeOpen(workspaceRead(ACME));

  await act(() => shell.frame(workspaceUpdated(SIDE_PROJECT.id)));
  await act(() => shell.frame(workspaceTransferred(SIDE_PROJECT.id)));
  await act(async () => undefined);

  expect(shell.requestsOf(BY_ID)).toEqual([]);
});

test('workspaces_012_a_frame_stream_opened_whose_replay_was_cut_short_has_the_open_workspace_read_again', async () => {
  const shell = await acmeOpen(workspaceRead(ACME, { name: 'Acme Corp' }));

  await act(() => shell.frame(opened(true)));

  expect(await screen.findByText('open: Acme Corp')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
});

test('workspaces_012_a_frame_stream_opened_whose_replay_wasnt_cut_short_reads_nothing', async () => {
  const shell = await acmeOpen(workspaceRead(ACME));

  await act(() => shell.frame(opened(false)));
  await act(async () => undefined);

  expect(shell.requestsOf(BY_ID)).toEqual([]);
});

test('workspaces_012_a_frame_that_names_a_workspace_while_no_workspace_is_open_reads_nothing', async () => {
  const shell = drawn(workspacesRead(), workspaceRead(ACME));
  await screen.findByText('read');

  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await act(() => shell.frame(workspaceTransferred(ACME.id)));
  await act(async () => undefined);

  expect(shell.requestsOf(BY_ID)).toEqual([]);
  expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(1);
});

test('workspaces_012_a_read_again_that_ends_with_a_failure_but_a_refusal_of_not_found_keeps_what_the_area_holds', async () => {
  for (const failure of FAILURES) {
    const shell = await acmeOpen(failure);

    await act(() => shell.frame(workspaceUpdated(ACME.id)));
    await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));
    await act(async () => undefined);

    expect(screen.getByText('read')).toBeDefined();
    expect(screen.getByText('open: Acme')).toBeDefined();
    expect(screen.getByText('role: owner; may: workspace.read members.read')).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_012_the_answer_of_a_workspace_that_another_replaced_as_the_open_one_is_dropped', async () => {
  const shell = await acmeOpen({ kind: 'waits' });
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));

  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));
  await act(async () => shell.answerWaiting(BY_ID, workspaceRead(ACME, { name: 'Acme Corp' })));

  expect(await screen.findByText('open: Side Project')).toBeDefined();
  expect(screen.queryByText('open: Acme Corp')).toBeNull();
});

test('workspaces_013_frames_that_come_while_a_read_again_is_under_way_make_one_read_again_once_it_has_ended', async () => {
  const shell = await acmeOpen({ kind: 'waits' });
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));

  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await act(() => shell.frame(opened(true)));
  await act(async () => undefined);
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
  await act(async () => shell.answerWaiting(BY_ID, workspaceRead(ACME, { name: 'Acme Corp' })));

  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(2));
  await act(async () => shell.answerWaiting(BY_ID, workspaceRead(ACME, { name: 'Acme Labs' })));
  expect(await screen.findByText('open: Acme Labs')).toBeDefined();
  await act(async () => undefined);
  expect(shell.requestsOf(BY_ID)).toHaveLength(2);
});

test('workspaces_013_a_frame_that_names_the_workspace_that_opens_while_it_is_read_has_it_read_again_once_it_opened', async () => {
  const shell = drawn({ kind: 'waits' }, workspaceRead(ACME, { name: 'Acme Corp' }));
  await waitFor(() => expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(1));

  await act(() => shell.frame(workspaceUpdated(ACME.id.toUpperCase())));
  await act(async () => undefined);
  expect(shell.requestsOf(BY_ID)).toEqual([]);
  await act(async () => shell.answerWaiting('GET /v1/workspaces', workspacesRead(ACME, SIDE_PROJECT)));

  expect(await screen.findByText('open: Acme Corp')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
});

test('workspaces_013_a_replay_cut_short_while_the_workspace_that_opens_is_read_has_it_read_again_once_it_opened', async () => {
  const shell = drawn({ kind: 'waits' }, workspaceRead(ACME, { name: 'Acme Corp' }));
  await waitFor(() => expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(1));

  await act(() => shell.frame(opened(true)));
  await act(async () => shell.answerWaiting('GET /v1/workspaces', workspacesRead(ACME, SIDE_PROJECT)));

  expect(await screen.findByText('open: Acme Corp')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
});

test('workspaces_013_a_frame_that_names_another_workspace_while_the_one_that_opens_is_read_reads_nothing_once_it_opened', async () => {
  const shell = drawn({ kind: 'waits' }, workspaceRead(ACME));
  await waitFor(() => expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(1));

  await act(() => shell.frame(workspaceUpdated(SIDE_PROJECT.id)));
  await act(() => shell.frame(opened(false)));
  await act(async () => shell.answerWaiting('GET /v1/workspaces', workspacesRead(ACME, SIDE_PROJECT)));
  await screen.findByText('open: Acme');
  await act(async () => undefined);

  expect(shell.requestsOf(BY_ID)).toEqual([]);
});

test('workspaces_013_a_frame_that_comes_while_a_read_again_that_fails_is_under_way_has_the_open_workspace_read_again_once_it_has_ended', async () => {
  const shell = await acmeOpen({ kind: 'waits' }, workspaceRead(ACME, { name: 'Acme Corp' }));
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));

  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await act(async () => shell.answerWaiting(BY_ID, { kind: 'no_answer' }));

  expect(await screen.findByText('open: Acme Corp')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id), readOf(ACME.id)]);
});

test('workspaces_013_a_frame_that_comes_while_a_read_again_that_is_refused_with_not_found_is_under_way_reads_no_workspace_again', async () => {
  const shell = await acmeOpen({ kind: 'waits' }, workspaceRead(SIDE_PROJECT));
  shell.replies('GET /v1/workspaces', workspacesRead(SIDE_PROJECT));
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await act(async () => shell.answerWaiting(BY_ID, GONE));
  await screen.findByText('open: Side Project');

  await act(() => shell.frame(workspaceUpdated(SIDE_PROJECT.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(2));
  await act(async () => undefined);
  await act(async () => undefined);

  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id), readOf(SIDE_PROJECT.id)]);
});

test('workspaces_013_where_the_read_again_under_way_is_refused_with_not_found_once_the_switcher_opened_another_a_frame_that_came_during_it_has_the_open_one_read_again', async () => {
  const shell = await acmeOpen({ kind: 'waits' }, workspaceRead(SIDE_PROJECT, { name: 'Side Project Ltd' }));
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));

  await act(async () => shell.answerWaiting(BY_ID, GONE));

  expect(await screen.findByText('open: Side Project Ltd')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id), readOf(SIDE_PROJECT.id)]);
  expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(1);
});

test('workspaces_013_a_frame_that_names_the_workspace_that_opens_in_small_letters_where_its_read_gives_capitals_has_it_read_again_once_it_opened', async () => {
  const capitals = { ...ACME, id: ACME.id.toUpperCase() };
  const shell = drawn({ kind: 'waits' }, workspaceRead(capitals, { name: 'Acme Corp' }));
  await waitFor(() => expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(1));

  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await act(async () => shell.answerWaiting('GET /v1/workspaces', workspacesRead(capitals, SIDE_PROJECT)));

  expect(await screen.findByText('open: Acme Corp')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(capitals.id)]);
});
