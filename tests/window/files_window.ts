// What the window tests share that open the page Files in the whole window (TEST-07): the stand-in of a
// person whose workspaces have files, the page's entry in the sidebar, and an upload from the page.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect } from 'vitest';
import type { WorkspaceItem } from '../../src/contract';
import { filesShown, WITH_FILES } from './file_list';
import { FILES, filesRead, MEMBER, memberRead, OLIVIA, REPORT, UPLOAD_FILE } from './files';
import type { Reply, StandInShell } from './shell';
import { read, signedIn } from './start';
import { BUDGET, chooses, dialogsButton, picks } from './uploads';
import { shellOfTheWindow, startTheWindow } from './window';
import { LIST, workspacesRead } from './workspaces';

/**
 * The stand-in of the window of a person in `workspaces`, of which the first opens, in a deployment
 * that offers `offered`, whose reads of the files give the report, and those of a member Olivia.
 */
export function shellWithFiles(offered = WITH_FILES, ...workspaces: WorkspaceItem[]): StandInShell {
  const shell = shellOfTheWindow(read(offered), signedIn);
  shell.replies(LIST, workspacesRead(...workspaces));
  shell.replies(FILES, filesRead(REPORT));
  shell.replies(MEMBER, memberRead(OLIVIA));
  return shell;
}

/** The entry `Files` of the sidebar's section `Workspace`, or `null` where it holds none. */
export function filesEntry(): HTMLElement | null {
  const section = screen.queryByRole('navigation', { name: 'This workspace' });
  return section === null ? null : within(section).queryByRole('button', { name: 'Files' });
}

/** Opens the page Files by its entry, once that shows. */
export async function openFiles(): Promise<void> {
  await waitFor(() => expect(filesEntry()).not.toBeNull());
  await userEvent.click(filesEntry() as HTMLElement);
}

/** Starts the window, whose stand-in gives one file, and opens the page Files, which shows it. */
export async function startOnFiles(): Promise<void> {
  await startTheWindow();
  await openFiles();
  await filesShown(1);
}

/** Uploads the budget to Acme from the page Files, which is open, and has `shell` answer the upload with `reply`. */
export async function uploadsTheBudget(shell: StandInShell, reply: Reply): Promise<void> {
  picks(shell, BUDGET);
  shell.replies(UPLOAD_FILE, reply);
  await userEvent.click(await screen.findByRole('button', { name: 'Upload file' }));
  await screen.findByRole('dialog', { name: 'Upload a file to Acme' });
  await chooses(BUDGET);
  await userEvent.click(dialogsButton('Upload'));
}
