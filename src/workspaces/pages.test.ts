import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import {
  ACME_WITH_LOG,
  ADAM,
  entry,
  LOG,
  logAsked,
  logRead,
  MEMBER,
  memberRead,
  OLIVIA,
  WITH_BOTH,
} from '../../tests/window/audit_log';
import { aFrameDrawn, expectDisabled, expectWorking } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { chooses, closes, opens } from '../../tests/window/entry_list';
import { deferred } from '../../tests/window/page';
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
  GONE,
  LEAVE,
  REMOVE_PICTURE,
  RENAME,
  SET_PICTURE,
  versionOf,
} from '../../tests/window/settings';
import type { StandInShell } from '../../tests/window/shell';
import { expectIcon } from '../../tests/window/sidebar';
import { refusal } from '../../tests/window/sign_in';
import { read, signedIn } from '../../tests/window/start';
import { chooseInTheSwitcher } from '../../tests/window/switcher';
import { picks, uploadsOf } from '../../tests/window/uploads';
import { shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { accountControlShown, openTitle } from '../../tests/window/window_frame';
import {
  answerTheWindowFramesReads,
  workspaceRead,
  workspaceUpdated,
} from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import {
  ACME,
  LIST,
  MEMBERS,
  membersRead,
  NORTHWIND,
  SIDE_PROJECT,
  workspacesRead,
} from '../../tests/window/workspaces';
import type { WorkspaceItem } from '../contract';
import type { ChosenFile } from '../shell';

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
const firstEntry = (): string | null | undefined => {
  const [first] = screen.getAllByRole('navigation');
  return first && within(first).getAllByRole('button')[0]?.textContent;
};

/** Opens the page of the entry `name`. */
async function opensPage(name: string): Promise<void> {
  await userEvent.click(await screen.findByRole('button', { name }));
  expect(openTitle()).toBe(name);
}

test('workspaces_025_the_page_settings_stands_after_the_others_whatever_the_role_and_none_does_in_no_workspace', async () => {
  const owner = acmeAs('owner');
  const withFiles = { ...owner, permissions: [...owner.permissions, 'files.read'] };
  for (const [workspaces, shown] of [
    [[withFiles], ['Members', 'Files', 'Audit log', 'Settings']],
    [[owner], ['Members', 'Audit log', 'Settings']],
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

/** Acme and Side Project of an owner, of whom Acme went, whose read of the person's workspaces after it waits. */
async function acmeWent(): Promise<StandInShell> {
  const other = { ...acmeAs('owner'), ...idOf(SIDE_PROJECT) };
  const shell = await started(acmeAs('owner'), other);
  shell.replies(BY_ID, GONE);
  shell.replies(LIST, { kind: 'waits' }, workspacesRead(acmeAs('owner'), other));
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));
  return shell;
}

test('workspaces_026_the_page_of_a_workspace_that_the_switcher_opened_while_the_persons_workspaces_are_read_is_read_at_once', async () => {
  for (const names of [[SIDE_PROJECT.name], [SIDE_PROJECT.name, ACME.name]]) {
    const shell = await acmeWent();
    let from: string = ACME.name;
    for (const name of names) {
      await chooseInTheSwitcher(name, from);
      from = name;
    }
    shell.replies(BY_ID, versionOf(1, 'owner', from === ACME.name ? {} : idOf(SIDE_PROJECT)));

    await opensPage('Settings');

    const field = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Workspace name' });
    expect(field.value).toBe(from);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_027_a_change_of_a_workspace_that_opened_while_the_persons_workspaces_are_read_shows_at_once', async () => {
  const shell = await acmeWent();
  await chooseInTheSwitcher(SIDE_PROJECT.name);
  const renamed = { ...idOf(SIDE_PROJECT), name: 'Moonshot' };
  shell.replies(BY_ID, versionOf(1, 'owner', idOf(SIDE_PROJECT)), { kind: 'waits' });
  shell.replies(RENAME, versionOf(2, 'owner', renamed));
  await opensPage('Settings');

  await userEvent.click(await screen.findByRole('button', { name: 'Save' }));

  expect(await screen.findByRole('button', { name: 'Moonshot, switch workspace' })).toBeDefined();
});

test('workspaces_033_a_picture_that_is_chosen_once_another_workspace_or_none_is_open_names_no_version', async () => {
  const other = { ...acmeAs('owner'), ...idOf(SIDE_PROJECT) };
  for (const opensMeanwhile of [
    async (shell: StandInShell) => {
      shell.replies(BY_ID, versionOf(7, 'owner', idOf(SIDE_PROJECT)));
      await chooseInTheSwitcher(SIDE_PROJECT.name);
      await opensPage('Settings');
      await screen.findByRole('button', { name: 'Upload picture' });
    },
    async (shell: StandInShell) => {
      shell.replies(BY_ID, GONE);
      shell.replies(LIST, workspacesRead());
      await act(() => shell.frame(workspaceUpdated(ACME.id)));
      await screen.findByRole('heading', { name: "You're not in a workspace" });
    },
    async (shell: StandInShell) => {
      shell.replies(BY_ID, GONE);
      shell.replies(LIST, { kind: 'no_answer' });
      await act(() => shell.frame(workspaceUpdated(ACME.id)));
      await screen.findByRole('button', { name: 'Try again' });
    },
  ]) {
    const shell = await started(acmeAs('owner'), other);
    const picked = deferred<ChosenFile>();
    shell.answer('choose_file', () => picked.promise);
    shell.replies(SET_PICTURE, versionOf(2));
    await opensPage('Settings');
    await userEvent.click(await screen.findByRole('button', { name: 'Upload picture' }));
    await opensMeanwhile(shell);

    await act(async () => picked.resolve({ file: 6, name: 'logo.png', size: 90_000 }));

    await waitFor(() => expect(uploadsOf(shell)).toHaveLength(1));
    const request = { operation: SET_PICTURE, path: { workspace_id: ACME.id } };
    expect(uploadsOf(shell)[0]?.request).toEqual(request);
    undrawAndRemoveStandInShell();
  }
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
  // Once the page has read the invitations that wait for the person.
  await userEvent.click(await screen.findByRole('button', { name: 'Create workspace' }));
  await screen.findByRole('dialog', { name: 'Create a workspace' });

  await userEvent.keyboard('Northwind{Enter}');

  expect(await screen.findByRole('button', { name: 'Northwind, switch workspace' })).toBeDefined();
  expect(openTitle()).toBe(firstEntry());
  await settled();
  expect(shell.requestsOf(BY_ID)).toEqual([]);
});

test('workspaces_042_the_pictures_that_the_dialog_showed_go_as_another_workspace_opens', async () => {
  const shell = await started(acmeAs('owner'), { ...acmeAs('owner'), ...idOf(SIDE_PROJECT) });
  const opensTheDialog = async (of: string): Promise<void> => {
    await opensPage('Settings');
    // The page Members, which the workspace opens on, shows no picture, so that the dialog's are its own.
    shell.replies(MEMBERS, membersRead({ ...ADAM, avatar_url: AVATAR_PATH }));
    await userEvent.click(await screen.findByRole('button', { name: 'Transfer ownership' }));
    const dialog = await screen.findByRole('dialog', { name: `Transfer ownership of ${of}` });
    await waitFor(() => expect(pictureShownIn(dialog)).toMatch(/^blob:/));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    shell.replies(MEMBERS, membersRead(ADAM));
  };
  await opensTheDialog(ACME.name);
  const pictures = shell.inputsOf('picture').length;
  shell.replies(BY_ID, versionOf(1, 'owner', idOf(SIDE_PROJECT)));

  await chooseInTheSwitcher(SIDE_PROJECT.name);
  await opensTheDialog(SIDE_PROJECT.name);

  expect(shell.inputsOf('picture')).toHaveLength(pictures + 1);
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

test('workspaces_056_the_filter_goes_with_its_permission_and_gives_the_focus_that_it_holds_to_the_first', async () => {
  for (const isOpen of [true, false]) {
    const shell = await started(ACME_WITH_LOG);
    await opensPage('Audit log');
    const others = isOpen ? { action: ['member.removed'], from: expect.any(String) } : {};
    if (isOpen) {
      await opens('All actions', 'Actions');
      await chooses('Removed a member');
      await closes();
      await opens('Any time', 'When');
      await chooses('Last 7 days', 'radio');
      await closes();
      shell.replies(MEMBERS, membersRead(OLIVIA));
      const popover = await opens('Anyone', 'Members');
      await userEvent.click(await within(popover).findByRole('checkbox'));
      expect(shell.requestsOf(LOG).at(-1)).toEqual(logAsked({ ...others, actor_user_id: [OLIVIA.user_id] }));
    } else {
      (await screen.findByRole('button', { name: 'Anyone' })).focus();
    }
    const permissions = ACME_WITH_LOG.permissions.filter((name) => name !== 'members.read');
    shell.replies(BY_ID, versionOf(1, 'admin', { permissions }));

    await act(() => shell.frame(workspaceUpdated(ACME.id)));

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /^(Anyone|1 person)$/, hidden: true })).toBeNull(),
    );
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: isOpen ? '1 action' : 'All actions' }),
      ),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    // Nor is the list filtered any more by who was chosen in it, and still by the others.
    await waitFor(() => expect(shell.requestsOf(LOG).at(-1)).toEqual(logAsked(others)));
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_050_the_page_goes_with_the_permission_also_while_its_filter_of_who_did_it_is_open', async () => {
  const shell = await started(ACME_WITH_LOG);
  await opensPage('Audit log');
  await opens('Anyone', 'Members');
  // An error of a frame's own reaches the page alone, and fails no test by itself.
  const thrown: string[] = [];
  const takes = ({ message }: ErrorEvent) => thrown.push(message);
  window.addEventListener('error', takes);
  shell.replies(BY_ID, versionOf(1, 'member', { permissions: ['workspace.read'] }));

  await act(() => shell.frame(workspaceUpdated(ACME.id)));

  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Audit log' })).toBeNull());
  await aFrameDrawn();
  await aFrameDrawn();
  window.removeEventListener('error', takes);
  expect(thrown).toEqual([]);
  expect(screen.queryByRole('dialog')).toBeNull();
  // Another page stands in its place, which one is the product's to say.
  expect(openTitle()).not.toBe('Audit log');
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
  // The icon that stands over the words where nothing matches, too (WORKSPACES-051).
  expectIcon(await screen.findByRole('button', { name: 'Audit log' }), 'ClipboardCheck');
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

/** Presses `Leave workspace` on the page Settings of the workspace `name`, and then in the confirmation. */
async function leaves(name: string): Promise<void> {
  await opensPage('Settings');
  await userEvent.click(await screen.findByRole('button', { name: 'Leave workspace' }));
  const asks = await screen.findByRole('alertdialog', { name: `Leave ${name}?` });
  await userEvent.click(within(asks).getByRole('button', { name: 'Leave workspace' }));
}

test('workspaces_039_nothing_says_that_either_of_two_workspaces_went_that_the_person_left_at_once', async () => {
  const shell = await started(acmeAs('admin'), { ...acmeAs('admin'), ...idOf(SIDE_PROJECT) });
  shell.replies(BY_ID, versionOf(1, 'admin'), versionOf(1, 'admin', idOf(SIDE_PROJECT)));
  shell.replies(LEAVE, { kind: 'waits' }, ENDED);
  await leaves('Acme');
  // Under the confirmation, which holds the window for the person until the request has ended.
  await act(async () => screen.getByRole('button', { name: 'Members', hidden: true }).click());
  await chooseInTheSwitcher(SIDE_PROJECT.name);
  shell.replies(LIST, { kind: 'waits' });
  await leaves('Side Project');
  shell.replies(BY_ID, versionOf(1, 'admin', idOf(NORTHWIND)));

  await act(async () => shell.answerWaiting(LEAVE, ENDED));
  await act(async () =>
    shell.answerWaiting(LIST, workspacesRead({ ...acmeAs('admin'), ...idOf(NORTHWIND) })),
  );

  expect(await screen.findByRole('button', { name: 'Northwind, switch workspace' })).toBeDefined();
  await settled();
  expect(openTitle()).toBe(firstEntry());
  expect(screen.queryByText(/^You no longer have access/)).toBeNull();
});

test('workspaces_039_the_page_of_the_workspace_that_was_left_gives_way_to_the_next_ones_first', async () => {
  const shell = await started(acmeAs('admin'), SIDE_PROJECT);
  shell.replies(BY_ID, versionOf(1, 'admin'));
  shell.replies(LEAVE, ENDED);
  shell.replies(LIST, workspacesRead(SIDE_PROJECT));

  await leaves('Acme');

  const control = await screen.findByRole('button', { name: 'Side Project, switch workspace' });
  expect(openTitle()).toBe(firstEntry());
  expect(openTitle()).not.toBe('Settings');
  await waitFor(() => expect(document.activeElement).toBe(control));
});

test('workspaces_028_a_request_is_under_way_also_where_its_workspace_opens_again_by_an_id_in_capitals', async () => {
  const shell = await started(acmeAs('admin'), SIDE_PROJECT);
  shell.replies(BY_ID, versionOf(1, 'admin'));
  shell.replies(LEAVE, { kind: 'waits' });
  await leaves('Acme');
  await act(async () => screen.getByRole('button', { name: 'Members', hidden: true }).click());
  await chooseInTheSwitcher(SIDE_PROJECT.name);
  const inCapitals = { ...acmeAs('admin'), id: ACME.id.toUpperCase() };
  shell.replies(LIST, workspacesRead(inCapitals, SIDE_PROJECT));

  await chooseInTheSwitcher(ACME.name, SIDE_PROJECT.name);
  await opensPage('Settings');

  expectWorking(await screen.findByRole('button', { name: 'Leave workspace' }), true);
});
