import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  ACME,
  ACME_LABS,
  membershipCreated,
  SIDE_PROJECT,
  streamClosed,
  workspacesPage,
  workspacesRead,
  workspaceTransferred,
  workspaceUpdated,
} from '../../tests/window/frame_reads';
import { moveClock } from '../../tests/window/page';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { opened } from '../../tests/window/start';
import {
  changeTheSearch,
  drawControl,
  FIRST_PAGE,
  field,
  focusComesBack,
  openSwitcher,
  personWithTimers,
  rowsShown,
  SECOND,
  shellReplying,
} from '../../tests/window/switcher';
import { FAILURES, LIST } from '../../tests/window/workspace_again';
import type { CloseReason, Frame } from '../contract';

/** The read of the list's second page with no search. */
const NEXT_PAGE = { operation: LIST, query: { limit: 50, cursor: SECOND } };

/** The frames that have the open switcher read its first page again, three of which name a workspace that it doesn't show as it opens. */
const FRAMES: readonly Frame[] = [
  workspaceUpdated(ACME_LABS.id),
  workspaceTransferred(ACME_LABS.id),
  membershipCreated(ACME_LABS.id),
  streamClosed('access_changed'),
  opened(true),
];

afterEach(undrawAndRemoveStandInShell);

/** Draws the control of Acme on a stand-in whose reads of the list give `replies`, in turn, and opens the switcher once it shows Acme and Side Project. */
async function switcherOfTwo(...replies: Reply[]): Promise<StandInShell> {
  const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT), ...replies);
  await drawControl(shell);
  await openSwitcher();
  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
  return shell;
}

test('workspaces_019_each_frame_that_may_change_the_persons_workspaces_reads_the_first_page_again', async () => {
  // One switcher takes the five frames: a switcher drawn again for each takes the test past
  // vitest's 5 seconds on a loaded machine, and vitest leaves a test's code running after its
  // time, which then sends requests to the next test's stand-in.
  const shell = await switcherOfTwo();

  for (const [index, frame] of FRAMES.entries()) {
    shell.replies(LIST, workspacesRead(index % 2 === 0 ? ACME_LABS : SIDE_PROJECT));
    await act(() => shell.frame(frame));

    await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(index + 2));
    expect(await rowsShown(1)).toEqual([index % 2 === 0 ? 'acme labs' : 'Side Project']);
  }
  expect(shell.requestsOf(LIST).slice(1)).toEqual(FRAMES.map(() => FIRST_PAGE));
});

test('workspaces_019_that_read_holds_the_search_that_the_field_holds', async () => {
  const shell = await switcherOfTwo();
  await changeTheSearch((person) => person.type(field(), 'ac'));
  expect(shell.requestsOf(LIST)).toHaveLength(2);
  shell.replies(LIST, workspacesRead(ACME, ACME_LABS));

  await act(() => shell.frame(streamClosed('access_changed')));

  expect(await rowsShown(2)).toEqual(['Acme', 'acme labs']);
  expect(shell.requestsOf(LIST).at(-1)).toEqual({ operation: LIST, query: { limit: 50, search: 'ac' } });
  expect(shell.requestsOf(LIST)).toHaveLength(3);
});

test('workspaces_019_a_frame_during_the_wait_after_a_change_of_the_search_reads_with_the_fields_words_in_its_place', async () => {
  const shell = await switcherOfTwo();
  const person = personWithTimers();
  await person.type(field(), 'ac');
  moveClock(100);

  await act(() => shell.frame(streamClosed('access_changed')));

  expect(shell.requestsOf(LIST)).toEqual([
    FIRST_PAGE,
    { operation: LIST, query: { limit: 50, search: 'ac' } },
  ]);
  moveClock(300);
  expect(shell.requestsOf(LIST)).toHaveLength(2);
  vi.useRealTimers();
});

test('workspaces_019_while_that_read_is_under_way_the_switcher_shows_what_it_showed', async () => {
  const shell = await switcherOfTwo({ kind: 'waits' });

  await act(() => shell.frame(streamClosed('access_changed')));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));

  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
  expect(screen.queryByText('Searching')).toBeNull();
  expect(shell.requestsOf(LIST).at(-1)).toEqual(FIRST_PAGE);
});

test('workspaces_019_its_rows_take_the_place_of_every_row_that_showed_those_that_load_more_added_among_them', async () => {
  const shell = shellReplying(
    workspacesPage(SECOND, ACME),
    workspacesRead(SIDE_PROJECT),
    workspacesRead(ACME_LABS),
  );
  await drawControl(shell);
  await openSwitcher();
  await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);

  await act(() => shell.frame(membershipCreated(ACME_LABS.id)));

  expect(await rowsShown(1)).toEqual(['acme labs']);
  expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
});

test('workspaces_019_the_answer_of_a_search_sent_before_that_read_is_dropped', async () => {
  const shell = await switcherOfTwo({ kind: 'waits' });
  await changeTheSearch((person) => person.type(field(), 'a'));
  expect(shell.requestsOf(LIST)).toHaveLength(2);

  await act(() => shell.frame(streamClosed('access_changed')));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(3));
  await act(async () => shell.answerNewestWaiting(LIST, workspacesRead(ACME_LABS)));
  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));

  expect(await rowsShown(1)).toEqual(['acme labs']);
  expect(screen.queryByText('Searching')).toBeNull();
});

