import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { moveClock } from '../../tests/window/clock';
import { expectWorking, pressByKey } from '../../tests/window/controls';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  ACCEPT,
  answerButton,
  bell,
  DECLINE,
  HOLDINGS,
  invitationFrame,
  NO_SUCH,
  NOTHING,
  noWorkspaceDrawn,
  opensTheBell,
  pageOf,
  RECEIVED,
  TO_NORTHWIND,
  WITH_INVITATIONS,
  workspacesNow,
} from '../../tests/window/invitations';
import { changeTheSearch, SECOND } from '../../tests/window/list';
import { expectInOrder, expectRightBeside, expectStillBars } from '../../tests/window/page';
import type { StandInShell } from '../../tests/window/shell';
import { capabilitiesReadAgain, read } from '../../tests/window/start';
import { reduceMotion } from '../../tests/window/system';
import { sends } from '../../tests/window/table';
import { workspaceRead } from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { NORTHWIND } from '../../tests/window/workspaces';
import type { Capabilities } from '../contract';

/** What a deployment offers that has invitations, and lets nobody create a workspace. */
const NO_CREATION: Capabilities = { ...WITH_INVITATIONS, features: { email: true, invitations: true } };

/** Draws the page with the invitation to Acme Holdings, and declines it, by a request whose answer waits. */
async function decliningTheOne(): Promise<StandInShell> {
  const shell = await noWorkspaceDrawn(WITH_INVITATIONS, pageOf(null, HOLDINGS));
  await waitFor(() => expect(workspacesNow()).toHaveLength(1));
  shell.replies(DECLINE, { kind: 'waits' });
  await userEvent.click(answerButton('Decline', 'Acme Holdings'));
  return shell;
}

/** The line under the page's title. */
const line = (): string | null | undefined =>
  screen.getByRole('heading', { level: 1 }).nextElementSibling?.textContent;

test('invitations_032_the_invitations_that_wait_stand_under_the_button_that_creates_a_workspace_with_no_end', async () => {
  await noWorkspaceDrawn(WITH_INVITATIONS, pageOf(null, HOLDINGS, TO_NORTHWIND));

  await waitFor(() => expect(workspacesNow()).toEqual(['Acme Holdings', 'Northwind']));
  expect(line()).toBe('Create one, or accept an invitation.');
  expectInOrder(
    screen.getByRole('button', { name: 'Create workspace' }),
    screen.getByRole('heading', { level: 2, name: 'Invitations' }),
    answerButton('Accept', 'Acme Holdings'),
  );
  const words = screen.getByText('Adam Admin invited you as a member.');
  expectRightBeside(words, answerButton('Accept', 'Acme Holdings'));
  // The page's own focus stays where it is.
  expect(document.activeElement).toBe(document.body);
  expect(screen.queryByText(/Expires/)).toBeNull();
  expect(screen.queryByRole('searchbox')).toBeNull();
});

test('invitations_032_where_nobody_may_create_one_the_line_names_the_invitation_alone', async () => {
  await noWorkspaceDrawn(NO_CREATION, pageOf(null, HOLDINGS));

  await waitFor(() => expect(line()).toBe('Accept an invitation to join one.'));
  expect(screen.queryByRole('button', { name: 'Create workspace' })).toBeNull();
});

test('invitations_032_where_none_waits_or_the_deployment_has_none_the_page_says_its_own', async () => {
  for (const [offered, says] of [
    [WITH_INVITATIONS, 'Create one to get started.'],
    [NO_CREATION, 'Ask the person who runs this to add you to a workspace.'],
  ] as const) {
    await noWorkspaceDrawn(offered, pageOf(null));
    await waitFor(() => expect(line()).toBe(says));
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
    expect(screen.queryByText('Nothing is waiting for you.')).toBeNull();
    undrawAndRemoveStandInShell();
  }
  const without = { ...WITH_INVITATIONS, features: { email: true, workspace_creation: true } };
  const shell = await noWorkspaceDrawn(without, pageOf(null, HOLDINGS));
  expect([line(), shell.requestsOf(RECEIVED)]).toEqual(['Create one to get started.', []]);
});

test('invitations_033_while_they_are_read_bars_stand_under_the_title_and_nothing_can_be_pressed', async () => {
  const shell = await noWorkspaceDrawn(WITH_INVITATIONS, { kind: 'waits' });

  const title = screen.getByRole('heading', { level: 1 });
  expectStillBars(title.parentElement as Element);
  expectInOrder(title, title.parentElement?.querySelector('.skeleton') as Element);
  // And under that of the line, those of the invitations.
  const invitations = screen.getByRole('heading', { level: 2, name: 'Invitations' });
  expectInOrder(title, invitations);
  expectStillBars(invitations.parentElement as Element);
  expect(screen.queryByRole('button', { name: 'Create workspace' })).toBeNull();
  expect(screen.queryByText('Create one to get started.')).toBeNull();
  await act(async () => shell.answerWaiting(RECEIVED, pageOf(null, HOLDINGS)));

  expect(screen.getByRole('button', { name: 'Create workspace' })).toBeDefined();
});

