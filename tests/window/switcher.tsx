// What the window tests of `workspaces`' switcher share (TEST-07): the cursors of the list's pages,
// the queries of its first and its second page, and of a read with a search, the workspace's
// control drawn alone where the start draws the areas of the window's frame, which ask it for
// frames, how a test opens the switcher, opens a workspace from it, and reads its field, its rows
// and where focus comes back to, the switcher, open, on a stand-in whose reads of the list the test
// gives, of the workspaces that the test gives, of Acme and Side Project, of a first page that has a
// next page, with a search for `zoe` that finds none, or with the read of a search under way, the
// person whose timers the test moves, who changes the search, or types in it while the search
// waits, and the tiles of the switcher's rows.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, vi } from 'vitest';
import type { WorkspaceItem } from '../../src/contract';
import { HeldPictures } from '../../src/shell';
import { WorkspaceControl } from '../../src/workspaces';
import { focusComesBackTo, moveClock, personWithTimers } from './page';
import type { Reply, StandInShell } from './shell';
import { ACME, drawInStart, SIDE_PROJECT, workspacesPage, workspacesRead } from './window_frame_reads';
import { LIST, shellReplying } from './workspace_again';

/** The cursor of the list's second page, of the 38 characters that the contract's `cursor` takes. */
export const SECOND = 'cursor_of_the_second_page_of_the_list1';

/** The cursor of the list's third page. */
export const THIRD = 'cursor_of_the_third_page_of_the_list12';

/** The query of a read of the list's first page with no search. */
export const FIRST_PAGE = { operation: LIST, query: { limit: 50 } };

/** The query of a read of the list's second page with no search. */
export const NEXT_PAGE = { operation: LIST, query: { ...FIRST_PAGE.query, cursor: SECOND } };

/**
 * The query of a read of the list's first page with the search `words`, or, where `cursor` is
 * given, of the page that it names, with that search.
 */
export function searchOf(words: string, cursor?: string) {
  return {
    operation: LIST,
    query: { ...FIRST_PAGE.query, search: words, ...(cursor === undefined ? {} : { cursor }) },
  };
}

/**
 * Draws the workspace's control of `open`, Acme where none is given, off the rail, on `shell`, in
 * what the start draws once it has read a session and in the pictures that the window holds, as
 * the window's frame is (STARTUP-030, SHELL-091), and
 * once it shows, by the name that a screen reader hears, in which the workspace's name has no space
 * at either end, gives each workspace that a press of the switcher asks to open, in turn.
 */
export async function drawControl(
  shell: StandInShell,
  open: WorkspaceItem | null = ACME,
): Promise<WorkspaceItem[]> {
  const opened: WorkspaceItem[] = [];
  drawInStart(
    shell,
    <HeldPictures>
      <WorkspaceControl open={open} folded={false} onOpen={(workspace) => opened.push(workspace)} />
    </HeldPictures>,
  );
  await screen.findByRole('button', {
    name: open === null ? 'No workspace' : `${open.name.trim()}, switch workspace`,
  });
  return opened;
}

/**
 * The workspace's control of the workspace named `name`, Acme where none is given, which React Aria
 * hides from a screen reader while the switcher is open.
 */
export function control(name: string = ACME.name): HTMLElement {
  return screen.getByRole('button', { name: `${name}, switch workspace`, hidden: true });
}

/** Opens the switcher with a press of `pressed`, the control of Acme where none is given, and gives it. */
export async function openSwitcher(pressed: HTMLElement = control()): Promise<HTMLElement> {
  await userEvent.click(pressed);
  return screen.findByRole('dialog', { name: 'Switch workspace' });
}

/**
 * Opens the switcher with a press of the control of Acme, as {@link openSwitcher} does, and presses
 * the row of the workspace named `name`, once the list shows it.
 */
export async function chooseInTheSwitcher(name: string): Promise<void> {
  const switcher = await openSwitcher();
  await userEvent.click(await within(switcher).findByRole('option', { name }));
}

/** The switcher's search field. */
export function field(): HTMLInputElement {
  return screen.getByRole('searchbox', { name: 'Search workspaces' }) as HTMLInputElement;
}

/**
 * The names of the rows that the list shows, in their order, as a screen reader names them, once it
 * shows `count` of them: each row is named by its workspace's name alone, since its tile and its
 * tick are hidden from a screen reader.
 */
export async function rowsShown(count: number): Promise<string[]> {
  const list = await screen.findByRole('listbox', { name: 'Workspaces' });
  await waitFor(() => expect(within(list).getAllByRole('option')).toHaveLength(count));
  const rows = within(list).getAllByRole('option');
  return rows.map((row) => {
    const name = [...row.childNodes]
      .filter((part) => !(part instanceof Element && part.closest('[aria-hidden="true"]') !== null))
      .map((part) => part.textContent ?? '')
      .join('');
    expect(within(list).getByRole('option', { name })).toBe(row);
    return name;
  });
}

/**
 * The tile of `holder`, the workspace's control, its placeholder too, or a row of the switcher, by
 * the components' class of a tile, `sidebar__tile`, which a screen reader doesn't hear.
 */
export function tileOf(holder: Element): Element | null {
  return holder.querySelector('.sidebar__tile');
}

/** The tiles of the rows of `switcher`, in their order, as {@link tileOf} gives each. */
export function rowTiles(switcher: HTMLElement): (Element | null)[] {
  return within(switcher).getAllByRole('option').map(tileOf);
}

