import { screen, waitFor, within } from '@testing-library/dom';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import {
  ADAM,
  choose,
  chosen,
  field,
  MEMBERS,
  MIA,
  memberRows,
  membersAsked,
  membersRead,
  namesShown,
  OLIVIA,
  searchFor,
} from '../../tests/window/members';
import { expectAccessible } from '../../tests/window/page';
import { AVATAR_PATH, picturePath, pictureShownIn, picturesOfPaths } from '../../tests/window/pictures';
import { removeStandInShell, type StandInShell } from '../../tests/window/shell';
import { read, signedIn } from '../../tests/window/start';
import { chooseInTheSwitcher, control } from '../../tests/window/switcher';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { openTitle } from '../../tests/window/window_frame';
import {
  ACME,
  SIDE_PROJECT,
  workspaceRead,
  workspacesRead,
  workspaceUpdated,
} from '../../tests/window/window_frame_reads';
import { BY_ID, WITHOUT } from '../../tests/window/workspace_again';

afterEach(removeStandInShell);

/** The entry `Members` of the sidebar's section `Workspace`, or `null` where it holds none. */
function entry(): HTMLElement | null {
  const section = screen.queryByRole('navigation', { name: 'This workspace' });
  return section === null ? null : within(section).queryByRole('button', { name: 'Members' });
}

/** Starts the window on a stand-in whose reads of the members give `replies`, in turn, once Acme's page shows. */
async function started(...replies: Parameters<StandInShell['replies']>[1][]): Promise<StandInShell> {
  const shell = shellOfTheWindow(read(), signedIn);
  shell.replies(MEMBERS, ...replies);
  await startTheWindow();
  await screen.findByRole('heading', { level: 1, name: 'Members' });
  return shell;
}

test(
  'members_001_the_open_workspaces_page_members_shows_with_its_entry_in_the_section_workspace',
  IMPORT_BOUND,
  async () => {
    const shell = await started(membersRead(ADAM, OLIVIA));

    expect(await namesShown(2)).toEqual(['Adam Admin', 'Olivia OwnerYou']);
    expect(entry()?.getAttribute('aria-current')).toBe('page');
    expect(shell.requestsOf(MEMBERS)).toEqual([membersAsked()]);
    await expectAccessible(document.getElementById('app') as HTMLElement);
  },
);

test(
  'members_001_the_page_goes_with_its_entry_where_the_permission_to_read_the_members_goes_and_comes_back_with_it',
  IMPORT_BOUND,
  async () => {
    const shell = await started(membersRead(ADAM));
    shell.replies(BY_ID, WITHOUT, workspaceRead(ACME));

    await act(() => shell.frame(workspaceUpdated(ACME.id)));

    await waitFor(() => expect(entry()).toBeNull());
    expect(screen.queryByRole('heading', { level: 1, name: 'Members' })).toBeNull();
    expect(shell.requestsOf(MEMBERS)).toHaveLength(1);
    await act(() => shell.frame(workspaceUpdated(ACME.id)));
    await waitFor(() => expect(entry()).not.toBeNull());
    expect(openTitle()).toBe('Members');
  },
);

test(
  'members_001_a_person_who_may_not_read_the_members_of_the_open_workspace_has_no_page_members_and_none_is_read',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    shell.replies(
      'GET /v1/workspaces',
      workspacesRead({ ...ACME, role: 'member', permissions: ['workspace.read'] }),
    );

    await startTheWindow();

    await waitFor(() => expect(control()).toBeDefined());
    expect(entry()).toBeNull();
    expect(shell.requestsOf(MEMBERS)).toEqual([]);
  },
);

test('members_001_a_person_in_no_workspace_has_no_page_members', IMPORT_BOUND, async () => {
  const shell = shellOfTheWindow(read(), signedIn);
  shell.replies('GET /v1/workspaces', workspacesRead());

  await startTheWindow();

  expect(await screen.findByRole('heading', { name: "You're not in a workspace" })).toBeDefined();
  expect(entry()).toBeNull();
  expect(shell.requestsOf(MEMBERS)).toEqual([]);
});

test(
  'members_009_another_workspace_opens_on_its_own_members_with_no_search_and_every_role',
  IMPORT_BOUND,
  async () => {
    const shell = await started(membersRead(MIA, ADAM), membersRead(ADAM), membersRead(ADAM), {
      kind: 'waits',
    });
    shell.replies('GET /v1/workspaces', workspacesRead(ACME, SIDE_PROJECT));
    await namesShown(2);
    await searchFor('ada');
    await choose('Admin');
    await namesShown(1);

    await chooseInTheSwitcher(SIDE_PROJECT.name);

    await waitFor(() => expect(shell.requestsOf(MEMBERS).at(-1)).toEqual(membersAsked({}, SIDE_PROJECT.id)));
    expect(screen.queryByText('Adam Admin')).toBeNull();
    await act(async () => shell.answerWaiting(MEMBERS, membersRead(OLIVIA)));
    expect(await namesShown(1)).toEqual(['Olivia OwnerYou']);
    expect(field().value).toBe('');
    expect(chosen()).toBe('All');
  },
);

test(
  'members_009_the_pictures_of_the_members_of_the_workspace_before_go_as_another_opens',
  IMPORT_BOUND,
  async () => {
    const mia = { ...MIA, avatar_url: AVATAR_PATH };
    const adam = { ...ADAM, avatar_url: picturePath(1) };
    const shell = shellOfTheWindow(read(), signedIn);
    picturesOfPaths(shell);
    // Adam is a member of both workspaces, and Mia of Acme alone.
    shell.replies(MEMBERS, membersRead(mia, adam), membersRead(adam), membersRead(mia, adam));
    shell.replies('GET /v1/workspaces', workspacesRead(ACME, SIDE_PROJECT));
    const asked = () => shell.inputsOf('picture').map((input) => (input as { path: string }).path);
    const everyPictureShows = async (count: number): Promise<void> => {
      await namesShown(count);
      await waitFor(() => {
        for (const row of memberRows()) {
          expect(pictureShownIn(row)).toMatch(/^blob:/);
        }
      });
    };
    await startTheWindow();
    await everyPictureShows(2);
    expect(asked()).toEqual([AVATAR_PATH, picturePath(1)]);

    await chooseInTheSwitcher(SIDE_PROJECT.name);
    await everyPictureShows(1);
    await chooseInTheSwitcher(ACME.name, SIDE_PROJECT.name);
    await everyPictureShows(2);

    // Mia's went as Side Project opened, and is asked for again.
    expect(asked().filter((path) => path === AVATAR_PATH)).toHaveLength(2);
  },
);
