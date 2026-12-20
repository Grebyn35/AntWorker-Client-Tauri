import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { ACME, ACME_LABS, SIDE_PROJECT, workspacesRead } from '../../tests/window/frame_reads';
import { barsOf, expectAccessible, expectNoBars, expectRightUnder, moveClock } from '../../tests/window/page';
import {
  changeTheSearch,
  control,
  drawControl,
  FIRST_PAGE,
  field,
  focusComesBack,
  openSwitcher,
  personWithTimers,
  row,
  rowsShown,
  shellReplying,
} from '../../tests/window/switcher';
import { FAILURES } from '../../tests/window/workspace_again';

afterEach(undrawAndRemoveStandInShell);

test('workspaces_004_a_press_opens_the_switcher_whose_focus_starts_on_its_empty_search_field', async () => {
  const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT));
  await drawControl(shell);

  const switcher = await openSwitcher();

  expect(document.activeElement).toBe(field());
  expect(field().value).toBe('');
  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
  const label = within(switcher).getByText('Workspaces').parentElement as Element;
  expectRightUnder(label, field().closest('[data-slot="search-field"]') as Element);
  expectRightUnder(screen.getByRole('listbox', { name: 'Workspaces' }), label);
  expect(shell.requestsOf('GET /v1/workspaces')).toEqual([FIRST_PAGE]);
  expect(control().getAttribute('aria-expanded')).toBe('true');
  await expectAccessible(switcher);
});

test('workspaces_004_enter_and_space_on_the_control_open_the_switcher', async () => {
  for (const key of ['{Enter}', ' ']) {
    const shell = shellReplying(workspacesRead(ACME));
    await drawControl(shell);
    control().focus();

    await userEvent.keyboard(key);

    expect(await screen.findByRole('dialog', { name: 'Switch workspace' })).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_004_each_row_shows_its_names_first_letter_in_capitals_and_the_open_workspaces_row_is_chosen', async () => {
  const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT, ACME_LABS));
  await drawControl(shell);
  await openSwitcher();

  expect(await rowsShown(3)).toEqual(['Acme', 'Side Project', 'acme labs']);
  expect(
    screen.getAllByRole('option').map((option) => option.querySelector('[aria-hidden="true"]')?.textContent),
  ).toEqual(['A', 'S', 'A']);
  expect(row('Acme').getAttribute('aria-selected')).toBe('true');
  expect(row('Side Project').getAttribute('aria-selected')).toBe('false');
  expect(row('acme labs').getAttribute('aria-selected')).toBe('false');
  expect(
    row('Acme').querySelector('[data-slot="list-box-item-indicator"]')?.hasAttribute('data-visible'),
  ).toBe(true);
  expect(
    row('Side Project').querySelector('[data-slot="list-box-item-indicator"]')?.hasAttribute('data-visible'),
  ).toBe(false);
});

test('workspaces_004_the_rows_stand_in_the_answers_order', async () => {
  const shell = shellReplying(workspacesRead(SIDE_PROJECT, ACME_LABS, ACME));
  await drawControl(shell);
  await openSwitcher();

  expect(await rowsShown(3)).toEqual(['Side Project', 'acme labs', 'Acme']);
});

test('workspaces_002_the_control_says_that_the_switcher_is_open_while_it_is', async () => {
  const shell = shellReplying(workspacesRead(ACME));
  await drawControl(shell);
  expect(control().getAttribute('aria-expanded')).toBe('false');

  await openSwitcher();

  expect(control().getAttribute('aria-expanded')).toBe('true');
  await userEvent.keyboard('{Escape}');
  await focusComesBack();
  expect(control().getAttribute('aria-expanded')).toBe('false');
});

test('workspaces_004_the_switcher_reads_the_list_each_time_it_opens_with_its_search_field_empty', async () => {
  const shell = shellReplying(
    workspacesRead(ACME, SIDE_PROJECT),
    workspacesRead(ACME),
    workspacesRead(SIDE_PROJECT),
  );
  await drawControl(shell);
  await openSwitcher();
  await rowsShown(2);
  await changeTheSearch((person) => person.type(field(), 'A'));
  await rowsShown(1);

  await userEvent.click(row('Acme'));
  await focusComesBack();
  await openSwitcher();

  expect(field().value).toBe('');
  expect(await rowsShown(1)).toEqual(['Side Project']);
  expect(shell.requestsOf('GET /v1/workspaces').at(-1)).toEqual(FIRST_PAGE);
});