/**
 * The switcher, open, as {@link switcherOpened}, {@link switcherOf}, {@link switcherWithNextPage},
 * {@link searchThatFindsNone} and {@link searchUnderWay} give it.
 */
interface OpenSwitcher {
  /** The stand-in for the shell. */
  readonly shell: StandInShell;
  /** The switcher, the dialog. */
  readonly switcher: HTMLElement;
  /** Each workspace that a press of the switcher asks to open, in turn, as {@link drawControl} gives them. */
  readonly opened: WorkspaceItem[];
}

/**
 * Draws the control of Acme, as {@link drawControl} does, on a stand-in whose reads of the list give
 * `replies`, in turn, and opens the switcher, with a press of the control, as {@link openSwitcher}
 * does, whatever its list shows.
 */
export async function switcherOpened(...replies: Reply[]): Promise<OpenSwitcher> {
  const shell = shellReplying(...replies);
  const opened = await drawControl(shell);
  const switcher = await openSwitcher();
  return { shell, switcher, opened };
}

/**
 * Opens the switcher, as {@link switcherOpened} does, on a stand-in whose first read of the list
 * gives `first.answer`, a page whose items are `first.items`, and whose reads after it give
 * `replies`, in turn, once it shows the rows of those items.
 */
async function switcherShowing(
  first: { readonly answer: Reply; readonly items: readonly WorkspaceItem[] },
  replies: readonly Reply[],
): Promise<OpenSwitcher> {
  const open = await switcherOpened(first.answer, ...replies);
  expect(await rowsShown(first.items.length)).toEqual(first.items.map((workspace) => workspace.name));
  return open;
}

/**
 * Draws the control of Acme, as {@link drawControl} does, on a stand-in whose first read of the
 * list answers `first`, with no next page, and whose reads after it give `replies`, in turn, and
 * opens the switcher, once it shows the rows of `first`.
 */
export function switcherOf(first: readonly WorkspaceItem[], ...replies: Reply[]): Promise<OpenSwitcher> {
  return switcherShowing({ answer: workspacesRead(...first), items: first }, replies);
}

/** Opens the switcher of Acme and Side Project, as {@link switcherOf} does, whose reads after the first give `replies`, in turn. */
export function switcherOfTwo(...replies: Reply[]): Promise<OpenSwitcher> {
  return switcherOf([ACME, SIDE_PROJECT], ...replies);
}

/**
 * Opens the switcher of `first`, as {@link switcherOf} does, where the first read's answer holds
 * the cursor of its next page, {@link SECOND}.
 */
export function switcherWithNextPage(
  first: readonly WorkspaceItem[],
  ...replies: Reply[]
): Promise<OpenSwitcher> {
  return switcherShowing({ answer: workspacesPage(SECOND, ...first), items: first }, replies);
}

/**
 * Opens the switcher of Acme, as {@link switcherOf} does, whose next read of the list answers no
 * workspace, and whose reads after it give `replies`, in turn, and pastes `zoe` in the search
 * field, as {@link changeTheSearch} changes it: one change of its words, so that the next read,
 * which answers none, is sent with the whole search.
 */
export async function searchThatFindsNone(...replies: Reply[]): Promise<OpenSwitcher> {
  const open = await switcherOf([ACME], workspacesRead(), ...replies);
  field().focus();
  await changeTheSearch((person) => person.paste('zoe'));
  return open;
}

/**
 * Opens the switcher of Acme and Side Project, as {@link switcherOfTwo} does, whose next read of the
 * list waits, has a person type `words` in the search field, as {@link changeTheSearch} changes it,
 * and fails unless the stand-in then holds two reads of the list.
 */
export async function searchUnderWay(words: string): Promise<OpenSwitcher> {
  const open = await switcherOfTwo({ kind: 'waits' });
  await changeTheSearch((person) => person.type(field(), words));
  expect(open.shell.requestsOf(LIST)).toHaveLength(2);
  return open;
}

/**
 * Has a person whose timers the test moves ({@link personWithTimers}) type `words` in the search
 * field, then moves the clock by 100 milliseconds, less than the 300 that the search waits after a
 * change (WORKSPACES-009), so that the read of the field's words is not sent yet: gives the person.
 * The test gives the real clock back.
 */
export async function typeWhileTheSearchWaits(words: string): Promise<ReturnType<typeof userEvent.setup>> {
  const person = personWithTimers();
  await person.type(field(), words);
  moveClock(100);
  return person;
}

/** The row of the workspace named `name`. */
export function row(name: string): HTMLElement {
  return screen.getByRole('option', { name });
}

/** Waits until focus is back on the control of Acme as the switcher closes, as {@link focusComesBackTo} does. */
export function focusComesBack(): Promise<void> {
  return focusComesBackTo(control);
}

/**
 * Has `change`, what a person whose timers the test moves ({@link personWithTimers}) does to the
 * search field, such as typing in it, change its words, then moves the clock by the 300
 * milliseconds that the search waits, so that the read of the field's words is sent
 * (WORKSPACES-009), and gives the real clock back.
 */
export async function changeTheSearch(
  change: (person: ReturnType<typeof userEvent.setup>) => Promise<void>,
): Promise<void> {
  const person = personWithTimers();
  try {
    await change(person);
    moveClock(300);
  } finally {
    vi.useRealTimers();
  }
}