test('invitations_033_where_the_read_fails_the_note_stands_in_their_place_beside_what_the_page_has_of_its_own', async () => {
  const shell = await noWorkspaceDrawn(WITH_INVITATIONS, INTERNAL_ERROR);

  expect(await screen.findByText("Couldn't load your invitations")).toBeDefined();
  expect(line()).toBe('Create one to get started.');
  expect(screen.getByRole('button', { name: 'Create workspace' })).toBeDefined();
  shell.replies(RECEIVED, { kind: 'waits' });
  await pressByKey(screen.getByRole('button', { name: 'Try again' }));
  expect(document.activeElement).toBe(document.body);
  await act(async () => shell.answerWaiting(RECEIVED, pageOf(null, HOLDINGS)));

  expect(workspacesNow()).toEqual(['Acme Holdings']);
  expect(document.activeElement).toBe(answerButton('Accept', 'Acme Holdings'));
});

test('invitations_032_accept_opens_the_workspace_and_one_that_no_longer_holds_says_so_beside_its_words', async () => {
  const shell = await noWorkspaceDrawn(WITH_INVITATIONS, pageOf(null, HOLDINGS, TO_NORTHWIND));
  await waitFor(() => expect(workspacesNow()).toHaveLength(2));
  shell.replies(ACCEPT, NO_SUCH, {
    kind: 'success',
    status: 200,
    body: { workspace_id: NORTHWIND.id, role: 'admin' },
  });
  shell.replies(BY_ID, workspaceRead(NORTHWIND));
  await userEvent.click(answerButton('Accept', 'Acme Holdings'));
  const said = await screen.findByText('This invitation is no longer valid.');
  expect(within(said.closest('li') as HTMLElement).getByText('Acme Holdings')).toBeDefined();

  await userEvent.click(answerButton('Accept', 'Northwind'));

  expect(await screen.findByRole('heading', { name: 'Northwind' })).toBeDefined();
  // The button went with the page, and gave its focus to the workspace's control.
  const control = screen.getByRole('button', { name: 'Northwind, switch workspace' });
  await waitFor(() => expect(document.activeElement).toBe(control));
});

test('invitations_032_once_the_last_one_is_declined_the_page_says_its_own_again', async () => {
  const shell = await decliningTheOne();
  vi.useFakeTimers();

  await act(async () => shell.answerWaiting(DECLINE, NOTHING));
  expect(line()).toBe('Create one, or accept an invitation.');
  moveClock(400);

  expect(line()).toBe('Create one to get started.');
  expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'No workspace' }));
});

test('invitations_032_a_search_that_finds_none_says_so_on_the_page', async () => {
  const shell = await noWorkspaceDrawn(WITH_INVITATIONS, pageOf(SECOND, HOLDINGS));
  const field = await screen.findByRole('searchbox', { name: 'Search invitations by workspace' });
  shell.replies(RECEIVED, pageOf(null));

  await changeTheSearch((person) => person.type(field, 'zoe'));

  expect(await screen.findByText('No invitations match “zoe”')).toBeDefined();
  expect(line()).toBe('Create one, or accept an invitation.');
});

test('invitations_032_one_that_comes_joins_the_page_and_more_than_a_page_has_a_search_and_load_more', async () => {
  const shell = await noWorkspaceDrawn(WITH_INVITATIONS, pageOf(null));
  await waitFor(() => expect(line()).toBe('Create one to get started.'));
  shell.replies(RECEIVED, pageOf(SECOND, HOLDINGS));

  await sends(shell, invitationFrame('invitation.received', HOLDINGS));

  await waitFor(() => expect(workspacesNow()).toEqual(['Acme Holdings']));
  const field = screen.getByRole('searchbox', { name: 'Search invitations by workspace' });
  expectInOrder(screen.getByRole('heading', { level: 2 }), field, answerButton('Accept', 'Acme Holdings'));
  shell.replies(RECEIVED, pageOf(null, TO_NORTHWIND));
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
  await waitFor(() => expect(workspacesNow()).toEqual(['Acme Holdings', 'Northwind']));
  const added = screen.getAllByRole('listitem')[1] as HTMLElement;
  await waitFor(() => expect(document.activeElement).toBe(added));

  await sends(shell, invitationFrame('invitation.withdrawn', TO_NORTHWIND));

  expect(added.className).toContain('motion-row-out');
  await waitFor(() => expect(workspacesNow()).toEqual(['Acme Holdings']));
});

test('invitations_032_where_the_last_page_holds_none_either_nothing_of_them_is_left_and_the_control_takes_the_focus', async () => {
  const shell = await noWorkspaceDrawn(WITH_INVITATIONS, pageOf(SECOND, HOLDINGS));
  reduceMotion();
  shell.replies(RECEIVED, pageOf(SECOND, TO_NORTHWIND));
  const loadsMore = () => userEvent.click(screen.getByRole('button', { name: 'Load more' }));
  await screen.findByRole('button', { name: 'Load more' });
  await loadsMore();
  await waitFor(() => expect(workspacesNow()).toHaveLength(2));
  for (const gone of [HOLDINGS, TO_NORTHWIND]) {
    await sends(shell, invitationFrame('invitation.withdrawn', gone));
  }
  expect(workspacesNow()).toEqual([]);
  // One may wait on the next page still.
  expect(line()).toBe('Create one, or accept an invitation.');
  shell.replies(RECEIVED, pageOf(null));

  await loadsMore();

  await waitFor(() => expect(line()).toBe('Create one to get started.'));
  expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  expect([screen.queryByRole('searchbox'), screen.queryByRole('button', { name: 'Load more' })]).toEqual([
    null,
    null,
  ]);
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'No workspace' }));
});

