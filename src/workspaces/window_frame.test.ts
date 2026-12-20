import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { DENIED, GONE } from '../../tests/window/answers';
import { expectAccessible, expectInOrder, focusByKeyboard, toastOf, tooltip } from '../../tests/window/page';
import { removeStandInShell, type StandInShell } from '../../tests/window/shell';
import { created, signInAs } from '../../tests/window/sign_in';
import { read, signedIn } from '../../tests/window/start';
import { IMPORT_BOUND, NOTHING_CHOSEN, shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { accountControlShown } from '../../tests/window/window_frame';
import {
  ACME,
  ACME_LABS,
  SIDE_PROJECT,
  streamClosed,
  workspacesRead,
} from '../../tests/window/window_frame_reads';
import { BY_ID, kept, LIST, LIST_READ, MEMBERS, WITHOUT } from '../../tests/window/workspace_again';
import { answeredOf } from '../../tests/window/workspace_answers';
import type { WorkspaceItem } from '../contract';

afterEach(removeStandInShell);

/** The sidebar of the window's frame, once the window's frame shows. */
async function sidebar(): Promise<HTMLElement> {
  await accountControlShown();
  return screen.findByRole('complementary', { name: 'Sidebar' });
}

/**
 * Fails where the window that the composition file drew, in the element of the ID `app` that
 * `startTheWindow` makes, or the tooltip that shows, where one does, breaks a rule of the
 * accessibility check. Each is checked alone: the tooltip stands outside the window, in React
 * Aria's container of overlays, which no landmark holds, and a check of the body reads that
 * container against the check's rule `region`, which the check tags as a best practice, and with
 * no criterion of WCAG.
 */
async function expectTheWindowAccessible(): Promise<void> {
  await expectAccessible(document.getElementById('app') as HTMLElement);
  const shown = screen.queryByRole('tooltip');
  if (shown !== null) {
    await expectAccessible(shown);
  }
}

/** Has `shell` answer that the person folded the sidebar on this device. */
function folded(shell: StandInShell): void {
  shell.answer('chosen', () => ({ theme: 'system', sidebar_folded: true }));
}

test(
  'workspaces_002_the_workspaces_control_shows_the_open_workspaces_name_and_says_that_it_opens_a_dialog',
  IMPORT_BOUND,
  async () => {
    shellOfTheWindow(read(), signedIn);

    await startTheWindow();

    const control = within(await sidebar()).getByRole('button', { name: 'Acme, switch workspace' });
    expect(within(control).getByText(ACME.name)).toBeDefined();
    expect(control.dataset.placeholder).toBeUndefined();
    expect(control.getAttribute('aria-haspopup')).toBe('dialog');
    expect(control.getAttribute('aria-expanded')).toBe('false');
    expect(within(await sidebar()).queryByRole('button', { name: 'No workspace' })).toBeNull();
    await expectTheWindowAccessible();
  },
);

test(
  'workspaces_002_where_no_workspace_is_open_the_control_is_the_placeholder_no_workspace',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    shell.replies(LIST, workspacesRead());

    await startTheWindow();

    const control = within(await sidebar()).getByRole('button', { name: 'No workspace' });
    expect(within(control).getByText('No workspace')).toBeDefined();
    expect(control.dataset.placeholder).toBe('true');
    expect(control.getAttribute('aria-haspopup')).toBe('dialog');
    await expectTheWindowAccessible();
  },
);

test('workspaces_002_on_the_rail_the_control_shows_the_name_in_a_tooltip', IMPORT_BOUND, async () => {
  const shell = shellOfTheWindow(read(), signedIn);
  folded(shell);

  await startTheWindow();

  await focusByKeyboard(within(await sidebar()).getByRole('button', { name: 'Acme, switch workspace' }));
  await waitFor(() => expect(tooltip()).toBe('Acme'));
  await expectTheWindowAccessible();
});

