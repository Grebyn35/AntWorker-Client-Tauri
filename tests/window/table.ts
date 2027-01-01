// What the window tests of a page that shows a list in a table share (TEST-07): the sending of frames
// to it, and how a test reads the rows of its table, by the table's name.

import { screen, waitFor, within } from '@testing-library/dom';
import { act } from 'react';
import { expect } from 'vitest';
import type { Frame } from '../../src/contract';
import type { StandInShell } from './shell';

/** Sends `frames` to the page on `shell`, in turn, each in `act`, and lets what it asks for come about. */
export async function sends(shell: StandInShell, ...frames: Frame[]): Promise<void> {
  for (const frame of frames) {
    await act(() => shell.frame(frame));
    // Not `settled`, whose timer waits for the clock that a test of the live rows moves.
    await act(async () => undefined);
  }
}

/** The rows of the table named `table`, but its header's. */
export function rowsIn(table: string | RegExp): HTMLElement[] {
  return within(screen.getByRole('grid', { name: table }))
    .getAllByRole('row')
    .filter((row) => within(row).queryAllByRole('columnheader').length === 0);
}

/**
 * The words of the cells of each row that the table named `table` shows now, in their order, without
 * what a screen reader doesn't hear, such as initials.
 */
export function wordsIn(table: string | RegExp): string[][] {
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
export async function wordsShownIn(table: string | RegExp, count: number): Promise<string[][]> {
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

/** Gives the focus to a row of the table of still bars that shows, which Tab reaches too. */
export function focusRowOfBars(): void {
  const row = screen.getAllByRole('rowheader', { name: 'Loading' })[0]?.closest<HTMLElement>('[role="row"]');
  act(() => row?.focus());
  expect(document.activeElement).toBe(row);
}
