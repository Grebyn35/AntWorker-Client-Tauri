import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { expectDisabled, expectWorking } from '../../tests/window/controls';
import { settled } from '../../tests/window/draw';
import { INVITATIONS, pageOf, RECEIVED, WITH_INVITATIONS } from '../../tests/window/invitations';
import {
  ADAM,
  acmeAs,
  actionsButtonOf,
  askedOf,
  CHANGE,
  choosesIn,
  ENDED,
  MEMBER,
  MEMBERS,
  MIA,
  memberRead,
  membersRead,
  namesShown,
  REMOVE,
  roleButtonOf,
  roleChanged,
  rolesNow,
  sends,
} from '../../tests/window/members';
import { toastOf } from '../../tests/window/page';
import type { StandInShell } from '../../tests/window/shell';
import { read, signedIn } from '../../tests/window/start';
import { chooseInTheSwitcher } from '../../tests/window/switcher';
import { shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import {
  SIDE_PROJECT,
  workspaceRead,
  workspacesRead,
  workspaceUpdated,
} from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { ACME } from '../../tests/window/workspaces';
import type { Permission } from '../contract';

/** Acme, whose owner may do everything with its members, and read its invitations. */
const MANAGED = {
  ...acmeAs('owner'),
  permissions: [...acmeAs('owner').permissions, 'invitations.read' satisfies Permission],
};

/** Opens the page `name` by its entry in the sidebar. */
async function opens(name: string): Promise<void> {
  await userEvent.click(await screen.findByRole('button', { name }));
}

/** Starts the window of a person who owns Acme and Side Project, on the page Members of Acme, which holds Mia, a member of both, and Adam. */
async function started(): Promise<StandInShell> {
  const shell = shellOfTheWindow(read(WITH_INVITATIONS), signedIn);
  shell.replies('GET /v1/workspaces', workspacesRead(MANAGED, { ...SIDE_PROJECT, ...rightsOf() }));
  shell.replies(MEMBERS, membersRead(MIA, ADAM));
  shell.replies(RECEIVED, pageOf(null));
  shell.replies(INVITATIONS, pageOf(null));
  await startTheWindow();
  await opens('Members');
  await namesShown(2);
  return shell;
}

/** Starts the window, as {@link started} does, of a person who gave Mia the role of an admin, whose read of her waits. */
async function changing(): Promise<StandInShell> {
  const shell = await started();
  shell.replies(MEMBER, { kind: 'waits' });
  shell.replies(CHANGE, { kind: 'waits' });
  await choosesIn(roleButtonOf(MIA), 'Admin');
  expect(shell.requestsOf(MEMBER)).toHaveLength(1);
  return shell;
}

/** What the person may do in Side Project: what they may in Acme. */
const rightsOf = () => ({ role: MANAGED.role, permissions: MANAGED.permissions });

/** Fails unless the menus of Mia's row say that the change of her role is under way, where `underWay`, and those of Adam's that none is. */
function expectUnderWay(underWay: boolean): void {
  expectWorking(roleButtonOf(MIA) as HTMLElement, underWay);
  expectDisabled(actionsButtonOf(MIA) as HTMLElement, underWay);
  expectWorking(roleButtonOf(ADAM) as HTMLElement, false);
}

test('members_022_a_change_goes_on_while_another_page_shows_and_the_row_says_so_as_the_page_comes_back', async () => {
  const shell = await changing();
  await opens('Settings');
  expect(screen.queryByRole('grid', { name: 'Members' })).toBeNull();

  await act(async () => shell.answerWaiting(MEMBER, { ...memberRead(MIA), etag: '"7"' }));

  await waitFor(() =>
    expect(shell.requestsOf(CHANGE)).toEqual([
      askedOf(CHANGE, MIA, { body: { role: 'admin' }, if_match: '"7"' }),
    ]),
  );
  await opens('Members');
  await namesShown(2);
  expectUnderWay(true);
  await sends(shell, roleChanged(MIA, 'admin'));
  expect(rolesNow()).toEqual(['Admin', 'Admin']);
  await act(async () => shell.answerWaiting(CHANGE, memberRead(MIA, { role: 'admin' })));
  expectUnderWay(false);
  expect(rolesNow()).toEqual(['Admin', 'Admin']);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('members_022_a_change_goes_on_while_the_other_tab_shows', async () => {
  const shell = await changing();
  await userEvent.click(screen.getByRole('tab', { name: 'Invitations' }));
  await waitFor(() => expect(screen.queryByRole('grid', { name: 'Members' })).toBeNull());
  await act(async () => shell.answerWaiting(MEMBER, { ...memberRead(MIA), etag: '"7"' }));
  await waitFor(() => expect(shell.requestsOf(CHANGE)).toHaveLength(1));

  await userEvent.click(screen.getByRole('tab', { name: 'Members' }));
  expectUnderWay(true);
  await act(async () => shell.answerWaiting(CHANGE, memberRead(MIA, { role: 'admin' })));

  expectUnderWay(false);
  expect(rolesNow()).toEqual(['Admin', 'Admin']);
});

test('members_017_a_change_is_under_way_in_the_row_also_where_its_workspace_opens_again_by_an_id_in_capitals', async () => {
  const shell = await changing();
  await chooseInTheSwitcher(SIDE_PROJECT.name);
  const inCapitals = { ...MANAGED, id: MANAGED.id.toUpperCase() };
  shell.replies('GET /v1/workspaces', workspacesRead(inCapitals, { ...SIDE_PROJECT, ...rightsOf() }));

  await chooseInTheSwitcher(ACME.name, SIDE_PROJECT.name);
  await opens('Members');

  await namesShown(2);
  expectUnderWay(true);
});

test('members_022_what_a_question_asked_for_is_under_way_in_the_row_also_as_the_page_comes_back', async () => {
  const shell = await started();
  shell.replies(MEMBER, memberRead(MIA));
  shell.replies(REMOVE, { kind: 'waits' });
  await choosesIn(actionsButtonOf(MIA), 'Remove from workspace');
  await userEvent.click(await screen.findByRole('button', { name: 'Remove' }));
  shell.replies(BY_ID, workspaceRead(acmeAs('member')), workspaceRead(MANAGED));
  await sends(shell, workspaceUpdated(ACME.id));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  await opens('Settings');
  await sends(shell, workspaceUpdated(ACME.id));

  await opens('Members');

  await namesShown(2);
  expectWorking(actionsButtonOf(MIA) as HTMLElement, true);
  expectDisabled(roleButtonOf(MIA) as HTMLElement, true);
  await act(async () => shell.answerWaiting(REMOVE, ENDED));
  expectWorking(actionsButtonOf(MIA) as HTMLElement, false);
  expect(toastOf('Mia Member removed')).toBeDefined();
});

test('members_022_the_same_members_row_in_another_workspace_says_nothing_of_the_change', async () => {
  const shell = await changing();

  await chooseInTheSwitcher(SIDE_PROJECT.name);
  await opens('Members');
  await namesShown(2);

  expectUnderWay(false);
  await act(async () => shell.answerWaiting(MEMBER, { ...memberRead(MIA), etag: '"7"' }));
  await waitFor(() => expect(shell.requestsOf(CHANGE)).toHaveLength(1));
  await act(async () => shell.answerWaiting(CHANGE, memberRead(MIA, { role: 'admin' })));
  await settled();
  // Side Project's row of her is its own.
  expect(rolesNow()).toEqual(['Member', 'Admin']);
});