test('invitations_032_while_a_search_is_typed_where_none_waits_its_field_stays', async () => {
  const shell = await noWorkspaceDrawn(WITH_INVITATIONS, pageOf(SECOND, HOLDINGS), pageOf(null));
  reduceMotion();
  const field = await screen.findByRole('searchbox');
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull());
  shell.replies(RECEIVED, { kind: 'waits' });
  await userEvent.type(field, 'n');
  const searched = { operation: RECEIVED, query: { limit: 50, search: 'n' } };
  await waitFor(() => expect(shell.requestsOf(RECEIVED).at(-1)).toEqual(searched));

  await sends(shell, invitationFrame('invitation.withdrawn', HOLDINGS));

  expect(workspacesNow()).toEqual([]);
  expect([screen.getByRole('searchbox'), document.activeElement]).toEqual([field, field]);
  // And nothing else of them, over the page's own line.
  expect(line()).toBe('Create one to get started.');
  expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  expect(screen.queryByText('Nothing is waiting for you.')).toBeNull();
});

test('invitations_024_the_bell_counts_again_once_the_person_answered_one_on_no_workspace', async () => {
  for (const [name, operation, answer] of [
    ['Accept', ACCEPT, { kind: 'refusal', status: 422, code: 'invitations.expired' }],
    ['Decline', DECLINE, NOTHING],
  ] as const) {
    const shell = await noWorkspaceDrawn(WITH_INVITATIONS, pageOf(null, HOLDINGS));
    await waitFor(() => expect(bell().getAttribute('aria-label')).toBe('Notifications, 1 waiting'));
    shell.replies(operation, answer);
    shell.replies(RECEIVED, pageOf(null));

    await userEvent.click(answerButton(name, 'Acme Holdings'));

    await waitFor(() => expect(bell().getAttribute('aria-label')).toBe('Notifications'));
    undrawAndRemoveStandInShell();
  }
});

test('invitations_032_an_answer_that_is_under_way_on_the_page_shows_behind_the_bell_too', async () => {
  await decliningTheOne();

  await opensTheBell();

  await waitFor(() => expectWorking(answerButton('Decline', 'Acme Holdings'), true));
});

test('invitations_032_where_the_deployment_has_invitations_no_more_the_focus_of_a_row_goes_to_the_control', async () => {
  const shell = await noWorkspaceDrawn(WITH_INVITATIONS, pageOf(null, HOLDINGS));
  await waitFor(() => expect(workspacesNow()).toHaveLength(1));
  act(() => answerButton('Accept', 'Acme Holdings').focus());
  shell.replies(
    'GET /v1/capabilities',
    read({ ...WITH_INVITATIONS, features: { email: true, workspace_creation: true } }),
  );

  await capabilitiesReadAgain(shell);

  expect(line()).toBe('Create one to get started.');
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'No workspace' }));
});

test('invitations_032_the_focus_of_the_search_field_goes_to_the_control_as_the_field_goes_with_the_last_one', async () => {
  const shell = await noWorkspaceDrawn(WITH_INVITATIONS, pageOf(SECOND, HOLDINGS), pageOf(null));
  reduceMotion();
  await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull());
  act(() => screen.getByRole('searchbox').focus());

  await sends(shell, invitationFrame('invitation.withdrawn', HOLDINGS));

  expect(screen.queryByRole('searchbox')).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'No workspace' }));
});

test('invitations_030_an_answer_is_said_on_the_page_and_in_the_popover_where_both_show_the_invitation', async () => {
  for (const [name, operation, answer, left] of [
    ['Decline', DECLINE, NOTHING, 0],
    ['Accept', ACCEPT, { kind: 'refusal', status: 422, code: 'invitations.expired' }, 2],
  ] as const) {
    const shell = await noWorkspaceDrawn(WITH_INVITATIONS, pageOf(null, HOLDINGS));
    await waitFor(() => expect(workspacesNow()).toHaveLength(1));
    reduceMotion();
    shell.replies(operation, { kind: 'waits' });
    await userEvent.click(answerButton(name, 'Acme Holdings'));
    await opensTheBell();
    await waitFor(() => expect(screen.getAllByText(/invited you/)).toHaveLength(2));

    await act(async () => shell.answerWaiting(operation, answer));

    expect(screen.queryAllByText(/invited you/)).toHaveLength(left);
    expect(screen.queryAllByText('This invitation is no longer valid.')).toHaveLength(left);
    undrawAndRemoveStandInShell();
  }
});
