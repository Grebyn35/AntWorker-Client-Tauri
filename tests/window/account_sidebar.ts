// What the window tests share that open the Account sidebar in the whole window (TEST-07).

import { screen, within } from '@testing-library/dom';
import type { Capabilities, WorkspaceItem } from '../../src/contract';
import { read, signedIn } from './start';
import { shellOfTheWindow, startTheWindow } from './window';
import { accountControlShown, toAccount } from './window_frame';
import { LIST, workspacesRead } from './workspaces';

/**
 * Starts the window of a person in `workspaces`, in a deployment that offers `offered`, opens the Account
 * sidebar, and gives its entries, in their order.
 */
export async function accountEntries(
  offered: Capabilities,
  workspaces: readonly WorkspaceItem[],
): Promise<HTMLElement[]> {
  const shell = shellOfTheWindow(read(offered), signedIn);
  shell.replies(LIST, workspacesRead(...workspaces));
  await startTheWindow();
  await accountControlShown();
  await toAccount();
  return within(await screen.findByRole('navigation', { name: 'Account' })).getAllByRole('button');
}