test('workspaces_004_esc_in_the_empty_search_field_closes_the_switcher_and_in_one_with_words_empties_it', async () => {
  const shell = shellReplying(
    workspacesRead(ACME, SIDE_PROJECT),
    workspacesRead(ACME),
    workspacesRead(ACME, SIDE_PROJECT),
  );
  await drawControl(shell);
  await openSwitcher();
  await rowsShown(2);
  await changeTheSearch((person) => person.type(field(), 'A'));
  await rowsShown(1);

  await changeTheSearch((person) => person.keyboard('{Escape}'));

  expect(field().value).toBe('');
  expect(screen.getByRole('dialog', { name: 'Switch workspace' })).toBeDefined();
  expect(shell.requestsOf('GET /v1/workspaces').at(-1)).toEqual(FIRST_PAGE);
  await rowsShown(2);

  await userEvent.keyboard('{Escape}');

  await focusComesBack();
  expect(control().getAttribute('aria-expanded')).toBe('false');
});

test('workspaces_005_a_press_of_another_workspaces_row_opens_it_and_closes_the_switcher', async () => {
  const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT));
  const opened = await drawControl(shell);
  await openSwitcher();
  await rowsShown(2);

  await userEvent.click(row('Side Project'));

  await focusComesBack();
  expect(opened).toEqual([SIDE_PROJECT]);
});

test('workspaces_005_enter_and_space_on_a_row_open_its_workspace', async () => {
  for (const key of ['{Enter}', ' ']) {
    const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT));
    const opened = await drawControl(shell);
    await openSwitcher();
    await rowsShown(2);

    // Tab goes from the search field to the list's chosen row, and ↓ to the next.
    await userEvent.tab();
    expect(document.activeElement).toBe(row('Acme'));
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(row('Side Project'));
    await userEvent.keyboard(key);

    await focusComesBack();
    expect(opened).toEqual([SIDE_PROJECT]);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_005_a_press_of_the_open_workspaces_row_closes_the_switcher_and_opens_nothing', async () => {
  const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT));
  const opened = await drawControl(shell);
  await openSwitcher();
  await rowsShown(2);

  await userEvent.click(row('Acme'));

  await focusComesBack();
  expect(opened).toEqual([]);
  expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(1);
});

test('workspaces_006_while_the_first_page_is_read_three_rows_of_still_bars_stand_in_the_lists_place', async () => {
  const shell = shellReplying({ kind: 'waits' });
  await drawControl(shell);

  const switcher = await openSwitcher();

  const bars = barsOf(switcher);
  expect(bars.children).toHaveLength(3);
  for (const bar of bars.children) {
    const parts = bar.querySelectorAll('.skeleton');
    expect(parts).toHaveLength(2);
    for (const part of parts) {
      expect(part.classList.contains('skeleton--none')).toBe(true);
    }
  }
  expect(screen.queryByRole('listbox')).toBeNull();
  await expectAccessible(switcher);
  await act(async () => shell.answerWaiting('GET /v1/workspaces', workspacesRead(ACME)));
  await rowsShown(1);
  expectNoBars(switcher);
});

