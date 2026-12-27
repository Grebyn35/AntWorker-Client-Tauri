// What the window tests of the uploads share (TEST-07): two files that a person picks in the
// system's file picker, for which the stand-in for the shell answers, the shell's word of how far an
// upload is, the numbers of the uploads that the window sent, and what a test does in the dialog
// that uploads a file.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import type { UploadRequest } from '../../src/contract';
import type { ChosenFile } from '../../src/shell';
import type { StandInShell } from './shell';

/** The files that a person picks, as the shell gives the window each. */
export const BUDGET: ChosenFile = { file: 4, name: 'budget.xlsx', size: 640_000 };
export const SETUP: ChosenFile = { file: 5, name: 'setup.exe', size: 12_000 };

/**
 * Has the system's file picker of `shell` give `picked`, in turn: a file, or `null` where the person
 * picks none, and each time after the last the last.
 */
export function picks(shell: StandInShell, ...picked: (ChosenFile | null)[]): void {
  const left = [...picked];
  shell.answer('choose_file', () => (left.length > 1 ? left.shift() : left[0]));
}

/** An upload, as the window sends it to the shell. */
interface SentUpload {
  readonly request: UploadRequest;
  readonly file: number;
  readonly transfer: number;
}

/** The uploads that the window sent to `shell`, in the order in which it sent them. */
export function uploadsOf(shell: StandInShell): SentUpload[] {
  return shell.inputsOf('upload') as SentUpload[];
}

/** Tells the window that the upload at `at` of those that it sent to `shell`, counted from 0, is at `percent`. */
export async function goes(shell: StandInShell, at: number, percent: number): Promise<void> {
  const transfer = uploadsOf(shell)[at]?.transfer;
  await act(() => shell.send('transfer', { transfer, percent }));
}

/** The dialog that uploads a file, which is open. */
export function uploadDialog(): HTMLElement {
  return screen.getByRole('dialog', { name: /^Upload (a file )?to / });
}

/** The button named `name` of the dialog that uploads a file. */
export function dialogsButton(name: string): HTMLElement {
  return within(uploadDialog()).getByRole('button', { name });
}

/** Presses `Choose a file` in the dialog, and waits until it shows `chosen`, which the picker gave. */
export async function chooses({ name }: ChosenFile): Promise<void> {
  await userEvent.click(dialogsButton('Choose a file'));
  await waitFor(() => within(uploadDialog()).getByText(name));
}
