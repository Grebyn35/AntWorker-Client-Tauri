import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { closedFading, expectDisabled, focusComesBackTo } from '../../tests/window/controls';
import { draw, settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  answers,
  asked,
  chooses,
  closes,
  entry,
  filter,
  LOG,
  logPage,
  logRead,
  logShown,
  opens,
  PEOPLE,
  rows,
} from '../../tests/window/entry_list';
import { SECOND } from '../../tests/window/list';
import { expectInOrder } from '../../tests/window/page';
import type { StandInShell } from '../../tests/window/shell';
import { expectIcon } from '../../tests/window/sidebar';
import { followRegion } from '../components';
import { Choice } from '.';

/** The log with two entries, whose reads after the first wait. */
const shown = (hasWho = false): Promise<StandInShell> =>
  logShown([logRead(entry(0), entry(1)), { kind: 'waits' }], hasWho);

/** The boxes of the popover that is open, each with whether it is checked. */
const boxes = (): [string | null, boolean][] =>
  within(screen.getByRole('dialog'))
    .getAllByRole<HTMLInputElement>('checkbox')
    .map((box) => [box.closest('label')?.textContent ?? null, box.checked]);

/** The search field of the actions. */
const search = (): HTMLInputElement => screen.getByRole('searchbox', { name: 'Search actions' });

/** The date field named `name`, by the innermost of its elements. */
const fieldOf = (name: 'From' | 'To'): HTMLElement =>
  screen.getAllByRole('group', { name }).at(-1) as HTMLElement;

/** The part `name` of the date field `field`, such as its month. */
const segment = (field: 'From' | 'To', name: 'day' | 'month' | 'year'): HTMLElement =>
  within(fieldOf(field)).getByRole('spinbutton', { name: new RegExp(`^${name}`) });

/** Types `digits` in the date field `field`, from its first part on. */
async function types(field: 'From' | 'To', digits: string): Promise<void> {
  const first = within(fieldOf(field)).getAllByRole('spinbutton')[0];
  // By the keyboard: a press in an empty field takes the focus where React Aria gives it.
  act(() => (first as HTMLElement).focus());
  await userEvent.keyboard(digits);
}

/** Shows the log on a device of the region `region`, and chooses the span between two days, whose fields then show. */
async function betweenDays(region: string): Promise<StandInShell> {
  followRegion(region);
  const shell = await shown();
  await opens('Any time', 'When');
  await chooses('Between two days', 'radio');
  return shell;
}

/** The moment that starts the day `month`/`day` of 2026 in the device's time zone, as the API takes it. */
const startOf = (month: number, day: number): string => new Date(2026, month - 1, day).toISOString();

/** The IDs of 52 choices of a filter. */
const MANY = Array.from({ length: 52 }, (_, at) => `the ${at + 1}th`);

/** The boxes of {@link MANY}, of which the first 49 are chosen. */
function ManyChoices() {
  const [chosen, choose] = useState<ReadonlySet<string>>(new Set(MANY.slice(0, 49)));
  return MANY.map((id) => (
    <Choice key={id} id={id} chosen={chosen} onChoose={choose}>
      {id}
    </Choice>
  ));
}

afterEach(() => {
  vi.useRealTimers();
});

test('entry_list_005_each_filter_opens_its_popover_and_gives_the_focus_back_as_it_closes', async () => {
  await shown(true);
  expectInOrder(filter('All actions'), filter('0 of them'), filter('Any time'));

  for (const [words, name] of [
    ['All actions', 'Actions'],
    ['0 of them', 'People'],
    ['Any time', 'When'],
  ] as const) {
    const popover = await opens(words, name);
    expect(filter(words).getAttribute('aria-expanded')).toBe('true');
    // Under it, as React Aria says of where it put the popover: the page of a window test lays nothing out.
    expect(popover.closest('[data-placement]')?.getAttribute('data-placement')).toBe('bottom');

    await closes();

    await focusComesBackTo(() => filter(words));
  }
});