test('workspaces_006_a_failure_of_each_kind_shows_the_note_whose_try_again_reads_the_first_page_again_with_bars', async () => {
  for (const failure of FAILURES) {
    const shell = shellReplying(failure, { kind: 'waits' });
    await drawControl(shell);
    const switcher = await openSwitcher();

    expect(await within(switcher).findByText("Couldn't load your workspaces")).toBeDefined();
    expect(screen.queryByRole('listbox')).toBeNull();
    await expectAccessible(switcher);
    await userEvent.click(within(switcher).getByRole('button', { name: 'Try again' }));

    expect(barsOf(switcher).children).toHaveLength(3);
    expect(within(switcher).queryByText("Couldn't load your workspaces")).toBeNull();
    await act(async () => shell.answerWaiting('GET /v1/workspaces', workspacesRead(ACME)));
    expect(await rowsShown(1)).toEqual(['Acme']);
    expect(shell.requestsOf('GET /v1/workspaces')).toEqual([FIRST_PAGE, FIRST_PAGE]);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_006_try_again_reads_the_first_page_with_the_search_that_the_field_holds', async () => {
  const shell = shellReplying(
    workspacesRead(ACME, SIDE_PROJECT),
    { kind: 'refusal', status: 500, code: 'request.internal_error' },
    workspacesRead(SIDE_PROJECT),
  );
  await drawControl(shell);
  const switcher = await openSwitcher();
  await rowsShown(2);
  await changeTheSearch((person) => person.type(field(), 'S'));
  await within(switcher).findByText("Couldn't load your workspaces");

  await userEvent.click(within(switcher).getByRole('button', { name: 'Try again' }));

  expect(await rowsShown(1)).toEqual(['Side Project']);
  expect(shell.requestsOf('GET /v1/workspaces').at(-1)).toEqual({
    operation: 'GET /v1/workspaces',
    query: { limit: 50, search: 'S' },
  });
});

/**
 * Opens the switcher on a stand-in whose read of the list's first page is refused, so that the
 * note shows, and whose next reads wait, and has a person whose timers the test moves type `S` in
 * the search field 100 milliseconds before the test goes on, so that the search waits: gives the
 * stand-in, the switcher and the person.
 */
async function noteWhileTheSearchWaits() {
  const shell = shellReplying(
    { kind: 'refusal', status: 500, code: 'request.internal_error' },
    { kind: 'waits' },
  );
  await drawControl(shell);
  const switcher = await openSwitcher();
  await within(switcher).findByText("Couldn't load your workspaces");
  const person = personWithTimers();
  await person.type(field(), 'S');
  moveClock(100);
  return { shell, switcher, person };
}

test('workspaces_006_try_again_during_the_wait_after_a_change_of_the_search_reads_at_once_in_the_place_of_the_waits_read', async () => {
  const { shell, switcher, person } = await noteWhileTheSearchWaits();

  await person.click(within(switcher).getByRole('button', { name: 'Try again' }));

  const typed = { operation: 'GET /v1/workspaces', query: { limit: 50, search: 'S' } };
  expect(shell.requestsOf('GET /v1/workspaces')).toEqual([FIRST_PAGE, typed]);
  moveClock(300);
  expect(shell.requestsOf('GET /v1/workspaces')).toEqual([FIRST_PAGE, typed]);
  vi.useRealTimers();
});

test('workspaces_009_where_try_again_sends_the_read_of_a_changed_search_the_bars_show_in_the_place_of_searching', async () => {
  const { switcher, person } = await noteWhileTheSearchWaits();
  expect(within(switcher).getByText('Searching')).toBeDefined();

  await person.click(within(switcher).getByRole('button', { name: 'Try again' }));

  expect(barsOf(switcher).children).toHaveLength(3);
  expect(within(switcher).queryByText('Searching')).toBeNull();
  vi.useRealTimers();
});

test('workspaces_010_a_search_that_finds_none_says_what_was_searched_for_and_clear_search_empties_the_field', async () => {
  const shell = shellReplying(workspacesRead(ACME), workspacesRead(), workspacesRead(ACME));
  await drawControl(shell);
  const switcher = await openSwitcher();
  await rowsShown(1);
  // One change of the field, so that one read sends the whole search.
  field().focus();
  await changeTheSearch((person) => person.paste('zoe'));

  expect(await within(switcher).findByText('No workspaces match “zoe”')).toBeDefined();
  expect(within(switcher).getByText('Check the spelling, or clear the search.')).toBeDefined();
  expect(screen.queryByRole('listbox')).toBeNull();
  await expectAccessible(switcher);
  // By its words, since the search field's own button, which shows no words, has the same name.
  await changeTheSearch((person) => person.click(within(switcher).getByText('Clear search')));

  expect(field().value).toBe('');
  expect(document.activeElement).toBe(field());
  expect(await rowsShown(1)).toEqual(['Acme']);
  expect(shell.requestsOf('GET /v1/workspaces').at(-1)).toEqual(FIRST_PAGE);
});

test('workspaces_010_the_words_that_it_says_are_those_of_the_search_that_the_read_was_sent_with', async () => {
  const shell = shellReplying(workspacesRead(ACME), workspacesRead(), { kind: 'waits' });
  await drawControl(shell);
  const switcher = await openSwitcher();
  await rowsShown(1);
  field().focus();
  await changeTheSearch((person) => person.paste('zoe'));
  await within(switcher).findByText('No workspaces match “zoe”');

  // The field then holds words whose read is under way.
  await changeTheSearch((person) => person.type(field(), 'y'));

  expect(field().value).toBe('zoey');
  expect(within(switcher).getByText('Searching')).toBeDefined();
  expect(within(switcher).getByText('No workspaces match “zoe”')).toBeDefined();
  expect(within(switcher).queryByText('No workspaces match “zoey”')).toBeNull();
});

test('workspaces_010_a_list_read_with_no_search_that_holds_none_says_youre_not_in_a_workspace', async () => {
  const shell = shellReplying(workspacesRead(), { kind: 'waits' });
  await drawControl(shell, null);

  await userEvent.click(screen.getByRole('button', { name: 'No workspace' }));
  const switcher = await screen.findByRole('dialog', { name: 'Switch workspace' });

  expect(await within(switcher).findByText("You're not in a workspace")).toBeDefined();
  expect(within(switcher).queryByText(/No workspaces match/)).toBeNull();
  expect(within(switcher).queryByText('Clear search')).toBeNull();
  await expectAccessible(switcher);
  // The field holds words while their read is under way: the answer shown was read with none.
  await changeTheSearch((person) => person.type(field(), 'z'));
  expect(within(switcher).getByText('Searching')).toBeDefined();
  expect(within(switcher).getByText("You're not in a workspace")).toBeDefined();
  expect(within(switcher).queryByText(/No workspaces match/)).toBeNull();
});
