import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { moveClock } from '../../tests/window/clock';
import { expectTheNextTryAgainToTakeFocus } from '../../tests/window/controls';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  acmeAs,
  actionsButtonOf,
  emailsShown,
  field,
  INVITATION,
  INVITATIONS,
  INVITEE,
  inDays,
  invitationFrame,
  invitationRead,
  invitationsOf,
  pageOf,
  roleButtonOf,
  rowOf,
  rowsShown,
  SAM,
  searchFor,
  tabDrawn,
  ZOE,
} from '../../tests/window/invitations';
import { FAILURES, SECOND } from '../../tests/window/list';
import { ADAM, MEMBER, memberFrame, memberRead, NO_SUCH as NO_MEMBER } from '../../tests/window/members';
import {
  expectInOrder,
  expectNoBars,
  expectRightBeside,
  expectRightUnder,
  expectStillBars,
} from '../../tests/window/page';
import { AVATAR_PATH } from '../../tests/window/pictures';
import { reduceMotion } from '../../tests/window/system';
import { columnsOf, focusRowOfBars, sends, wordsIn } from '../../tests/window/table';
import { ACME } from '../../tests/window/workspaces';

/** The headers of the table's columns. */
const COLUMNS = ['Email', 'Role', 'Invited by', 'Expires', 'Actions'];

/** The read of a page of the invitations of Acme, with `asked` in its query. */
const pageAsked = (asked: object = {}) => ({
  operation: INVITATIONS,
  path: { workspace_id: ACME.id },
  query: { limit: 50, ...asked },
});

test('invitations_004_the_tab_shows_a_row_of_each_invitation_in_the_answers_order', async () => {
  const shell = await invitationsOf([ZOE, INVITEE]);

  await waitFor(() =>
    expect(wordsIn('Invitations').map((row) => row.slice(0, 4))).toEqual([
      ['zoe@example.com', 'Member', 'Adam Admin', 'in 6 days'],
      ['invitee@example.com', 'Admin', 'Olivia Owner', 'in 2 days'],
    ]),
  );
  const table = screen.getByRole('grid', { name: 'Invitations' });
  expect(columnsOf(table)).toEqual(COLUMNS);
  expect(within(table).getByText('Actions').className).toBe('sr-only');
  expect(shell.requestsOf(INVITATIONS)).toEqual([pageAsked(), pageAsked()]);
});

test('invitations_005_who_left_or_whose_account_is_gone_is_someone_who_left_and_each_inviter_is_read_once', async () => {
  const shell = await tabDrawn({}, { kind: 'waits' });
  shell.replies(MEMBER, NO_MEMBER);
  const nobodys = { ...INVITEE, inviter_id: null };
  const inCapitals = { ...SAM, inviter_id: ADAM.user_id.toUpperCase() };

  await act(async () => shell.answerNewestWaiting(INVITATIONS, pageOf(null, ZOE, nobodys, inCapitals)));

  await rowsShown(3);
  await waitFor(() =>
    expect(wordsIn('Invitations').map((row) => row[2])).toEqual(Array(3).fill('Someone who left')),
  );
  expect(shell.requestsOf(MEMBER)).toHaveLength(1);
});

test('invitations_005_the_row_asks_for_the_picture_of_who_invited', async () => {
  const shell = await tabDrawn({}, { kind: 'waits' });
  shell.answer('picture', () => Promise.reject({ kind: 'no_answer' }));
  shell.replies(MEMBER, memberRead(ADAM, { avatar_url: AVATAR_PATH }));

  await act(async () => shell.answerNewestWaiting(INVITATIONS, pageOf(null, ZOE)));

  await emailsShown(1);
  await waitFor(() => expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }]));
});

test('invitations_005_a_bar_stands_while_an_inviter_is_read_and_nothing_where_the_read_fails', async () => {
  const shell = await tabDrawn({}, { kind: 'waits' });
  shell.replies(MEMBER, { kind: 'waits' });
  await act(async () => shell.answerNewestWaiting(INVITATIONS, pageOf(null, ZOE)));
  await emailsShown(1);
  expectStillBars(rowOf(ZOE));

  await act(async () => shell.answerWaiting(MEMBER, INTERNAL_ERROR));

  expectNoBars(rowOf(ZOE));
  expect(wordsIn('Invitations')[0]?.[2]).toBe('');
});

