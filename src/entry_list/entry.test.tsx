import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { moveClock, personWithClock } from '../../tests/window/clock';
import { tabTo } from '../../tests/window/controls';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { entry, logPage, logRead, logShown, rows } from '../../tests/window/entry_list';
import { SECOND } from '../../tests/window/list';
import { expectInOrder, toastOf, tooltip } from '../../tests/window/page';
import { expectIcon } from '../../tests/window/sidebar';
import { reduceMotion } from '../../tests/window/system';
import { followRegion } from '../components';
import type { LoggedEntry } from '../contract';

const TRACE = '4bf92f3577b34da6a3ce929d0e0e4736';

/** The buttons that show what an entry holds, in the order of the rows. */
const arrows = (): HTMLElement[] =>
  screen.getAllByRole('button', { name: 'Show everything this entry holds' });

/** Whether each entry says that what it holds shows. */
const areOpen = (): (string | null)[] => arrows().map((arrow) => arrow.getAttribute('aria-expanded'));

/** What each entry that is open holds: the lines, each by its name and what it says. */
const held = (): [string | null, string | null][][] =>
  [...document.querySelectorAll('dl')].map((list) =>
    [...list.querySelectorAll('dt')].map((name) => [
      name.textContent,
      name.nextElementSibling?.textContent ?? null,
    ]),
  );

/** Shows the log of `shown`, and opens its first entry, with what the area adds where `hasWho`. */
async function opened(shown: LoggedEntry, hasWho = false): Promise<Awaited<ReturnType<typeof logShown>>> {
  const shell = await logShown([logRead(shown)], hasWho);
  await userEvent.click(arrows()[0] as HTMLElement);
  return shell;
}

test('entry_list_011_each_rows_button_shows_what_its_entry_holds_under_it_beside_the_others', async () => {
  await logShown([logPage(SECOND, entry(0), entry(1)), logRead(entry(2))]);
  reduceMotion();
  expect(areOpen()).toEqual(['false', 'false']);
  for (const arrow of arrows()) {
    expectIcon(arrow, 'NavArrowDown');
  }

  await userEvent.click(arrows()[0] as HTMLElement);
  await userEvent.click(arrows()[1] as HTMLElement);

  expect(areOpen()).toEqual(['true', 'true']);
  expect(rows()).toHaveLength(4);
  const [first, firstHeld, second, secondHeld] = rows() as [
    HTMLElement,
    HTMLElement,
    HTMLElement,
    HTMLElement,
  ];
  expectInOrder(first, firstHeld, second, secondHeld);
  const cell = within(firstHeld).getByRole('gridcell');
  expect(cell.getAttribute('colspan') ?? cell.getAttribute('aria-colspan')).toBe('4');
  expect(cell.querySelector('dl')).not.toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
  await waitFor(() => expect(arrows()).toHaveLength(3));
  expect(areOpen()).toEqual(['true', 'true', 'false']);
  await userEvent.click(arrows()[0] as HTMLElement);
  expect(areOpen()).toEqual(['false', 'true', 'false']);
  expect(held()).toHaveLength(1);
});

test('entry_list_011_the_lines_fold_up_before_they_go_and_a_press_meanwhile_opens_them_again', async () => {
  const person = personWithClock();
  await logShown([logRead(entry(0))]);
  const press = (): Promise<void> => person.click(arrows()[0] as HTMLElement);
  await press();
  const fold = document.querySelector('.motion-open');
  expect(fold?.getAttribute('data-open')).toBe('true');
  expect(arrows()[0]?.querySelector('.motion-turn')?.getAttribute('data-open')).toBe('true');

  await press();
  expect(areOpen()).toEqual(['false']);
  expect(fold?.getAttribute('data-open')).toBe('false');
  moveClock(259);
  expect(held()).toHaveLength(1);
  await press();
  moveClock(1_000);
  expect(held()).toHaveLength(1);
  await press();
  moveClock(260);

  expect(held()).toHaveLength(0);
  vi.useRealTimers();
});

test('entry_list_011_the_lines_of_two_entries_that_fold_up_at_once_each_go', async () => {
  const person = personWithClock();
  await logShown([logRead(entry(0), entry(1))]);
  const press = (at: number): Promise<void> => person.click(arrows()[at] as HTMLElement);
  await press(0);
  await press(1);

  await press(0);
  moveClock(100);
  await press(1);

  expect(held()).toHaveLength(2);
  moveClock(160);
  expect(held()).toHaveLength(1);
  moveClock(100);
  expect(held()).toHaveLength(0);
  vi.useRealTimers();
});

test('entry_list_011_the_tooltip_says_what_a_press_does', async () => {
  await logShown([logRead(entry(0))]);

  await tabTo(arrows()[0] as HTMLElement);

  await waitFor(() => expect(tooltip()).toBe('Show details'));
  await userEvent.keyboard('{Enter}');
  await userEvent.tab();
  await userEvent.tab({ shift: true });
  await waitFor(() => expect(tooltip()).toBe('Hide details'));
});

test('entry_list_012_an_entry_shows_each_thing_that_it_holds_in_its_order', async () => {
  followRegion('SE');
  // Of these details, the copy of the contract documents the version alone.
  await opened(
    entry(0, {
      action: 'terms.accepted',
      details: { accepted: true, version: '2026-11-01', address: 'nobody has a word for this' },
      client: { ip: '203.0.113.7', user_agent: 'Firefox/133.0' },
    }),
    true,
  );

  expect(held()).toEqual([
    [
      ['Action', "terms.accepted The user accepted a version of the deployment's terms of service."],
      ['Details', 'version 2026-11-01accepted true'],
      ['Done by', 'Somebody'],
      ['Recorded', '3 Dec 2026, 14:02:11'],
      ['From', '203.0.113.7Firefox/133.0'],
      ['Trace ID', `${TRACE}Copy`],
    ],
  ]);
});

test('entry_list_012_a_field_that_is_a_number_or_a_truth_shows_as_the_api_gave_it', async () => {
  // The copy of the contract documents a version that is a text, and no field that is a number or a truth.
  await opened(entry(0, { action: 'terms.accepted', details: { accepted: false, version: 3 } }));

  expect(held()[0]?.[1]).toEqual(['Details', 'version 3accepted false']);
});

test('entry_list_012_an_entry_shows_no_line_of_what_it_lacks', async () => {
  // The copy of the contract documents a provider that is a text, neither `null` nor an object, and no version
  // of this action.
  for (const details of [{}, { provider: null }, { provider: { key: 'github' } }, { version: '1' }]) {
    await opened(entry(0, { details, client: null, trace_id: null }));

    expect(held()[0]?.map(([name]) => name)).toEqual(['Action', 'Recorded']);
    undrawAndRemoveStandInShell();
  }
});

test('entry_list_012_the_button_copies_the_whole_trace_id_and_says_where_it_couldnt', async () => {
  const shell = await opened(entry(0));
  shell.answer('copy', () => null);

  await userEvent.click(screen.getByRole('button', { name: 'Copy' }));

  await waitFor(() => expect(shell.inputsOf('copy')).toEqual([{ text: TRACE }]));
  shell.refuse('plugin:shell|copy');
  await userEvent.click(await screen.findByRole('button', { name: 'Copied' }));
  await waitFor(() => expect(toastOf("Couldn't copy the trace ID")).toBeDefined());
});