test('entry_list_005_a_popover_is_drawn_anew_where_it_opens_again_while_it_fades_out', async () => {
  await shown();
  await opens('All actions', 'Actions');
  await waitFor(() => expect(document.activeElement).toBe(search()));
  await userEvent.keyboard('zoe');
  // By a press outside it: Esc would empty the field.
  const faded = await closedFading(() => userEvent.click(document.body));

  await opens('All actions', 'Actions');

  await waitFor(() => expect(document.activeElement).toBe(search()));
  expect(search().value).toBe('');
  await faded();
});

test('entry_list_005_a_press_outside_the_popover_closes_it_with_what_was_chosen_kept', async () => {
  await shown();
  await opens('All actions', 'Actions');
  await chooses('Signed in');

  await userEvent.click(document.body);

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await focusComesBackTo(() => filter('1 action'));
});

test('entry_list_005_each_change_has_the_list_read_again_with_every_filter_while_the_popover_stays', async () => {
  const shell = await shown(true);
  await opens('All actions', 'Actions');
  await chooses('Signed in');
  expect(screen.getByRole('dialog', { name: 'Actions' })).toBeDefined();
  await closes();
  await opens('0 of them', 'People');
  await chooses('Olivia Owner');
  await chooses('Adam Admin');
  await closes();

  expect(asked(shell).slice(1)).toEqual([
    { limit: 50, action: ['session.created'] },
    { limit: 50, action: ['session.created'], actor_user_id: [PEOPLE['Olivia Owner']] },
    { limit: 50, action: ['session.created'], actor_user_id: Object.values(PEOPLE) },
  ]);
  expect(rows()).toHaveLength(2);
  expectInOrder(filter('Any time'), screen.getByText('Searching'), screen.getByRole('grid'));
  // The answer of the last read alone shows, and the next page is asked for with its filters.
  await answers(shell, entry(4));
  await answers(shell, entry(5));
  expect(rows()).toHaveLength(2);
  await act(async () => shell.answerWaiting(LOG, logPage(SECOND, entry(6))));
  expect(rows()).toHaveLength(1);
  expect(screen.queryByText('Searching')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
  expect(asked(shell).at(-1)).toEqual({
    limit: 50,
    action: ['session.created'],
    actor_user_id: Object.values(PEOPLE),
    cursor: SECOND,
  });
});

test('entry_list_005_a_change_that_asks_for_nothing_else_reads_nothing', async () => {
  const shell = await shown();
  await opens('Any time', 'When');

  await chooses('Between two days', 'radio');
  await chooses('Any time', 'radio');

  await settled();
  expect(asked(shell)).toEqual([{ limit: 50 }]);
});

test('entry_list_006_the_popover_lists_each_action_that_the_area_offers_under_a_search_with_the_focus', async () => {
  const shell = await shown();
  await opens('All actions', 'Actions');

  expect(document.activeElement).toBe(search());
  expect(search().placeholder).toBe('Search actions');
  expect(screen.getByRole('group', { name: 'Actions' })).toBeDefined();
  expect(boxes()).toEqual([
    ['Signed insession.created', false],
    ['A wrong passwordsign_in.failed', false],
    ['Accepted the termsterms.accepted', false],
  ]);
  for (const [words, found] of [
    [' WRONG ', ['A wrong passwordsign_in.failed']],
    ['signed', ['Signed insession.created']],
    [' SESSION ', ['Signed insession.created']],
    [
      'ed',
      ['Signed insession.created', 'A wrong passwordsign_in.failed', 'Accepted the termsterms.accepted'],
    ],
  ] as const) {
    await userEvent.clear(search());
    await userEvent.type(search(), words);
    expect(boxes().map(([box]) => box)).toEqual(found);
    expect(screen.queryByText(/^No actions match/)).toBeNull();
  }
  await userEvent.clear(search());
  await userEvent.type(search(), 'Zoe ');
  // Of the words as they were typed, which the page's text keeps apart from those that it searched for.
  const none = screen.getByText('No actions match “Zoe ”.', { normalizer: (words) => words });
  expect(none.getAttribute('role')).toBe('status');
  await settled();
  expect(asked(shell)).toHaveLength(1);
});

test('entry_list_006_the_filter_offers_only_what_the_area_says_that_it_does', async () => {
  await shown(true);

  await opens('All actions', 'Actions');

  expect(boxes().map(([box]) => box)).toEqual(['Signed insession.created', 'A wrong passwordsign_in.failed']);
});

test('entry_list_007_the_button_and_the_foot_say_how_many_are_chosen_and_clear_chooses_none', async () => {
  const shell = await shown();
  await opens('All actions', 'Actions');
  const clear = () => screen.getByRole('button', { name: 'Clear' });
  expectInOrder(...screen.getAllByRole('checkbox'), screen.getByText('0 chosen'), clear());
  expectDisabled(clear(), true);

  await chooses('Signed in');
  expect(filter('1 action')).toBeDefined();
  expect(screen.getByText('1 chosen')).toBeDefined();
  await chooses('A wrong');
  expect(filter('2 actions')).toBeDefined();
  expect(asked(shell).at(-1)).toEqual({ limit: 50, action: ['session.created', 'sign_in.failed'] });
  await chooses('Signed in');

  expect(asked(shell).at(-1)).toEqual({ limit: 50, action: ['sign_in.failed'] });
  await userEvent.type(search(), 'terms');
  expect(screen.getByText('1 chosen')).toBeDefined();
  await userEvent.clear(search());
  await closes();
  await opens('1 action', 'Actions');
  expect(boxes().map(([, isChosen]) => isChosen)).toEqual([false, true, false]);
  await userEvent.click(clear());
  expect(boxes().every(([, isChosen]) => !isChosen)).toBe(true);
  expect(document.activeElement).toBe(search());
  expect(filter('All actions')).toBeDefined();
  expect(asked(shell).at(-1)).toEqual({ limit: 50 });
});

test('entry_list_007_once_50_are_chosen_the_other_boxes_are_disabled_until_one_is_taken_away', async () => {
  draw(<ManyChoices />);
  const box = (name: string): HTMLInputElement => screen.getByRole('checkbox', { name });
  expect(box('the 51th').disabled).toBe(false);

  await userEvent.click(box('the 50th'));

  expect(['the 1th', 'the 50th', 'the 51th', 'the 52th'].map((name) => box(name).disabled)).toEqual([
    false,
    false,
    true,
    true,
  ]);
  await userEvent.click(box('the 1th'));
  expect(['the 1th', 'the 51th'].map((name) => box(name).disabled)).toEqual([false, false]);
});

test('entry_list_008_each_ready_span_asks_from_the_first_moment_of_its_first_day', async () => {
  const shell = await shown();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 3, 0, 30) });
  await opens('Any time', 'When');
  const radios = within(screen.getByRole('radiogroup', { name: 'When' })).getAllByRole('radio');
  expect(radios.map((radio) => radio.closest('label')?.textContent)).toEqual([
    'Any time',
    'Today',
    'Last 7 days',
    'Last 30 days',
    'Between two days',
  ]);
  await waitFor(() => expect(document.activeElement).toBe(radios[0]));

  for (const [words, from] of [
    ['Today', startOf(12, 3)],
    ['Last 7 days', startOf(11, 27)],
    ['Last 30 days', startOf(11, 4)],
  ] as const) {
    await chooses(words, 'radio');
    expect(filter(words)).toBeDefined();
    expect(asked(shell).at(-1)).toEqual({ limit: 50, from });
  }
  await chooses('Any time', 'radio');
  expect(asked(shell).at(-1)).toEqual({ limit: 50 });
});