test('invitations_006_how_far_off_the_end_is_changes_as_time_passes_until_it_says_expired_with_no_request', async () => {
  const shell = await invitationsOf([ZOE]);
  vi.useFakeTimers();
  const soon = new Date(Date.now() + 150_000).toISOString();
  shell.replies(INVITATION, invitationRead(ZOE, { expires_at: soon }));
  await sends(shell, invitationFrame('invitation.updated', ZOE));
  const requests = shell.sent.length;
  const end = (): string | undefined => wordsIn('Invitations')[0]?.[3];
  expect(end()).toBe('in 3 minutes');

  moveClock(60_000);
  expect(end()).toBe('in 2 minutes');
  moveClock(89_999);
  expect(end()).toBe('in 1 minute');
  moveClock(1);

  expect(end()).toBe('Expired');
  expect(shell.sent).toHaveLength(requests);
});

test('invitations_006_a_row_has_one_clock_until_its_end_has_passed_and_none_after_it', async () => {
  const shell = await invitationsOf([ZOE]);
  vi.useFakeTimers();
  const shows = async (expiresAt: string): Promise<number> => {
    shell.replies(INVITATION, invitationRead(ZOE, { expires_at: expiresAt }));
    await sends(shell, invitationFrame('invitation.updated', ZOE));
    return vi.getTimerCount();
  };

  const ended = await shows(inDays(-1));

  expect([await shows(inDays(3.9)), await shows(inDays(2.9))]).toEqual([ended + 1, ended + 1]);
  expect(await shows(inDays(-2))).toBe(ended);
});

test('invitations_006_one_whose_end_has_passed_says_expired_and_can_still_be_given_a_role_sent_again_and_cancelled', async () => {
  await invitationsOf([{ ...ZOE, expires_at: inDays(-1) }, INVITEE]);

  expect(wordsIn('Invitations').map((row) => row[3])).toEqual(['Expired', 'in 2 days']);
  await userEvent.click(roleButtonOf(ZOE) as HTMLElement);
  expect(await screen.findByRole('menuitemradio', { name: 'Admin' })).toBeDefined();
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  await userEvent.click(actionsButtonOf(ZOE) as HTMLElement);
  expect(await screen.findByRole('menuitem', { name: 'Send again' })).toBeDefined();
  expect(screen.getByRole('menuitem', { name: 'Cancel invitation' })).toBeDefined();
});

test('invitations_007_while_the_first_page_is_read_bars_stand_in_the_tab_and_nothing_in_it_can_be_pressed', async () => {
  const shell = await tabDrawn({}, { kind: 'waits' });

  const grid = screen.getByRole('grid', { name: 'Invitations, loading' });
  expect(columnsOf(grid)).toEqual(COLUMNS);
  const headers = within(grid).getAllByRole('rowheader');
  expect(headers.map((header) => header.textContent)).toEqual(['Loading', 'Loading', 'Loading']);
  expectStillBars(screen.getByRole('tabpanel'));
  // Over the table, one bar in the place of the search field.
  const bars = [...screen.getByRole('tabpanel').querySelectorAll('.skeleton')];
  expect(bars.filter((bar) => !grid.contains(bar))).toHaveLength(1);
  expectInOrder(bars[0] as Element, grid);
  expect(within(screen.getByRole('tabpanel')).queryByRole('button')).toBeNull();
  expect(screen.queryByRole('searchbox')).toBeNull();

  await act(async () => shell.answerNewestWaiting(INVITATIONS, pageOf(null, ZOE)));
  expect(await emailsShown(1)).toEqual(['zoe@example.com']);
  expectNoBars(screen.getByRole('tabpanel').querySelector('.motion-fade-in') as Element);
});

