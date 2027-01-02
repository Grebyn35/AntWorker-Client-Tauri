import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { expectWorking } from '../../tests/window/controls';
import {
  acmeAs,
  actionsButtonOf,
  bell,
  HOLDINGS,
  INVITATIONS,
  pageOf,
  RECEIVED,
  rowsShown,
  SEND_AGAIN,
  WITH_INVITATIONS,
  workspacesNow,
  ZOE,
} from '../../tests/window/invitations';
import { choosesIn } from '../../tests/window/row_menus';
import type { StandInShell } from '../../tests/window/shell';
import { capabilities, read, signedIn } from '../../tests/window/start';
import { shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { LIST, workspacesRead } from '../../tests/window/workspaces';
import type { Capabilities, WorkspaceItem } from '../contract';

/** Starts the window of a person who is in `workspaces`, in a deployment that offers `offered`, one of whose invitations waits for them, as Zoe's does in Acme. */
async function windowOf(offered: Capabilities, ...workspaces: WorkspaceItem[]): Promise<StandInShell> {
  const shell = shellOfTheWindow(read(offered), signedIn);
  shell.replies(LIST, workspacesRead(...workspaces));
  shell.replies(INVITATIONS, pageOf(null, ZOE));
  shell.replies(RECEIVED, pageOf(null, HOLDINGS));
  await startTheWindow();
  await screen.findByRole('button', { name: /, account menu$/ });
  return shell;
}

test('invitations_023_the_composition_file_gives_the_window_the_bell_and_the_page_members_the_tab', async () => {
  await windowOf(WITH_INVITATIONS, acmeAs('owner'));

  await waitFor(() => expect(bell().getAttribute('aria-label')).toBe('Notifications, 1 waiting'));
  screen.getByRole('button', { name: 'Members' }).click();
  expect(await screen.findByRole('tab', { name: 'Invitations 1' })).toBeDefined();
  expect(screen.getByRole('button', { name: 'Invite people' })).toBeDefined();
});

test('invitations_023_a_deployment_without_invitations_has_no_bell_and_reads_none', async () => {
  const shell = await windowOf(capabilities, acmeAs('owner'));
  screen.getByRole('button', { name: 'Members' }).click();
  await screen.findByRole('grid', { name: 'Members' });

  expect(bell()).toBeNull();
  expect(screen.queryByRole('button', { name: 'Invite people' })).toBeNull();
  expect([shell.requestsOf(RECEIVED), shell.requestsOf(INVITATIONS)]).toEqual([[], []]);
});

test('invitations_032_the_composition_file_gives_no_workspace_the_invitations', async () => {
  await windowOf(WITH_INVITATIONS);

  await waitFor(() => expect(workspacesNow()).toEqual(['Acme Holdings']));
  expect(screen.getByText('Create one, or accept an invitation.')).toBeDefined();
});

test('invitations_016_what_was_asked_of_an_invitation_shows_as_under_way_where_the_person_comes_back_to_the_page', async () => {
  const shell = await windowOf(WITH_INVITATIONS, acmeAs('owner'));
  shell.replies(SEND_AGAIN, { kind: 'waits' });
  const opensTheTab = async (): Promise<void> => {
    await userEvent.click(screen.getByRole('button', { name: 'Members' }));
    await userEvent.click(await screen.findByRole('tab', { name: 'Invitations 1' }));
    await rowsShown(1);
  };
  await opensTheTab();
  await choosesIn(actionsButtonOf(ZOE), 'Send again');

  await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
  await screen.findByRole('heading', { name: 'Settings', level: 1 });
  await opensTheTab();

  expectWorking(actionsButtonOf(ZOE) as HTMLElement, true);
});