test('workspaces_019_where_that_read_fails_of_any_kind_the_rows_that_showed_stay', async () => {
  const shell = await switcherOfTwo();

  for (const [index, failure] of FAILURES.entries()) {
    shell.replies(LIST, failure);
    await act(() => shell.frame(streamClosed('access_changed')));
    await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(index + 2));
    await act(async () => undefined);

    expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
    expect(screen.queryByText("Couldn't load your workspaces")).toBeNull();
  }
});

test('workspaces_019_where_that_read_fails_while_load_more_read_load_more_takes_a_press_again', async () => {
  const shell = shellReplying(workspacesPage(SECOND, ACME), { kind: 'waits' });
  await drawControl(shell);
  await openSwitcher();
  await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));

  await act(() => shell.frame(streamClosed('access_changed')));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(3));
  await act(async () => shell.answerNewestWaiting(LIST, { kind: 'no_answer' }));

  const loadMore = await screen.findByRole('button', { name: 'Load more' });
  expect(loadMore.hasAttribute('disabled') || loadMore.getAttribute('aria-disabled') === 'true').toBe(false);
  expect(await rowsShown(1)).toEqual(['Acme']);
  shell.replies(LIST, workspacesRead(SIDE_PROJECT));
  await userEvent.click(loadMore);
  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
  expect(shell.requestsOf(LIST).at(-1)).toEqual(NEXT_PAGE);
});

test('workspaces_019_where_that_read_fails_load_more_pressed_after_it_adds_the_next_pages_rows', async () => {
  const shell = shellReplying(
    workspacesPage(SECOND, ACME),
    { kind: 'no_answer' },
    workspacesRead(SIDE_PROJECT),
  );
  await drawControl(shell);
  await openSwitcher();
  expect(await rowsShown(1)).toEqual(['Acme']);
  await act(() => shell.frame(streamClosed('access_changed')));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));
  await act(async () => undefined);

  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
  expect(screen.queryByRole('button', { name: 'Loading' })).toBeNull();
  expect(shell.requestsOf(LIST).at(-1)).toEqual(NEXT_PAGE);
});

test('workspaces_019_where_that_read_fails_after_a_next_page_failed_couldnt_load_more_stays_under_the_rows_and_its_try_again_adds_the_next_pages_rows', async () => {
  const shell = shellReplying(workspacesPage(SECOND, ACME), { kind: 'no_answer' });
  await drawControl(shell);
  await openSwitcher();
  await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
  expect(await screen.findByText("Couldn't load more.")).toBeDefined();

  await act(() => shell.frame(streamClosed('access_changed')));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(3));
  await act(async () => undefined);

  expect(screen.getByText("Couldn't load more.")).toBeDefined();
  expect(await rowsShown(1)).toEqual(['Acme']);
  shell.replies(LIST, workspacesRead(SIDE_PROJECT));
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
  expect(shell.requestsOf(LIST).at(-1)).toEqual(NEXT_PAGE);
});

test('workspaces_019_where_that_read_fails_where_no_rows_showed_the_list_shows_the_note', async () => {
  const shell = shellReplying({ kind: 'waits' });
  await drawControl(shell);
  await openSwitcher();

  await act(() => shell.frame(streamClosed('access_changed')));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));
  await act(async () => shell.answerNewestWaiting(LIST, { kind: 'no_answer' }));

  expect(await screen.findByText("Couldn't load your workspaces")).toBeDefined();
});

test('workspaces_019_where_that_read_fails_after_an_answer_that_held_no_workspace_the_list_shows_the_note', async () => {
  const failed: Reply = { kind: 'no_answer' };
  const shell = shellReplying(workspacesRead(), failed, workspacesRead(), failed);
  await drawControl(shell);
  await openSwitcher();
  expect(await screen.findByText("You're not in a workspace")).toBeDefined();

  await act(() => shell.frame(streamClosed('access_changed')));

  expect(await screen.findByText("Couldn't load your workspaces")).toBeDefined();
  expect(screen.queryByText("You're not in a workspace")).toBeNull();
  field().focus();
  await changeTheSearch((person) => person.paste('zoe'));
  expect(await screen.findByText('No workspaces match “zoe”')).toBeDefined();
  await act(() => shell.frame(streamClosed('access_changed')));
  expect(await screen.findByText("Couldn't load your workspaces")).toBeDefined();
  expect(screen.queryByText('No workspaces match “zoe”')).toBeNull();
  expect(shell.requestsOf(LIST)).toHaveLength(4);
});

test('workspaces_019_a_frame_once_the_switcher_closed_reads_nothing', async () => {
  const shell = await switcherOfTwo();
  await userEvent.keyboard('{Escape}');
  await focusComesBack();

  for (const frame of FRAMES) {
    await act(() => shell.frame(frame));
  }
  await settled();

  expect(shell.requestsOf(LIST)).toHaveLength(1);
});

test('workspaces_019_stream_closed_of_another_reason_and_a_replay_that_wasnt_cut_short_read_nothing', async () => {
  const shell = await switcherOfTwo();
  const others: readonly CloseReason[] = ['session_ended', 'lagging', 'shutdown', 'interrupted'];

  for (const reason of others) {
    await act(() => shell.frame(streamClosed(reason)));
  }
  await act(() => shell.frame(opened(false)));
  await act(async () => undefined);

  expect(shell.requestsOf(LIST)).toHaveLength(1);
});
