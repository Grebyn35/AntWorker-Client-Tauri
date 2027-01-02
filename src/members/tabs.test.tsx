import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, useState } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { SECOND, THIRD } from '../../tests/window/list';
import {
  ADAM,
  acmeAs,
  actionsButtonOf,
  choose,
  choosesIn,
  field,
  MEMBER,
  MEMBERS,
  memberRead,
  membersPage,
  membersRead,
  namesShown,
  OLIVIA,
  rowOf,
  searchFor,
} from '../../tests/window/members';
import { expectInOrder, expectStillBars } from '../../tests/window/page';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { pageDrawnFor } from '../../tests/window/workspace_page';
import { useMembersPage } from './index';

/** Has the other area show its tab no more, as where the person may not open it any longer, and again. */
let hide: () => void;
let show: () => void;

/** What another area shows on the page: a tab `Notes`, which counts three, and a button that gives focus to the members' search field. */
function Notes({
  workspace,
  giveFocus,
  children,
}: Parameters<Parameters<typeof useMembersPage>[0] & object>[0]) {
  const [shows, setShows] = useState(true);
  hide = () => setShows(false);
  show = () => setShows(true);
  return children({
    tab: shows ? { words: 'Notes', count: '3', panel: <p>{`The notes of ${workspace.name}`}</p> } : null,
    action: shows ? (
      <button type="button" onClick={giveFocus}>
        To the members
      </button>
    ) : null,
  });
}

/** The button that the other area shows. */
const button = (): HTMLElement => screen.getByRole('button', { name: 'To the members' });

/** Draws the page with {@link Notes}, whose reads of the members give `replies`, in turn. */
const withNotes = (...replies: Reply[]): Promise<StandInShell> =>
  pageDrawnFor({ usePage: () => useMembersPage(Notes), list: MEMBERS }, {}, ...replies);

const tabs = (): (string | null)[] => screen.queryAllByRole('tab').map((tab) => tab.textContent);

test('members_018_the_page_shows_another_areas_tab_after_its_own_and_its_button_beside_the_title', async () => {
  await withNotes(membersRead(ADAM, OLIVIA));
  await namesShown(2);

  expect(tabs().slice(0, 2)).toEqual(['Members', 'Notes 3']);
  expect(screen.getByRole('tablist', { name: 'Members' })).toBeDefined();
  expect(screen.getByRole('tab', { name: 'Members' }).getAttribute('aria-selected')).toBe('true');
  const title = screen.getByRole('heading', { name: 'Members' });
  const button = screen.getByRole('button', { name: 'To the members' });
  expect(button.closest('header')).toBe(title.closest('header'));
  expectInOrder(title, button, screen.getByRole('tab', { name: 'Members' }), field());
  expect(screen.queryByText('The notes of Acme')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'To the members' }));
  expect(document.activeElement).toBe(field());
});

test('members_018_each_tab_shows_its_own_and_the_members_stay_as_they_were_while_the_other_shows', async () => {
  const shell = await withNotes(membersRead(ADAM, OLIVIA), membersRead(ADAM));
  await namesShown(2);
  await searchFor('adam');
  await namesShown(1);

  await userEvent.click(screen.getByRole('tab', { name: 'Notes 3' }));
  expect(screen.getByText('The notes of Acme')).toBeDefined();
  expect(screen.queryByRole('grid')).toBeNull();
  await userEvent.click(screen.getByRole('tab', { name: 'Members' }));

  expect(await namesShown(1)).toEqual(['Adam Admin']);
  expect(field().value).toBe('adam');
  expect(shell.requestsOf(MEMBERS)).toHaveLength(2);
});

test('members_018_the_role_that_the_filter_chose_stays_chosen_while_the_other_tab_shows', async () => {
  const shell = await withNotes(membersRead(ADAM, OLIVIA), membersRead(ADAM));
  await namesShown(2);
  await choose('Admin');
  await namesShown(1);

  await userEvent.click(screen.getByRole('tab', { name: 'Notes 3' }));
  await userEvent.click(screen.getByRole('tab', { name: 'Members' }));

  expect(await namesShown(1)).toEqual(['Adam Admin']);
  expect(screen.getByRole('tab', { name: 'Admin' }).getAttribute('aria-selected')).toBe('true');
  expect(shell.requestsOf(MEMBERS)).toHaveLength(2);
});

test('members_018_until_the_members_were_read_once_neither_shows_and_then_both_stay', async () => {
  const shell = await withNotes({ kind: 'waits' });
  expectStillBars(screen.getByRole('main'));
  expect([tabs(), screen.queryByRole('button')]).toEqual([[], null]);

  await act(async () => shell.answerWaiting(MEMBERS, INTERNAL_ERROR));
  expect(tabs()).toEqual(['Members', 'Notes 3', 'All', 'Owner', 'Admin', 'Member']);
  shell.replies(MEMBERS, { kind: 'waits' });
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expectStillBars(screen.getByRole('main'));
  expect(tabs()).toEqual(['Members', 'Notes 3']);
  expect(screen.getByRole('button', { name: 'To the members' })).toBeDefined();
});