test('invitations_007_a_failure_of_each_kind_shows_the_note_whose_try_again_reads_the_first_page_again', async () => {
  for (const failure of FAILURES) {
    const shell = await tabDrawn({}, failure);
    const note = await screen.findByText("Couldn't load the invitations");
    expectInOrder(field(), note);
    shell.replies(INVITATIONS, pageOf(null, ZOE));

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await emailsShown(1)).toEqual(['zoe@example.com']);
    undrawAndRemoveStandInShell();
  }
});

test('invitations_007_the_focus_of_try_again_goes_to_the_one_that_shows_again_and_then_to_the_search_field', async () => {
  const shell = await tabDrawn({}, INTERNAL_ERROR);
  await expectTheNextTryAgainToTakeFocus();
  shell.replies(INVITATIONS, pageOf(null, ZOE));

  await userEvent.keyboard('{Enter}');

  await emailsShown(1);
  expect(document.activeElement).toBe(field());
});

test('invitations_008_load_more_adds_the_next_page_and_focus_goes_to_its_first_row', async () => {
  const shell = await tabDrawn({}, pageOf(SECOND, ZOE), pageOf(null, INVITEE, SAM));
  await emailsShown(1);
  const more = screen.getByRole('button', { name: 'Load more' });
  expectInOrder(rowOf(ZOE), more);
  act(() => more.focus());

  await userEvent.keyboard('{Enter}');

  expect(await emailsShown(3)).toEqual(['zoe@example.com', 'invitee@example.com', 'sam@example.com']);
  expect(shell.requestsOf(INVITATIONS).at(-1)).toEqual(pageAsked({ cursor: SECOND }));
  await waitFor(() => expect(document.activeElement).toBe(rowOf(INVITEE)));
  expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
});

test('invitations_008_the_next_page_of_a_search_is_read_with_it', async () => {
  const shell = await invitationsOf([ZOE], pageOf(SECOND, ZOE), pageOf(null, INVITEE));
  await searchFor('example');
  await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));

  await emailsShown(2);
  expect(shell.requestsOf(INVITATIONS).at(-1)).toEqual(pageAsked({ search: 'example', cursor: SECOND }));
});

test('invitations_008_searching_stands_beside_the_field_while_the_search_is_read', async () => {
  const shell = await invitationsOf([ZOE], { kind: 'waits' });
  expect(field().placeholder).toBe('Search invitations');

  await searchFor('sam');

  expectRightBeside(
    field().closest('.search-field') as Element,
    screen.getByText('Searching').closest('[role="status"]') as Element,
  );
  await act(async () => shell.answerWaiting(INVITATIONS, pageOf(null, SAM)));
  expect(await emailsShown(1)).toEqual(['sam@example.com']);
  expect(screen.queryByText('Searching')).toBeNull();
});

test('shell_161_where_the_last_row_goes_over_a_foot_the_focus_goes_to_the_table', async () => {
  for (const holds of [() => rowOf(ZOE), () => roleButtonOf(ZOE)]) {
    const shell = await tabDrawn({}, pageOf(SECOND, ZOE));
    await emailsShown(1);
    reduceMotion();
    act(() => holds()?.focus());
    expect(document.activeElement).toBe(holds());

    await sends(shell, invitationFrame('invitation.cancelled', ZOE));

    expect(screen.getByRole('button', { name: 'Load more' })).toBeDefined();
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('grid', { name: 'Invitations' })),
    );
    undrawAndRemoveStandInShell();
  }
});

test('invitations_008_a_page_with_no_row_and_a_next_one_has_load_more_under_it', async () => {
  const shell = await tabDrawn({}, pageOf(SECOND), pageOf(null, SAM));

  await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));

  expect(await emailsShown(1)).toEqual(['sam@example.com']);
  expect(shell.requestsOf(INVITATIONS).at(-1)).toEqual(pageAsked({ cursor: SECOND }));
});

