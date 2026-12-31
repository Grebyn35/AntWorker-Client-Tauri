// What the window tests of `workspaces`' switcher share (TEST-07), beside what those of every list
// share, of `list.tsx`, whose queries and changes of the search this file gives too: the workspace's
// control drawn alone where the start draws the areas of the window's frame, which ask it for
// frames, how a test opens the switcher, opens a workspace from it, and reads its field, its rows
// and where focus comes back to, the switcher, open, on a stand-in whose reads of the list the test
// gives, of the workspaces that the test gives, of Acme and Side Project, of a first page that has a
// next page, or with a search for `zoe` that finds none, the person who types in the search while it
// waits, and the tiles of the switcher's rows.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, useState } from 'react';
import { expect } from 'vitest';
import type { WorkspaceItem } from '../../src/contract';
import { HeldPictures } from '../../src/shell';
import { type OpenWorkspace, WorkspaceControl } from '../../src/workspaces';
import { focusComesBackTo } from './controls';
import { changeTheSearch, SECOND, typeInWhileTheSearchWaits } from './list';
import type { Reply, StandInShell } from './shell';
import { ACME, drawInStart, SIDE_PROJECT, workspacesPage, workspacesRead } from './window_frame_reads';
import { shellReplying } from './workspace_again';

export { changeTheSearch, FIRST_PAGE, NEXT_PAGE, searchOf, THIRD } from './list';

/** Holds another workspace as the open one of {@link Control}, while it is drawn. */
let setOpenOne: ((open: OpenWorkspace) => void) | undefined;

/** The workspace's control of `first`, or of the workspace that {@link opensMeanwhile} gives it since. */
function Control({
  first,
  onOpen,
}: {
  readonly first: OpenWorkspace | null;
  readonly onOpen: (workspace: OpenWorkspace) => void;
}) {
  const [open, setOpen] = useState(first);
  setOpenOne = setOpen;
  return <WorkspaceControl open={open} folded={false} onOpen={onOpen} />;
}

/** Has `workspace` be the open one of the control that {@link drawControl} drew, as where it opens by itself. */
export function opensMeanwhile(workspace: WorkspaceItem): void {
  act(() => setOpenOne?.(workspace));
}

/**
 * Draws the workspace's control of `open`, Acme where none is given, off the rail, on `shell`, in
 * what the start draws once it has read a session and in the pictures that the window holds, as
 * the window's frame is (STARTUP-030, SHELL-091), and once it shows, by the name that a screen
 * reader hears, in which the workspace's name has no space at either end, gives each workspace that a
 * press of the switcher asks to open, in turn.
 */
export async function drawControl(
  shell: StandInShell,
  open: OpenWorkspace | null = ACME,
): Promise<OpenWorkspace[]> {
  const opened: OpenWorkspace[] = [];
  drawInStart(
    shell,
    <HeldPictures>
      <Control first={open} onOpen={(workspace) => opened.push(workspace)} />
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
 * Opens the switcher with a press of the control of the workspace named `from`, Acme where none is
 * given, as {@link openSwitcher} does, and presses the row of the workspace named `name`, once the
 * list shows it.
 */
export async function chooseInTheSwitcher(name: string, from: string = ACME.name): Promise<void> {
  const switcher = await openSwitcher(control(from));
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
 * The switcher, open, as {@link switcherOpened}, {@link switcherOf}, {@link switcherWithNextPage}
 * and {@link searchThatFindsNone} give it.
 */
interface OpenSwitcher {
  /** The stand-in for the shell. */
  readonly shell: StandInShell;
  /** The switcher, the dialog. */
  readonly switcher: HTMLElement;
  /** Each workspace that a press of the switcher asks to open, in turn, as {@link drawControl} gives them. */
  readonly opened: OpenWorkspace[];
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

/** Has a person type `words` in the search field, as {@link changeTheSearch} changes it. */
export function searchFor(words: string): Promise<void> {
  return changeTheSearch((person) => person.type(field(), words));
}

/** Has a person type `words` in the search field while the search waits, as {@link typeInWhileTheSearchWaits} does. */
export function typeWhileTheSearchWaits(words: string): Promise<ReturnType<typeof userEvent.setup>> {
  return typeInWhileTheSearchWaits(field(), words);
}

/** The row of the workspace named `name`. */
export function row(name: string): HTMLElement {
  return screen.getByRole('option', { name });
}

/** Waits until focus is back on the control of Acme as the switcher closes, as {@link focusComesBackTo} does. */
export function focusComesBack(): Promise<void> {
  return focusComesBackTo(control);
}
