import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { moveClock } from '../../tests/window/clock';
import { focusByKeyboard, pressByKey } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  answerButton,
  bell,
  bellDrawn,
  HOLDINGS,
  inDays,
  invitationFrame,
  joinedFrame,
  opensTheBell,
  pageOf,
  popover,
  popoverOf,
  RECEIVED,
  TO_NORTHWIND,
  workspacesNow,
} from '../../tests/window/invitations';
import { changeTheSearch, FAILURES, SECOND } from '../../tests/window/list';
import { expectInOrder, expectRightUnder, expectStillBars, tooltip } from '../../tests/window/page';
import { opened } from '../../tests/window/start';
import { reduceMotion } from '../../tests/window/system';
import { sends } from '../../tests/window/table';

/** The read of a page of the person's invitations, with `asked` in its query. */
const pageAsked = (asked: object = {}) => ({ operation: RECEIVED, query: { limit: 50, ...asked } });

/** The words that a screen reader hears with the button `button`, which say what it answers. */
const describing = (button: HTMLElement): string | null | undefined =>
  document.getElementById(button.getAttribute('aria-describedby') ?? '')?.textContent;

/** What the bell shows on its icon, or `null` where it shows nothing. */
const badge = (): string | null => bell().textContent || null;

test('invitations_023_the_bell_shows_and_says_how_many_invitations_wait', async () => {
  const shell = await bellDrawn(pageOf(null, HOLDINGS, TO_NORTHWIND));

  expect([bell().getAttribute('aria-label'), badge()]).toEqual(['Notifications, 2 waiting', '2']);
  expect(bell().getAttribute('aria-haspopup')).toBe('dialog');
  expect(shell.requestsOf(RECEIVED)).toEqual([pageAsked()]);
  await focusByKeyboard(bell());
  expect(tooltip()).toBe('Notifications, 2 waiting');
});

test('invitations_023_where_the_first_page_has_a_next_one_there_are_more_and_where_none_waits_the_bell_has_no_count', async () => {
  const shell = await bellDrawn(pageOf(SECOND, HOLDINGS, TO_NORTHWIND));
  expect([bell().getAttribute('aria-label'), badge()]).toEqual(['Notifications, 2+ waiting', '2+']);
  shell.replies(RECEIVED, pageOf(null));

  await sends(shell, opened(true));

  expect([bell().getAttribute('aria-label'), badge()]).toEqual(['Notifications', null]);
});

test('invitations_024_the_bell_counts_again_as_an_invitation_comes_or_goes_and_as_the_person_joins_a_workspace', async () => {
  const shell = await bellDrawn(pageOf(null));
  for (const [frame, left] of [
    [invitationFrame('invitation.received', HOLDINGS), [HOLDINGS]],
    [invitationFrame('invitation.withdrawn', HOLDINGS), []],
    [invitationFrame('invitation.received', HOLDINGS), [HOLDINGS, TO_NORTHWIND]],
    [invitationFrame('invitation.turned_down', HOLDINGS), [TO_NORTHWIND]],
    [joinedFrame(), []],
  ] as const) {
    shell.replies(RECEIVED, pageOf(null, ...left));
    await sends(shell, frame);
    expect(badge()).toBe(left.length === 0 ? null : String(left.length));
  }
  const reads = shell.requestsOf(RECEIVED).length;

  await sends(shell, opened(false));

  expect(shell.requestsOf(RECEIVED)).toHaveLength(reads);
});

test('invitations_025_the_popover_shows_a_row_of_each_with_its_workspace_who_invited_as_what_and_until_when', async () => {
  await popoverOf([
    HOLDINGS,
    { ...TO_NORTHWIND, inviter_name: null },
    {
      ...HOLDINGS,
      id: '7c6d5e4f-8091-4a2b-9c3d-4e5f60718293',
      workspace_name: 'Past',
      expires_at: inDays(-1),
    },
  ]);

  const rows = screen.getAllByRole('button', { name: 'Accept' }).map((accept) => describing(accept));
  expect(rows).toEqual([
    'Acme HoldingsAdam Admin invited you as a member. Expires in 6 days.',
    'NorthwindSomeone invited you as an admin. Expires in 2 days.',
    'PastAdam Admin invited you as a member.',
  ]);
  // Each after its workspace's tile, which shows the first letter of the name.
  const whole = screen.getAllByRole('listitem').map((row) => row.textContent);
  expect(whole.map((words) => /^(.)(Acme|North|Past)/.exec(words ?? '')?.[1])).toEqual(['A', 'N', 'P']);
  const headings = within(popover() as HTMLElement).getAllByRole('heading');
  expect(headings.map((heading) => heading.textContent)).toEqual(['Notifications']);
  const accept = answerButton('Accept', 'Northwind');
  expect(describing(answerButton('Decline', 'Northwind'))).toBe(describing(accept));
  expect(screen.queryByRole('searchbox')).toBeNull();
});