test('members_019_what_takes_the_place_of_the_bars_fades_in_and_nothing_as_a_tab_is_chosen_again_or_the_tabs_come_or_go', async () => {
  const shell = await withNotes({ kind: 'waits' });
  const fades = (): boolean => field().closest('.motion-fade-in') !== null;
  await act(async () => shell.answerWaiting(MEMBERS, membersRead(ADAM, OLIVIA)));
  expect(fades()).toBe(true);

  await userEvent.click(screen.getByRole('tab', { name: 'Notes 3' }));
  await userEvent.click(screen.getByRole('tab', { name: 'Members' }));
  expect(fades()).toBe(false);
  for (const changes of [() => hide(), () => show()]) {
    act(changes);
    expect(fades()).toBe(false);
  }
});

test('members_019_what_takes_the_place_of_the_bars_fades_in_again_after_try_again', async () => {
  const shell = await withNotes(INTERNAL_ERROR, { kind: 'waits' });
  await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  expect(screen.queryByRole('searchbox')).toBeNull();

  await act(async () => shell.answerWaiting(MEMBERS, membersRead(ADAM)));

  expect(field().closest('.motion-fade-in')).not.toBeNull();
});

test('members_019_as_the_tabs_come_or_go_the_focus_of_the_lists_own_buttons_goes_on_as_the_list_says', async () => {
  const shell = await withNotes(membersPage(SECOND, ADAM), membersPage(THIRD, OLIVIA));
  await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
  await namesShown(2);
  act(() => screen.getByRole('button', { name: 'Load more' }).focus());
  act(() => hide());
  await waitFor(() => expect(document.activeElement).toBe(rowOf(OLIVIA)));
  expect(shell.requestsOf(MEMBERS)).toHaveLength(2);
  undrawAndRemoveStandInShell();

  await withNotes(INTERNAL_ERROR);
  const again = () => screen.findByRole('button', { name: 'Try again' });
  for (const changes of [() => hide(), () => show()]) {
    const before = await again();
    act(() => before.focus());

    act(changes);

    const after = await again();
    await waitFor(() => expect(document.activeElement).toBe(after));
  }
});

test('members_019_the_button_fades_in_with_what_takes_the_place_of_the_bars_and_not_where_it_comes_later', async () => {
  await withNotes(membersRead(ADAM));
  await namesShown(1);
  const holder = (): Element | null => button().closest('.motion-fade-in');
  const first = holder();
  expect(first).not.toBeNull();

  act(() => hide());
  act(() => show());

  // The same element holds it, whose motion has passed.
  expect(holder()).toBe(first);
});

test('members_018_where_the_other_tab_goes_no_tab_shows_and_its_focus_goes_to_the_search_field', async () => {
  await withNotes(membersRead(ADAM, OLIVIA));
  await namesShown(2);
  await userEvent.click(screen.getByRole('tab', { name: 'Notes 3' }));

  act(() => hide());

  expect(await namesShown(2)).toEqual(['Adam Admin', 'Olivia OwnerYou']);
  expect(screen.queryByRole('tabpanel')).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('members_019_as_the_tabs_come_or_go_the_focus_of_a_control_under_the_title_goes_to_the_search_field', async () => {
  await withNotes(membersRead(ADAM, OLIVIA));
  await namesShown(2);
  for (const changes of [() => hide(), () => show()]) {
    act(() => screen.getByRole('tab', { name: 'All' }).focus());
    expect(document.activeElement).not.toBe(field());

    act(changes);

    await waitFor(() => expect(document.activeElement).toBe(field()));
  }
});

test('members_019_where_nothing_holds_the_focus_it_stays_so_as_the_tabs_come_or_go', async () => {
  const shell = await withNotes({ kind: 'waits' });

  // The tabs come for the first time.
  await act(async () => shell.answerWaiting(MEMBERS, membersRead(ADAM)));
  expect(tabs()).toContain('Notes 3');
  await settled();
  expect(document.activeElement).toBe(document.body);

  for (const changes of [() => hide(), () => show()]) {
    act(changes);
    await settled();
    expect(document.activeElement).toBe(document.body);
  }
});

test('members_026_a_question_stays_as_the_tabs_come_and_go_and_gives_the_focus_to_the_search_field', async () => {
  const page = { usePage: () => useMembersPage(Notes), list: MEMBERS } as const;
  const shell = await pageDrawnFor(page, { workspace: acmeAs('owner') }, membersRead(ADAM, OLIVIA));
  await namesShown(2);
  shell.replies(MEMBER, memberRead(ADAM));
  await choosesIn(actionsButtonOf(ADAM), 'Remove from workspace');
  const question = await screen.findByRole('alertdialog', { name: 'Remove Adam Admin from Acme?' });

  await act(async () => hide());
  await act(async () => show());

  expect(screen.getByRole('alertdialog')).toBe(question);
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(field()));
});