test('workspaces_002_on_the_rail_the_placeholder_shows_no_workspace_in_a_tooltip', IMPORT_BOUND, async () => {
  const shell = shellOfTheWindow(read(), signedIn);
  folded(shell);
  shell.replies(LIST, workspacesRead());

  await startTheWindow();

  await focusByKeyboard(within(await sidebar()).getByRole('button', { name: 'No workspace' }));
  await waitFor(() => expect(tooltip()).toBe('No workspace'));
  await expectTheWindowAccessible();
});

test('workspaces_002_off_the_rail_the_control_shows_no_tooltip', IMPORT_BOUND, async () => {
  shellOfTheWindow(read(), signedIn);

  await startTheWindow();

  await focusByKeyboard(within(await sidebar()).getByRole('button', { name: 'Acme, switch workspace' }));
  expect(tooltip()).toBeNull();
});

test(
  'workspaces_005_the_workspace_whose_row_the_switcher_pressed_opens_in_the_window_s_frame',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    shell.replies(LIST, workspacesRead(ACME), workspacesRead(ACME, SIDE_PROJECT));

    await startTheWindow();
    await userEvent.click(within(await sidebar()).getByRole('button', { name: 'Acme, switch workspace' }));
    const switcher = await screen.findByRole('dialog', { name: 'Switch workspace' });
    await userEvent.click(await within(switcher).findByRole('option', { name: 'Side Project' }));

    const control = await within(await sidebar()).findByRole('button', {
      name: 'Side Project, switch workspace',
    });
    await waitFor(() => expect(document.activeElement).toBe(control));
    expect(within(control).getByText(SIDE_PROJECT.name)).toBeDefined();
    expect(screen.queryByRole('dialog')).toBeNull();
  },
);

test('workspaces_003_where_no_workspace_is_open_the_column_shows_no_workspace', IMPORT_BOUND, async () => {
  const shell = shellOfTheWindow(read(), signedIn);
  shell.replies(LIST, workspacesRead());

  await startTheWindow();
  await sidebar();

  const column = screen.getByRole('main');
  expect(within(column).getByRole('heading', { level: 1, name: "You're not in a workspace" })).toBeDefined();
  expect(within(column).getByText('Ask the person who runs this to add you to a workspace.')).toBeDefined();
  // No workspace went, so no sentence says which (WORKSPACES-016).
  expect(within(column).queryByText(/You no longer have access/)).toBeNull();
  await expectAccessible(column);
});

test('workspaces_003_where_a_workspace_is_open_the_column_shows_no_no_workspace', IMPORT_BOUND, async () => {
  shellOfTheWindow(read(), signedIn);

  await startTheWindow();
  await sidebar();

  expect(screen.queryByRole('heading', { name: "You're not in a workspace" })).toBeNull();
});

/**
 * Has the window's frame of Acme take the frame that says that the person's access changed, whose
 * read of Acme is refused as of a workspace that the person is in no more, and whose read of the
 * person's workspaces after it answers `next`.
 */
async function acmeWentInTheWindowFrame(shell: StandInShell, next: WorkspaceItem[]): Promise<void> {
  await startTheWindow();
  await sidebar();
  shell.replies(BY_ID, GONE);
  shell.replies(LIST, workspacesRead(...next));
  await act(() => shell.frame(streamClosed('access_changed')));
}

test(
  'workspaces_016_the_window_s_frame_shows_the_toast_that_says_which_workspace_went_and_which_opened',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);

    await acmeWentInTheWindowFrame(shell, [SIDE_PROJECT]);

    expect(await screen.findByRole('button', { name: 'Side Project, switch workspace' })).toBeDefined();
    expect(
      within(toastOf('You no longer have access to Acme')).getByText("You're now in Side Project."),
    ).toBeDefined();
  },
);

test(
  'workspaces_003_no_workspace_shows_the_sentence_that_says_which_workspace_went_above_its_heading',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);

    await acmeWentInTheWindowFrame(shell, []);

    const column = screen.getByRole('main');
    const sentence = await within(column).findByText('You no longer have access to Acme.');
    const heading = within(column).getByRole('heading', { level: 1, name: "You're not in a workspace" });
    expectInOrder(sentence, heading);
    await expectAccessible(column);
  },
);