test('invitations_025_the_popover_opens_over_the_page_counts_again_and_esc_closes_it_with_focus_on_the_bell', async () => {
  // The count's read as the popover opens comes before the list's.
  const shell = await bellDrawn(pageOf(null), pageOf(null, HOLDINGS), pageOf(null));
  expect(bell().getAttribute('aria-expanded')).toBe('false');

  await opensTheBell();

  await screen.findByText('Nothing is waiting for you.');
  expect(bell().getAttribute('aria-expanded')).toBe('true');
  await waitFor(() => expect(badge()).toBe('1'));
  expect(shell.requestsOf(RECEIVED)).toHaveLength(3);
  await userEvent.keyboard('{Escape}');

  await waitFor(() => expect(popover()).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(bell()));
  expect(shell.requestsOf(RECEIVED)).toHaveLength(3);
});

test('invitations_025_focus_starts_on_the_first_rows_accept_or_on_the_search_field_where_there_is_one', async () => {
  await popoverOf([HOLDINGS, TO_NORTHWIND]);
  await waitFor(() => expect(document.activeElement).toBe(answerButton('Accept', 'Acme Holdings')));
  undrawAndRemoveStandInShell();

  await bellDrawn(pageOf(SECOND, HOLDINGS));
  await opensTheBell();

  const field = await screen.findByRole('searchbox', { name: 'Search invitations by workspace' });
  await waitFor(() => expect(document.activeElement).toBe(field));
});

test('invitations_026_while_they_are_read_bars_stand_under_the_heading_and_a_failure_of_each_kind_shows_the_note', async () => {
  for (const failure of FAILURES) {
    const shell = await bellDrawn(pageOf(null), { kind: 'waits' });
    await opensTheBell();
    expectStillBars(popover() as HTMLElement);
    const first = popover()?.querySelector('.skeleton') as Element;
    expectInOrder(screen.getByRole('heading', { name: 'Notifications' }), first);
    expect(within(popover() as HTMLElement).queryByRole('button')).toBeNull();

    await act(async () => {
      shell.answerWaiting(RECEIVED, failure);
      shell.answerWaiting(RECEIVED, failure);
    });
    expect(await screen.findByText("Couldn't load your invitations")).toBeDefined();
    shell.replies(RECEIVED, pageOf(null, HOLDINGS));
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(workspacesNow()).toEqual(['Acme Holdings']));
    undrawAndRemoveStandInShell();
  }
});

test('invitations_026_the_focus_of_try_again_goes_to_the_one_that_shows_again_and_then_to_the_first_row', async () => {
  const shell = await bellDrawn(pageOf(null), INTERNAL_ERROR);
  await opensTheBell();
  for (const [answer, taker] of [
    [INTERNAL_ERROR, () => screen.getByRole('button', { name: 'Try again' })],
    [pageOf(null, HOLDINGS), () => answerButton('Accept', 'Acme Holdings')],
  ] as const) {
    shell.replies(RECEIVED, { kind: 'waits' });
    await pressByKey(await screen.findByRole('button', { name: 'Try again' }));
    // While the list is read, no control of the popover has the focus, such as the one that closes it.
    expect(document.activeElement).toBe(popover());

    await act(async () => shell.answerWaiting(RECEIVED, answer));

    expect(document.activeElement).toBe(taker());
  }
});