test('entry_list_008_a_day_is_one_of_the_devices_time_zone', async () => {
  const zone = process.env.TZ;
  process.env.TZ = 'Asia/Tokyo';
  try {
    const shell = await shown();
    // In Tokyo, the next day began seven hours ago.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-02T22:00:00Z') });
    await opens('Any time', 'When');

    await chooses('Today', 'radio');

    expect(asked(shell).at(-1)).toEqual({ limit: 50, from: '2026-12-02T15:00:00.000Z' });
  } finally {
    process.env.TZ = zone;
  }
});

test('entry_list_008_a_span_starts_with_its_first_day_where_a_day_since_had_25_hours', async () => {
  const zone = process.env.TZ;
  process.env.TZ = 'Europe/Stockholm';
  followRegion('SE');
  try {
    const shell = await shown();
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-10T12:00:00Z') });
    await opens('Any time', 'When');

    await chooses('Last 30 days', 'radio');

    // Summer time, two hours ahead, ended on 25 October.
    expect(asked(shell).at(-1)).toEqual({ limit: 50, from: '2026-10-11T22:00:00.000Z' });
    await chooses('Between two days', 'radio');
    await types('To', '20261025');
    expect(asked(shell).at(-1)).toEqual({ limit: 50, to: '2026-10-25T23:00:00.000Z' });
    await types('From', '20261025');
    expect(asked(shell).at(-1)).toEqual({
      limit: 50,
      from: '2026-10-24T22:00:00.000Z',
      to: '2026-10-25T23:00:00.000Z',
    });
  } finally {
    process.env.TZ = zone;
  }
});

