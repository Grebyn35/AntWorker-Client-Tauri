import { waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { opened } from '../../tests/window/start';
import {
  FIRST_PAGE,
  focusComesBack,
  rowsShown,
  searchFor,
  searchOf,
  switcherOfTwo,
} from '../../tests/window/switcher';
import {
  ACME,
  ACME_LABS,
  membershipCreated,
  SIDE_PROJECT,
  streamClosed,
  workspacesRead,
  workspaceTransferred,
  workspaceUpdated,
} from '../../tests/window/window_frame_reads';
import { LIST, OTHER_REASONS } from '../../tests/window/workspace_again';
import type { Frame } from '../contract';

/** The frames that have the open switcher read its first page again, three of which name a workspace that it doesn't show as it opens. */
const FRAMES: readonly Frame[] = [
  workspaceUpdated(ACME_LABS.id),
  workspaceTransferred(ACME_LABS.id),
  membershipCreated(ACME_LABS.id),
  streamClosed('access_changed'),
  opened(true),
];

afterEach(undrawAndRemoveStandInShell);

test('workspaces_019_each_frame_that_may_change_the_persons_workspaces_reads_the_first_page_again', async () => {
  // One switcher takes the five frames: a switcher drawn again for each takes the test past
  // vitest's 5 seconds on a loaded machine, and vitest leaves a test's code running after its
  // time, which then sends requests to the next test's stand-in.
  const { shell } = await switcherOfTwo();

  for (const [index, frame] of FRAMES.entries()) {
    shell.replies(LIST, workspacesRead(index % 2 === 0 ? ACME_LABS : SIDE_PROJECT));
    await act(() => shell.frame(frame));

    await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(index + 2));
    expect(await rowsShown(1)).toEqual([index % 2 === 0 ? 'acme labs' : 'Side Project']);
  }
  expect(shell.requestsOf(LIST).slice(1)).toEqual(FRAMES.map(() => FIRST_PAGE));
});

test('workspaces_019_a_frame_that_names_the_open_workspace_reads_the_first_page_again', async () => {
  const { shell } = await switcherOfTwo();

  for (const [index, frame] of [workspaceUpdated, workspaceTransferred, membershipCreated].entries()) {
    await act(() => shell.frame(frame(ACME.id)));

    expect(shell.requestsOf(LIST)).toHaveLength(index + 2);
  }
});

test('workspaces_019_that_read_holds_the_search_that_the_field_holds', async () => {
  const { shell } = await switcherOfTwo(workspacesRead(ACME));
  await searchFor('ac');
  expect(shell.requestsOf(LIST)).toHaveLength(2);
  shell.replies(LIST, workspacesRead(ACME, ACME_LABS));

  await act(() => shell.frame(streamClosed('access_changed')));

  expect(await rowsShown(2)).toEqual(['Acme', 'acme labs']);
  expect(shell.requestsOf(LIST).at(-1)).toEqual(searchOf('ac'));
  expect(shell.requestsOf(LIST)).toHaveLength(3);
});

test('workspaces_019_a_frame_once_the_switcher_closed_reads_nothing', async () => {
  const { shell } = await switcherOfTwo();
  await userEvent.keyboard('{Escape}');
  await focusComesBack();

  for (const frame of FRAMES) {
    await act(() => shell.frame(frame));
  }
  await settled();

  expect(shell.requestsOf(LIST)).toHaveLength(1);
});

test('workspaces_019_stream_closed_of_another_reason_and_a_replay_that_wasnt_cut_short_read_nothing', async () => {
  const { shell } = await switcherOfTwo();

  for (const reason of OTHER_REASONS) {
    await act(() => shell.frame(streamClosed(reason)));
  }
  await act(() => shell.frame(opened(false)));
  await act(async () => undefined);

  expect(shell.requestsOf(LIST)).toHaveLength(1);
});