test(
  'workspaces_021_the_window_gives_the_bridge_the_areas_answers_to_a_refused_permission_and_to_a_workspace_not_found',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    await startTheWindow();
    await sidebar();
    const areaOfTheWindow = await import('../shell');
    const sendMembers = () =>
      areaOfTheWindow
        .send({ operation: MEMBERS, path: { workspace_id: ACME.id } })
        .catch((failure: unknown) => failure);
    shell.replies(MEMBERS, DENIED);
    shell.replies(BY_ID, WITHOUT, GONE);
    shell.replies(LIST, workspacesRead(SIDE_PROJECT));

    expect(await act(sendMembers)).toEqual(answeredOf(DENIED));
    shell.replies(MEMBERS, GONE);
    expect(await act(sendMembers)).toEqual(answeredOf(GONE));
    expect(await screen.findByRole('button', { name: 'Side Project, switch workspace' })).toBeDefined();
  },
);

test(
  'workspaces_011_the_window_opens_the_workspace_that_the_shell_answered_that_the_device_keeps',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    shell.answer('chosen', () => ({ ...NOTHING_CHOSEN, workspace_id: SIDE_PROJECT.id }));
    shell.replies(LIST, workspacesRead(ACME, SIDE_PROJECT));

    await startTheWindow();

    expect(
      await within(await sidebar()).findByRole('button', { name: 'Side Project, switch workspace' }),
    ).toBeDefined();
    expect(shell.requestsOf(LIST)).toEqual([LIST_READ]);
    expect(kept(shell)).toEqual([]);
  },
);

/**
 * Has `shell` answer the read of the person's workspaces with Acme and Side Project, starts the
 * window on it, and fails unless Acme, the first, opens in the window's frame, and the window asks
 * the shell to keep it.
 */
async function expectTheFirstToOpenAndBeKept(shell: StandInShell): Promise<void> {
  shell.replies(LIST, workspacesRead(ACME, SIDE_PROJECT));

  await startTheWindow();

  expect(within(await sidebar()).getByRole('button', { name: 'Acme, switch workspace' })).toBeDefined();
  await waitFor(() => expect(kept(shell)).toEqual([{ choice: { workspace_id: ACME.id } }]));
}

test(
  'workspaces_011_where_the_ask_of_what_the_person_chose_fails_the_first_opens_and_the_device_keeps_it',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    shell.refuse('plugin:shell|chosen');

    await expectTheFirstToOpenAndBeKept(shell);
  },
);

test(
  'workspaces_011_where_what_the_person_chose_names_no_workspace_the_first_opens_and_the_device_keeps_it',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    shell.answer('chosen', () => NOTHING_CHOSEN);

    await expectTheFirstToOpenAndBeKept(shell);
  },
);

test(
  'workspaces_011_the_workspace_that_the_switcher_opened_opens_in_the_window_s_frame_after_a_sign_out_and_a_sign_in',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    shell.answer('chosen', () => ({ ...NOTHING_CHOSEN, workspace_id: ACME_LABS.id }));
    shell.replies(LIST, workspacesRead(ACME), workspacesRead(ACME, SIDE_PROJECT));
    await startTheWindow();
    await userEvent.click(within(await sidebar()).getByRole('button', { name: 'Acme, switch workspace' }));
    const switcher = await screen.findByRole('dialog', { name: 'Switch workspace' });
    await userEvent.click(await within(switcher).findByRole('option', { name: 'Side Project' }));
    await within(await sidebar()).findByRole('button', { name: 'Side Project, switch workspace' });
    await waitFor(() =>
      expect(kept(shell)).toEqual([
        { choice: { workspace_id: ACME.id } },
        { choice: { workspace_id: SIDE_PROJECT.id } },
      ]),
    );

    await act(async () => shell.send('session_ended', null));
    await screen.findByRole('heading', { name: 'Sign in' });
    shell.replies('POST /v1/sessions', created);
    await signInAs(userEvent);

    // The first of the answer is Acme, and the shell answered Acme Labs as the window started.
    expect(
      await within(await sidebar()).findByRole('button', { name: 'Side Project, switch workspace' }),
    ).toBeDefined();
  },
);