test('entry_list_008_the_span_that_is_chosen_has_the_focus_as_the_popover_opens_and_the_arrows_choose', async () => {
  const shell = await shown();
  await opens('Any time', 'When');
  await userEvent.keyboard('{ArrowDown}{ArrowDown}');
  expect(filter('Last 7 days')).toBeDefined();
  expect(asked(shell)).toHaveLength(3);
  await closes();

  await opens('Last 7 days', 'When');

  const radio = screen.getByRole<HTMLInputElement>('radio', { name: 'Last 7 days' });
  expect(radio.checked).toBe(true);
  await waitFor(() => expect(document.activeElement).toBe(radio));
});

test('entry_list_003_a_next_page_goes_on_from_the_moment_of_the_first_past_midnight', async () => {
  const shell = await logShown([logRead(entry(0)), logPage(SECOND, entry(0)), { kind: 'waits' }]);
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 3, 23, 59) });
  await opens('Any time', 'When');
  await chooses('Today', 'radio');
  await closes();
  await screen.findByRole('button', { name: 'Load more' });
  vi.setSystemTime(new Date(2026, 11, 4, 0, 1));

  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

  expect(asked(shell).at(-1)).toEqual({ limit: 50, from: startOf(12, 3), cursor: SECOND });
});

test('entry_list_009_two_days_ask_from_the_first_moment_of_the_one_to_that_of_the_day_after_the_other', async () => {
  followRegion('US');
  const shell = await shown();
  await opens('Any time', 'When');
  expect(screen.queryByRole('group', { name: 'From' })).toBeNull();
  await chooses('Between two days', 'radio');
  expect(filter('Between two days')).toBeDefined();
  expectInOrder(screen.getByRole('radiogroup'), fieldOf('From'), fieldOf('To'));

  await types('From', '11012026');

  // The three first digits of the year asked for nothing.
  expect(asked(shell).slice(1)).toEqual([{ limit: 50, from: startOf(11, 1) }]);
  expect(filter('From Nov 1, 2026')).toBeDefined();
  await types('To', '11302026');
  // Nor did those of the second day.
  expect(asked(shell).slice(2)).toEqual([{ limit: 50, from: startOf(11, 1), to: startOf(12, 1) }]);
  expect(filter('Nov 1, 2026 – Nov 30, 2026')).toBeDefined();
  act(() => segment('From', 'year').focus());
  await userEvent.keyboard('{Backspace}{Backspace}{Backspace}{Backspace}');
  expect(filter('Until Nov 30, 2026')).toBeDefined();
  expect(asked(shell).at(-1)).toEqual({ limit: 50, to: startOf(12, 1) });
});

test('entry_list_009_the_days_stay_as_another_span_is_chosen_and_as_the_popover_closes', async () => {
  const shell = await betweenDays('SE');
  // In the order of the region: the year, the month and the day.
  await types('From', '20261101');
  await types('To', '20261130');
  await chooses('Any time', 'radio');
  expect(asked(shell).at(-1)).toEqual({ limit: 50 });
  await closes();

  await opens('Any time', 'When');
  await chooses('Between two days', 'radio');

  expect(filter('1 Nov 2026 – 30 Nov 2026')).toBeDefined();
  expect(segment('From', 'day').textContent).toBe('01');
  expect(segment('To', 'day').textContent).toBe('30');
  expect(asked(shell).at(-1)).toEqual({ limit: 50, from: startOf(11, 1), to: startOf(12, 1) });
});