test('invitations_026_where_the_list_that_try_again_read_holds_none_the_popover_keeps_the_focus_as_one_comes', async () => {
  const shell = await bellDrawn(INTERNAL_ERROR);
  await opensTheBell();
  const again = await screen.findByRole('button', { name: 'Try again' });
  shell.replies(RECEIVED, pageOf(null));
  await pressByKey(again);
  await screen.findByText('Nothing is waiting for you.');
  shell.replies(RECEIVED, pageOf(null, HOLDINGS));

  await sends(shell, invitationFrame('invitation.received', HOLDINGS));

  expect([workspacesNow(), document.activeElement]).toEqual([['Acme Holdings'], popover()]);
});

test('invitations_026_a_list_of_more_than_a_page_has_a_search_over_it_and_load_more_under_it', async () => {
  const third = { ...HOLDINGS, id: '7c6d5e4f-8091-4a2b-9c3d-4e5f60718293', workspace_name: 'Side Project' };
  const first = pageOf(SECOND, HOLDINGS);
  const shell = await bellDrawn(first, first, first, pageOf(null, TO_NORTHWIND, third), pageOf(null));
  await opensTheBell();
  const more = await screen.findByRole('button', { name: 'Load more' });
  expectInOrder(screen.getByRole('searchbox'), screen.getByRole('listitem'), more);
  await userEvent.click(more);
  await waitFor(() => expect(workspacesNow()).toEqual(['Acme Holdings', 'Northwind', 'Side Project']));
  expect(shell.requestsOf(RECEIVED).at(-1)).toEqual(pageAsked({ cursor: SECOND }));
  expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  await waitFor(() => expect(document.activeElement?.textContent).toContain('Northwind'));
  const field = screen.getByRole('searchbox', {
    name: 'Search invitations by workspace',
  }) as HTMLInputElement;

  await changeTheSearch((person) => person.type(field, 'zoe'));

  expect(await screen.findByText('No invitations match “zoe”')).toBeDefined();
  expect(shell.requestsOf(RECEIVED).at(-1)).toEqual(pageAsked({ search: 'zoe' }));
  expect(screen.queryByText('Nothing is waiting for you.')).toBeNull();
  shell.replies(RECEIVED, pageOf(null, HOLDINGS));
  await userEvent.click(screen.getByText('Clear search', { selector: 'button' }));
  expect([field.value, document.activeElement]).toEqual(['', field]);
  await waitFor(() => expect(workspacesNow()).toEqual(['Acme Holdings']));
});

test('invitations_025_esc_in_the_search_field_empties_it_while_it_holds_words_and_closes_the_popover_then', async () => {
  const first = pageOf(SECOND, HOLDINGS);
  await bellDrawn(first, first, first, pageOf(null), first);
  const popover = await opensTheBell();
  const field = (await screen.findByRole('searchbox')) as HTMLInputElement;
  await changeTheSearch((person) => person.type(field, 'zoe'));

  await userEvent.keyboard('{Escape}');

  expect([field.value, screen.queryByRole('dialog')]).toEqual(['', popover]);
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

test('invitations_026_a_page_with_no_row_and_a_next_one_says_neither_that_none_waits_nor_that_none_matches', async () => {
  const shell = await bellDrawn(pageOf(SECOND));
  await opensTheBell();
  const field = await screen.findByPlaceholderText('Search by workspace');
  expect(screen.queryByText('Nothing is waiting for you.')).toBeNull();
  expect(screen.getByRole('button', { name: 'Load more' })).toBeDefined();
  shell.replies(RECEIVED, pageOf(SECOND));

  await changeTheSearch((person) => person.type(field, 'zoe'));

  expectRightUnder(
    screen.getByText('Searching').closest('[role="status"]') as Element,
    field.closest('.search-field') as Element,
  );
  await waitFor(() => expect(shell.requestsOf(RECEIVED).at(-1)).toEqual(pageAsked({ search: 'zoe' })));
  await settled();
  expect(screen.queryByText('No invitations match “zoe”')).toBeNull();
});

test('invitations_026_while_a_search_that_failed_is_read_again_bars_stand_in_the_place_of_the_field_too', async () => {
  const shell = await bellDrawn(pageOf(SECOND, HOLDINGS));
  await opensTheBell();
  const field = await screen.findByRole('searchbox', { name: 'Search invitations by workspace' });
  shell.replies(RECEIVED, INTERNAL_ERROR, { kind: 'waits' });
  await changeTheSearch((person) => person.type(field, 'zoe'));

  await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));

  expectStillBars(popover() as HTMLElement);
  expect(screen.queryByRole('searchbox')).toBeNull();
});