test('invitations_008_a_search_reads_the_first_page_with_it_and_one_that_finds_none_says_so', async () => {
  const shell = await invitationsOf([ZOE, INVITEE], pageOf(null), pageOf(null, ZOE, INVITEE));

  await searchFor('olga');

  const none = await screen.findByText('No invitations match “olga”');
  expect(none.closest('[role="status"]')).not.toBeNull();
  expect(shell.requestsOf(INVITATIONS).at(-1)).toEqual(pageAsked({ search: 'olga' }));
  expect(screen.queryByText('No invitations waiting')).toBeNull();

  // The search field's own button that clears it has the same name.
  await userEvent.click(screen.getByText('Clear search', { selector: 'button' }));

  expect(field().value).toBe('');
  expect(document.activeElement).toBe(field());
  expect(await emailsShown(2)).toEqual(['zoe@example.com', 'invitee@example.com']);
});

test('invitations_009_where_none_waits_the_tab_says_what_will_show_there_and_offers_to_invite', async () => {
  await tabDrawn({}, pageOf(null));

  const title = await screen.findByText('No invitations waiting');
  const line = screen.getByText('People you invite show here until they answer.');
  expectRightUnder(line, title);
  // Heard as they show, as one status.
  const heard = title.closest('[role="status"]');
  expect([heard !== null, heard?.contains(line)]).toEqual([true, true]);
  const buttons = screen.getAllByRole('button', { name: 'Invite people' });
  expect(buttons).toHaveLength(2);

  await userEvent.click(buttons[1] as HTMLElement);

  expect(await screen.findByRole('dialog', { name: 'Invite someone to Acme' })).toBeDefined();
});

test('invitations_009_the_focus_of_its_button_goes_to_the_search_field_as_an_invitation_comes', async () => {
  const shell = await tabDrawn({}, pageOf(null));
  await screen.findByText('No invitations waiting');
  act(() => screen.getAllByRole('button', { name: 'Invite people' })[1]?.focus());
  shell.replies(INVITATION, invitationRead(ZOE));

  await sends(shell, invitationFrame('invitation.created', ZOE));

  expect(await emailsShown(1)).toEqual(['zoe@example.com']);
  expect(document.activeElement).toBe(field());
});

test('invitations_009_the_focus_of_its_button_goes_to_the_try_again_of_a_note_that_takes_its_place', async () => {
  const shell = await tabDrawn({}, pageOf(null));
  await screen.findByText('No invitations waiting');
  act(() => screen.getAllByRole('button', { name: 'Invite people' })[1]?.focus());
  shell.replies(INVITATIONS, INTERNAL_ERROR);

  await sends(shell, memberFrame('member.joined', ADAM));

  const again = await screen.findByRole('button', { name: 'Try again' });
  await waitFor(() => expect(document.activeElement).toBe(again));
});

test('invitations_009_who_may_invite_nobody_reads_the_title_alone', async () => {
  await tabDrawn({ workspace: acmeAs('member') }, pageOf(null));

  expect(await screen.findByText('No invitations waiting')).toBeDefined();
  expect(screen.queryByText('People you invite show here until they answer.')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Invite people' })).toBeNull();
});

test('shell_161_the_focus_of_a_row_or_of_a_button_in_it_goes_to_the_search_field_as_a_note_takes_the_rows_place', async () => {
  for (const held of [() => rowOf(ZOE), () => actionsButtonOf(ZOE)]) {
    const shell = await invitationsOf([ZOE], { kind: 'waits' });
    await searchFor('sam');
    act(() => held()?.focus());
    expect(document.activeElement).toBe(held());

    await act(async () => shell.answerWaiting(INVITATIONS, INTERNAL_ERROR));

    await screen.findByText("Couldn't load the invitations");
    await waitFor(() => expect(document.activeElement).toBe(field()));
    undrawAndRemoveStandInShell();
  }
});

test('shell_161_the_focus_of_a_row_of_the_bars_goes_to_the_search_field_as_the_list_shows_or_a_note_does', async () => {
  for (const answer of [pageOf(null, ZOE), INTERNAL_ERROR]) {
    const shell = await tabDrawn({}, { kind: 'waits' });
    // The count's read.
    await act(async () => shell.answerWaiting(INVITATIONS, pageOf(null)));
    await screen.findByRole('grid', { name: /loading$/ });
    focusRowOfBars();

    await act(async () => shell.answerWaiting(INVITATIONS, answer));

    await waitFor(() => expect(document.activeElement).toBe(field()));
    undrawAndRemoveStandInShell();
  }
});