test('entry_list_009_a_year_is_whole_from_its_fourth_digit_on', async () => {
  const shell = await betweenDays('US');

  await types('From', '01011000');

  expect(filter('From Jan 1, 1000')).toBeDefined();
  expect(asked(shell)).toHaveLength(2);
});

test('entry_list_009_a_day_whose_end_is_past_the_year_9999_in_utc_asks_for_no_moment_after_it', async () => {
  const zone = process.env.TZ;
  try {
    for (const [device, before, last] of [
      ['UTC', { to: '9999-12-31T00:00:00.000Z' }, {}],
      ['Europe/Stockholm', { to: '9999-12-30T23:00:00.000Z' }, { to: '9999-12-31T23:00:00.000Z' }],
      ['America/New_York', { to: '9999-12-31T05:00:00.000Z' }, {}],
    ] as const) {
      process.env.TZ = device;
      const shell = await betweenDays('US');
      await types('To', '12309999');
      expect(asked(shell).at(-1)).toEqual({ limit: 50, ...before });

      act(() => segment('To', 'day').focus());
      await userEvent.keyboard('31');

      expect(filter('Until Dec 31, 9999')).toBeDefined();
      expect(asked(shell).at(-1)).toEqual({ limit: 50, ...last });
      undrawAndRemoveStandInShell();
    }
  } finally {
    process.env.TZ = zone;
  }
});

test('entry_list_010_filters_that_nothing_matches_say_so_and_clear_filters_takes_each_away', async () => {
  const shell = await logShown([logRead(entry(0)), logRead(), logRead(), logRead(), { kind: 'waits' }], true);
  await opens('All actions', 'Actions');
  await chooses('Signed in');
  await closes();
  await opens('0 of them', 'People');
  await chooses('Olivia Owner');
  await closes();
  await opens('Any time', 'When');
  await chooses('Today', 'radio');
  await closes();
  const title = await screen.findByText('Nothing matches these filters');
  expect(title.closest('[role="status"]')?.textContent).toBe(
    'Nothing matches these filtersTry fewer filters, or a longer time span.',
  );
  expectIcon(title.closest('[role="status"]')?.previousElementSibling, 'ClockRotateRight');
  expect(screen.queryByRole('grid')).toBeNull();

  await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

  expect(document.activeElement).toBe(filter('All actions'));
  expect(filter('0 of them')).toBeDefined();
  expect(filter('Any time')).toBeDefined();
  expect(asked(shell)).toHaveLength(5);
  expect(asked(shell).at(-1)).toEqual({ limit: 50 });
  await answers(shell, entry(0));
  expect(rows()).toHaveLength(1);
});

test('entry_list_010_a_filter_that_an_entry_matches_shows_it', async () => {
  await logShown([logRead(entry(0), entry(1)), logRead(entry(1))]);
  await opens('All actions', 'Actions');

  await chooses('Signed in');
  await closes();

  await waitFor(() => expect(rows()).toHaveLength(1));
  expect(screen.queryByText('Nothing matches these filters')).toBeNull();
});

test('entry_list_010_a_log_that_holds_nothing_without_a_filter_and_one_with_a_next_page_show_the_table', async () => {
  const shell = await logShown([logRead(), { kind: 'waits' }]);
  expect(rows()).toEqual([]);
  expect(screen.queryByText('Nothing matches these filters')).toBeNull();
  await opens('All actions', 'Actions');

  await chooses('Signed in');
  await closes();
  // Until the answer comes, what shows is the log without the filter.
  expect(screen.queryByText('Nothing matches these filters')).toBeNull();
  const passedOver = entry(1, { action: 'export.requested' });
  await act(async () => shell.answerWaiting(LOG, logPage(SECOND, passedOver)));

  expect(await screen.findByRole('button', { name: 'Load more' })).toBeDefined();
  expect(rows()).toEqual([]);
  expect(screen.queryByText('Nothing matches these filters')).toBeNull();
});
