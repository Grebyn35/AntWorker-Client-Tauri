import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import {
  ACME_WITH_LOG,
  entry,
  LOG,
  logAsked,
  logRead,
  MEMBER,
  memberRead,
  OLIVIA,
  WITH_BOTH,
} from '../../tests/window/audit_log';
import { expectDisabled, expectWorking } from '../../tests/window/controls';
import { settled } from '../../tests/window/draw';
import { chooses, closes, opens } from '../../tests/window/entry_list';
import {
  AVATAR_PATH,
  pictureShownIn,
  picturesOfPaths,
  WORKSPACE_PICTURE_PATH,
} from '../../tests/window/pictures';
import {
  acmeAs,
  button,
  ENDED,
  LEAVE,
  REMOVE_PICTURE,
  RENAME,
  SET_PICTURE,
  versionOf,
} from '../../tests/window/settings';
import type { StandInShell } from '../../tests/window/shell';
import { refusal } from '../../tests/window/sign_in';
import { read, signedIn } from '../../tests/window/start';
import { chooseInTheSwitcher } from '../../tests/window/switcher';
import { picks } from '../../tests/window/uploads';
import { shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { accountControlShown, openTitle } from '../../tests/window/window_frame';
import {
  answerTheWindowFramesReads,
  workspaceRead,
  workspaceUpdated,
} from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { ACME, LIST, NORTHWIND, SIDE_PROJECT, workspacesRead } from '../../tests/window/workspaces';
import type { WorkspaceItem } from '../contract';

/** Starts the window of a person in `workspaces`, of which the first opens, whose log holds one entry. */
async function started(...workspaces: WorkspaceItem[]): Promise<StandInShell> {
  const features = { ...WITH_BOTH.features, workspace_creation: true };
  const shell = shellOfTheWindow(read({ ...WITH_BOTH, features }), signedIn);
  answerTheWindowFramesReads(shell, { workspaces: workspacesRead(...workspaces) });
  shell.replies(LOG, logRead(entry(0)));
  shell.replies(MEMBER, memberRead(OLIVIA, { avatar_url: AVATAR_PATH }));
  shell.replies(BY_ID, versionOf(1));
  picturesOfPaths(shell);
  await startTheWindow();
  await accountControlShown();
  return shell;
}

/** The pages of the section `Workspace`, beside which a product may have some of its own. */
const PAGES = ['Members', 'Files', 'Audit log', 'Settings'];

/** The words of the entries of {@link PAGES} in the section `Workspace`, in their order. */
const entries = (): (string | null)[] => {
  const section = screen.queryByRole('navigation', { name: 'This workspace' });
  const shown = section === null ? [] : within(section).getAllByRole('button');
  return shown.map(({ textContent }) => textContent).filter((words) => PAGES.includes(words ?? ''));
};

/** The words of the first entry of the sidebar. */
const firstEntry = (): string | null | undefined => document.querySelector('nav button')?.textContent;

/** Opens the page of the entry `name`. */
async function opensPage(name: string): Promise<void> {
  await userEvent.click(await screen.findByRole('button', { name }));
  expect(openTitle()).toBe(name);
}

test('workspaces_025_the_page_settings_stands_after_the_others_whatever_the_role_and_none_does_in_no_workspace', async () => {
  for (const [workspaces, shown] of [
    [[acmeAs('owner')], ['Members', 'Audit log', 'Settings']],
    [[acmeAs('member')], ['Members', 'Settings']],
    [[], []],
  ] as const) {
    await started(...workspaces);

    await waitFor(() => expect(entries()).toEqual(shown));
  }
});

test('workspaces_025_another_workspaces_page_is_another_with_nothing_typed', async () => {
  const shell = await started(acmeAs('owner'), { ...acmeAs('owner'), ...idOf(SIDE_PROJECT) });
  await opensPage('Settings');
  const field = (): HTMLInputElement => screen.getByRole('textbox', { name: 'Workspace name' });
  await waitFor(() => expect(field().value).toBe('Acme'));
  await userEvent.type(field(), ' Ltd');
  shell.replies(BY_ID, versionOf(1, 'owner', idOf(SIDE_PROJECT)), versionOf(1));

  await chooseInTheSwitcher(SIDE_PROJECT.name);
  await opensPage('Settings');

  await waitFor(() => expect(field().value).toBe('Side Project'));
  await chooseInTheSwitcher(ACME.name, SIDE_PROJECT.name);
  await opensPage('Settings');
  await waitFor(() => expect(field().value).toBe('Acme'));
});

/** What tells `workspace` from another: its ID, its name, and when the person joined it. */
function idOf({ id, name, joined_at }: WorkspaceItem): Pick<WorkspaceItem, 'id' | 'name' | 'joined_at'> {
  return { id, name, joined_at };
}

test('workspaces_025_another_workspaces_page_shows_nothing_of_what_is_under_way_in_the_one_before', async () => {
  const withPicture = { picture_url: WORKSPACE_PICTURE_PATH };
  const shell = await started(acmeAs('owner'), { ...acmeAs('owner'), ...idOf(SIDE_PROJECT) });
  shell.replies(BY_ID, versionOf(1, 'owner', withPicture));
  shell.replies(RENAME, { kind: 'waits' });
  shell.replies(REMOVE_PICTURE, { kind: 'waits' });
  await opensPage('Settings');
  await userEvent.click(await screen.findByRole('button', { name: 'Remove' }));
  await userEvent.click(button('Save'));
  expectWorking(button('Save'), true);
  expectWorking(button('Remove'), true);
  shell.replies(BY_ID, versionOf(1, 'owner', { ...idOf(SIDE_PROJECT), ...withPicture }));

  await chooseInTheSwitcher(SIDE_PROJECT.name);
  await opensPage('Settings');

  expectWorking(await screen.findByRole('button', { name: 'Remove' }), false);
  expectWorking(button('Save'), false);
  expectDisabled(button('Upload picture'), false);
});

test('workspaces_034_the_line_of_a_picture_stays_with_its_workspace_and_so_does_the_choice_of_one', async () => {
  const shell = await started(acmeAs('owner'), { ...acmeAs('owner'), ...idOf(SIDE_PROJECT) });
  picks(shell, { file: 6, name: 'logo.png', size: 90_000 });
  shell.replies(SET_PICTURE, refusal(422, 'workspaces.picture_not_image'));
  await opensPage('Settings');
  await userEvent.click(await screen.findByRole('button', { name: 'Upload picture' }));
  const line = 'That file is not an image. Choose a PNG, JPEG, GIF or WebP image.';
  expect(await screen.findByText(line)).toBeDefined();
  shell.replies(BY_ID, versionOf(1, 'owner', idOf(SIDE_PROJECT)), versionOf(1));

  await chooseInTheSwitcher(SIDE_PROJECT.name);
  await opensPage('Settings');

  const upload = await screen.findByRole('button', { name: 'Upload picture' });
  expect(screen.queryByText(line)).toBeNull();
  shell.answer('choose_file', () => new Promise(() => undefined));
  await userEvent.click(upload);
  expectWorking(button('Upload picture'), true);
  await chooseInTheSwitcher(ACME.name, SIDE_PROJECT.name);
  await opensPage('Settings');
  expectWorking(await screen.findByRole('button', { name: 'Upload picture' }), false);
  expect(screen.getByText(line)).toBeDefined();
});

test('workspaces_048_a_workspace_that_the_person_creates_on_no_workspace_opens', async () => {
  const shell = await started();
  const created = { ...acmeAs('owner'), ...idOf(NORTHWIND) };
  shell.replies('POST /v1/workspaces', { ...workspaceRead(created), status: 201 });
  await userEvent.click(button('Create workspace'));
  await screen.findByRole('dialog', { name: 'Create a workspace' });

  await userEvent.keyboard('Northwind{Enter}');

  expect(await screen.findByRole('button', { name: 'Northwind, switch workspace' })).toBeDefined();
  expect(openTitle()).toBe(firstEntry());
  await settled();
  expect(shell.requestsOf(BY_ID)).toEqual([]);
});

test('workspaces_050_the_page_audit_log_goes_with_the_permission_and_comes_back_with_it', async () => {
  const shell = await started(ACME_WITH_LOG);
  await opensPage('Audit log');
  await screen.findByRole('grid', { name: 'Audit log' });
  shell.replies(BY_ID, versionOf(1, 'member'), versionOf(1));

  await act(() => shell.frame(workspaceUpdated(ACME.id)));

  await waitFor(() => expect(entries()).toEqual(['Members', 'Settings']));
  expect(screen.queryByRole('heading', { name: 'Audit log' })).toBeNull();
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(entries()).toEqual(['Members', 'Audit log', 'Settings']));
});

