// What the window tests of a page of the open workspace that shows a list in a table share (TEST-07):
// the page drawn as the window's composition file gives it to the window's frame, on a stand-in
// whose reads of the list the test gives, the sending of frames to it, and how a test reads the rows
// of its table, by the table's name.

import { screen, waitFor, within } from '@testing-library/dom';
import { act } from 'react';
import { expect } from 'vitest';
import type { Capabilities, Frame, OperationName, WorkspaceItem } from '../../src/contract';
import type { Page } from '../../src/navigation';
import { HeldPictures, HeldTransfers, Toasts } from '../../src/shell';
import { HeldWorkspace } from '../../src/workspaces';
import type { Reply, SessionReply, StandInShell } from './shell';
import { capabilities, read, signedIn, startedOn } from './start';
import { giveSystemTheme } from './system';
import { shellKeeping } from './workspace_again';
import { ACME, workspacesRead } from './workspaces';

/** The page that `usePage` gives, as the window's frame shows it, or `No page` where the area gives none. */
function ShownPage({ usePage }: { readonly usePage: () => Page | null }) {
  const page = usePage();
  return <main>{page === null ? <h1>No page</h1> : page.page}</main>;
}

/** Whose page a test draws: the workspace that is open, the session of the person, and what the deployment offers. */
export interface Whose {
  /** Acme where none is given. */
  readonly workspace?: WorkspaceItem;
  /** Olivia's where none is given. */
  readonly session?: SessionReply;
  /** Those of `start.tsx` where none are given. */
  readonly capabilities?: Capabilities;
}

/** The page that a test draws: the area's hook that gives it, the operation that reads its list, and what else the stand-in answers. */
export interface PageOfAnArea {
  readonly usePage: () => Page | null;
  readonly list: OperationName;
  readonly prepare?: (shell: StandInShell) => void;
}

/**
 * Draws the page of `area` for `whose` workspace and session, on a stand-in whose reads of the
 * page's list give `replies`, in turn, as the window's composition file draws it, beside the region
 * of the toasts, on a system whose settings are light and full motion, once the first read is sent,
 * and gives the stand-in.
 */
export async function pageDrawnFor(
  { usePage, list, prepare }: PageOfAnArea,
  { workspace = ACME, session = signedIn, capabilities: offered = capabilities }: Whose,
  ...replies: Reply[]
): Promise<StandInShell> {
  giveSystemTheme(window, false);
  const shell = shellKeeping(workspacesRead(workspace));
  shell.replies(list, ...replies);
  prepare?.(shell);
  startedOn(
    shell,
    [read(offered)],
    [session],
    <>
      <HeldPictures>
        <HeldTransfers>
          <HeldWorkspace>
            <ShownPage usePage={usePage} />
          </HeldWorkspace>
        </HeldTransfers>
      </HeldPictures>
      <Toasts />
    </>,
  );
  await waitFor(() => expect(shell.requestsOf(list)).toHaveLength(1));
  return shell;
}

/** Sends `frames` to the page on `shell`, in turn, each in `act`, and lets what it asks for come about. */
export async function sends(shell: StandInShell, ...frames: Frame[]): Promise<void> {
  for (const frame of frames) {
    await act(() => shell.frame(frame));
    // Not `settled`, whose timer waits for the clock that a test of the live rows moves.
    await act(async () => undefined);
  }
}

/** The rows of the table named `table`, but its header's. */
export function rowsIn(table: string): HTMLElement[] {
  return within(screen.getByRole('grid', { name: table }))
    .getAllByRole('row')
    .filter((row) => within(row).queryAllByRole('columnheader').length === 0);
}

/**
 * The words of the cells of each row that the table named `table` shows now, in their order, without
 * what a screen reader doesn't hear, such as initials.
 */
export function wordsIn(table: string): string[][] {
  return rowsIn(table).map((row) =>
    [...within(row).getAllByRole('rowheader'), ...within(row).getAllByRole('gridcell')].map((cell) => {
      const heard = cell.cloneNode(true) as HTMLElement;
      for (const hidden of heard.querySelectorAll('[aria-hidden="true"]')) {
        hidden.remove();
      }
      return heard.textContent ?? '';
    }),
  );
}

/** The words of the cells of each row, as {@link wordsIn} gives them, once the table named `table` shows `count` rows. */
export async function wordsShownIn(table: string, count: number): Promise<string[][]> {
  await screen.findByRole('grid', { name: table });
  await waitFor(() => expect(rowsIn(table)).toHaveLength(count));
  return wordsIn(table);
}

/** The words of the headers of the columns of `grid`, in their order. */
export function columnsOf(grid: HTMLElement): (string | null)[] {
  return within(grid)
    .getAllByRole('columnheader')
    .map((column) => column.textContent);
}
