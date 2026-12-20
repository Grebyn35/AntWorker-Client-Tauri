// What the window tests of `workspaces`' switcher share (TEST-07): the cursors of the list's pages,
// the queries of its first and its second page, a stand-in for the shell that answers its reads,
// the workspace's control drawn alone where the start draws the areas of the window's frame, which
// ask it for frames, how a test opens the switcher and reads its field, its rows and where focus
// comes back to, the switcher of Acme and Side Project, open, and the person whose timers the test
// moves, who changes the search.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, vi } from 'vitest';
import type { WorkspaceItem } from '../../src/contract';
import { HeldPictures } from '../../src/shell';
import { WorkspaceControl } from '../../src/workspaces';
import { ACME, drawInStart, SIDE_PROJECT, workspacesRead } from './frame_reads';
import { moveClock, personWithTimers } from './page';
import { type Reply, type StandInShell, shellTakingLines } from './shell';

/** The cursor of the list's second page, of the 38 characters that the contract's `cursor` takes. */
export const SECOND = 'cursor_of_the_second_page_of_the_list1';

/** The cursor of the list's third page. */
export const THIRD = 'cursor_of_the_third_page_of_the_list12';

/** The query of a read of the list's first page with no search. */
export const FIRST_PAGE = { operation: 'GET /v1/workspaces', query: { limit: 50 } };

/** The query of a read of the list's second page with no search. */
export const NEXT_PAGE = { operation: 'GET /v1/workspaces', query: { limit: 50, cursor: SECOND } };

/** A stand-in for the shell that gives the reads of the list `replies`, in turn. */
export function shellReplying(...replies: Reply[]): StandInShell {
  const shell = shellTakingLines();
  shell.replies('GET /v1/workspaces', ...replies);
  return shell;
}

/**
 * Draws the workspace's control of `open`, Acme where none is given, off the rail, on `shell`, in
 * what the start draws once it has read a session and in the pictures that the window holds, as
 * the window's frame is (STARTUP-030, SHELL-091), and
 * once it shows, gives each workspace that a press of the switcher asks to open, in turn.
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
    name: open === null ? 'No workspace' : `${open.name}, switch workspace`,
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

/** Opens the switcher with a press of the control of Acme, and gives it. */
export async function openSwitcher(): Promise<HTMLElement> {
  await userEvent.click(control());
  return screen.findByRole('dialog', { name: 'Switch workspace' });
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

/** The switcher of Acme and Side Project, open, as {@link switcherOfTwo} gives it. */
export interface SwitcherOfTwo {
  /** The stand-in for the shell. */
  readonly shell: StandInShell;
  /** The switcher, the dialog. */
  readonly switcher: HTMLElement;
  /** Each workspace that a press of the switcher asks to open, in turn, as {@link drawControl} gives them. */
  readonly opened: WorkspaceItem[];
}

/**
 * Draws the control of Acme, as {@link drawControl} does, on a stand-in whose first read of the
 * list answers Acme and Side Project, with no next page, and whose reads after it give `replies`,
 * in turn, and opens the switcher, once it shows those two rows.
 */
export async function switcherOfTwo(...replies: Reply[]): Promise<SwitcherOfTwo> {
  const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT), ...replies);
  const opened = await drawControl(shell);
  const switcher = await openSwitcher();
  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
  return { shell, switcher, opened };
}

/** The row of the workspace named `name`. */
export function row(name: string): HTMLElement {
  return screen.getByRole('option', { name });
}

/** Waits until focus is back on the control after the switcher closed, which React Aria gives back in the next animation frame. */
export async function focusComesBack(): Promise<void> {
  await waitFor(() => expect(document.activeElement).toBe(control()));
  expect(screen.queryByRole('dialog')).toBeNull();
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