test('workspaces_050_no_log_is_read_where_the_person_may_not_or_is_in_no_workspace', async () => {
  for (const workspaces of [[acmeAs('member')], []]) {
    const shell = await started(...workspaces);

    expect(entries()).not.toContain('Audit log');
    expect(shell.requestsOf(LOG)).toEqual([]);
  }
});

test('workspaces_050_another_workspaces_page_reads_its_own_log_with_no_filter_and_its_own_pictures', async () => {
  const shell = await started(ACME_WITH_LOG, { ...ACME_WITH_LOG, ...idOf(SIDE_PROJECT) });
  await opensPage('Audit log');
  const table = await screen.findByRole('grid', { name: 'Audit log' });
  await waitFor(() => expect(pictureShownIn(table)).toMatch(/^blob:/));
  const pictures = shell.inputsOf('picture').length;
  await opens('All actions', 'Actions');
  await chooses('Removed a member');
  await closes();

  await chooseInTheSwitcher(SIDE_PROJECT.name);
  await opensPage('Audit log');

  await screen.findByRole('grid', { name: 'Audit log' });
  expect(shell.requestsOf(LOG).at(-1)).toEqual(logAsked({}, SIDE_PROJECT.id));
  expect(screen.getByRole('button', { name: 'All actions' })).toBeDefined();
  await waitFor(() => expect(shell.inputsOf('picture')).toHaveLength(pictures + 1));
});

test('workspaces_039_the_page_of_the_workspace_that_was_left_gives_way_to_the_next_ones_first', async () => {
  const shell = await started(acmeAs('admin'), SIDE_PROJECT);
  shell.replies(BY_ID, versionOf(1, 'admin'));
  await opensPage('Settings');
  await userEvent.click(await screen.findByRole('button', { name: 'Leave workspace' }));
  shell.replies(LEAVE, ENDED);
  shell.replies(LIST, workspacesRead(SIDE_PROJECT));

  const asks = await screen.findByRole('alertdialog', { name: 'Leave Acme?' });
  await userEvent.click(within(asks).getByRole('button', { name: 'Leave workspace' }));

  const control = await screen.findByRole('button', { name: 'Side Project, switch workspace' });
  expect(openTitle()).toBe(firstEntry());
  expect(openTitle()).not.toBe('Settings');
  await waitFor(() => expect(document.activeElement).toBe(control));
});