test('invitations_026_the_focus_of_load_more_goes_to_the_last_row_where_the_page_adds_none', async () => {
  const shell = await bellDrawn(pageOf(SECOND, HOLDINGS));
  await opensTheBell();
  const more = await screen.findByRole('button', { name: 'Load more' });
  shell.replies(RECEIVED, pageOf(null));

  await userEvent.click(more);

  await waitFor(() => expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull());
  expect(document.activeElement).toBe(screen.getAllByRole('listitem')[0]);
});

test('invitations_027_one_that_comes_or_changes_has_the_first_page_read_again_and_the_new_row_comes', async () => {
  const shell = await popoverOf([HOLDINGS]);
  shell.replies(RECEIVED, pageOf(null, TO_NORTHWIND, HOLDINGS));
  vi.useFakeTimers();

  await sends(shell, invitationFrame('invitation.received', TO_NORTHWIND));

  expect(workspacesNow()).toEqual(['Northwind', 'Acme Holdings']);
  const moves = () => screen.getAllByRole('listitem').map((row) => row.className.includes('motion-row-in'));
  expect(moves()).toEqual([true, false]);
  moveClock(400);
  expect(moves()).toEqual([false, false]);
  shell.replies(RECEIVED, pageOf(null, TO_NORTHWIND, { ...HOLDINGS, role: 'admin' }));
  await sends(shell, invitationFrame('invitation.revised', HOLDINGS));

  expect(screen.getByText(/Adam Admin invited you as an admin/)).toBeDefined();
});

test('invitations_027_the_row_of_one_that_was_withdrawn_or_turned_down_elsewhere_goes_with_no_read_of_the_list', async () => {
  const shell = await popoverOf([HOLDINGS, TO_NORTHWIND]);
  vi.useFakeTimers();

  await sends(shell, invitationFrame('invitation.withdrawn', HOLDINGS));
  expect(screen.getAllByRole('listitem')[0]?.className).toContain('motion-row-out');
  moveClock(400);
  expect(workspacesNow()).toEqual(['Northwind']);
  // And of one that no row shows, nothing goes.
  await sends(shell, invitationFrame('invitation.withdrawn', HOLDINGS));
  expect(workspacesNow()).toEqual(['Northwind']);
  await sends(shell, invitationFrame('invitation.turned_down', TO_NORTHWIND));
  moveClock(400);

  expect(screen.getByText('Nothing is waiting for you.')).toBeDefined();
});

test('invitations_027_as_another_device_joins_a_workspace_and_where_the_replay_was_cut_short_the_list_is_read_again', async () => {
  const shell = await popoverOf([HOLDINGS, TO_NORTHWIND]);
  reduceMotion();
  shell.replies(RECEIVED, pageOf(null, HOLDINGS));
  await sends(shell, joinedFrame());
  expect(workspacesNow()).toEqual(['Acme Holdings']);
  shell.replies(RECEIVED, pageOf(null, TO_NORTHWIND));

  await sends(shell, opened(false));
  expect(workspacesNow()).toEqual(['Acme Holdings']);
  await sends(shell, opened(true));

  expect(workspacesNow()).toEqual(['Northwind']);
});

test('invitations_025_the_words_stand_over_the_buttons_of_a_row', async () => {
  await popoverOf([HOLDINGS]);

  expectRightUnder(answerButton('Accept', 'Acme Holdings'), screen.getByText(/invited you as a member/));
});

test('invitations_025_focus_that_goes_elsewhere_while_the_list_is_read_closes_the_popover', async () => {
  await bellDrawn(pageOf(null), { kind: 'waits' });
  await opensTheBell();

  act(() => screen.getByText('Elsewhere', { selector: 'button' }).focus());

  await waitFor(() => expect(popover()).toBeNull());
});

test('invitations_027_a_row_moves_by_its_own_height', async () => {
  const shell = await popoverOf([HOLDINGS]);
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(92);

  await sends(shell, invitationFrame('invitation.withdrawn', HOLDINGS));

  const row = screen.getAllByRole('listitem')[0] as HTMLElement;
  expect(row.style.getPropertyValue('--motion-row-height')).toBe('92px');
  vi.restoreAllMocks();
});
