import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { GONE } from '../../tests/window/answers';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { opened } from '../../tests/window/start';
import { chooseInTheSwitcher, openSwitcher } from '../../tests/window/switcher';
import {
  ACME,
  ACME_LABS,
  membershipCreated,
  SIDE_PROJECT,
  streamClosed,
  workspaceRead,
  workspacesRead,
  workspaceTransferred,
  workspaceUpdated,
} from '../../tests/window/window_frame_reads';
import {
  acmeOpen,
  acmeReadAgainUnderWay,
  acmeWent,
  BY_ID,
  LIST,
  OTHER_REASONS,
  readOf,
} from '../../tests/window/workspace_again';
import type { Frame } from '../contract';
import { holdKeptWorkspace } from './index';

beforeEach(() => holdKeptWorkspace(null));
afterEach(undrawAndRemoveStandInShell);

/** The read of Side Project by its ID that gives its new name. */
const RENAMED = workspaceRead(SIDE_PROJECT, { name: 'Moonshot' });

/** The answer of one read of the person's workspaces that holds Acme and Side Project, an object of its own for each. */
const both = () => workspacesRead(ACME, SIDE_PROJECT);

/** Has the window take each of `frames`, in turn, on `shell`, and lets what each asks for come about. */
async function takes(shell: StandInShell, frames: readonly Frame[]): Promise<void> {
  for (const frame of frames) {
    await act(async () => shell.frame(frame));
    await settled();
  }
}

/**
 * Draws the area with Acme open and the switcher open, whose list shows Acme and Side Project, has
 * the window take `frames`, for the first of which that has the list read again that read gets
 * `reply`, and those after it too, and presses Side Project's row. Gives the stand-in, whose reads
 * of a workspace by its ID give Side Project's new name.
 */
async function sideProjectPressedAfter(frames: readonly Frame[], reply: Reply): Promise<StandInShell> {
  // The window holds the workspace that opened last, as the one before this one of a loop.
  holdKeptWorkspace(null);
  const shell = await acmeOpen(RENAMED);
  shell.replies(LIST, both(), reply);
  const switcher = await openSwitcher();
  const row = await within(switcher).findByRole('option', { name: SIDE_PROJECT.name });
  await takes(shell, frames);
  await userEvent.click(row);
  return shell;
}

/**
 * Fails unless the area on `shell` opened Side Project and read it by its ID, once, as it opened,
 * after no read by its ID but of Acme, which a frame can have it read before.
 */
async function expectSideProjectReadAsItOpened(shell: StandInShell): Promise<void> {
  await screen.findByText('open: Moonshot');
  const reads = shell.requestsOf(BY_ID);
  expect(reads.at(-1)).toEqual(readOf(SIDE_PROJECT.id));
  expect(reads.slice(0, -1)).not.toContainEqual(readOf(SIDE_PROJECT.id));
}

/** Fails unless the area on `shell` opened Side Project as its row was, and read no workspace by its ID. */
async function expectSideProjectOpenedWithNoRead(shell: StandInShell): Promise<void> {
  await waitFor(() => expect(screen.getByText('open: Side Project')).toBeDefined());
  await settled();
  expect(shell.requestsOf(BY_ID)).toEqual([]);
}

test('workspaces_005_a_workspace_that_a_frame_may_have_changed_since_the_switcher_opened_is_read_again_as_it_opens', async () => {
  for (const frame of [
    workspaceUpdated(SIDE_PROJECT.id.toUpperCase()),
    workspaceTransferred(SIDE_PROJECT.id),
    membershipCreated(SIDE_PROJECT.id),
    streamClosed('access_changed'),
    opened(true),
  ]) {
    // The list's read for the frame is under way as the row is pressed.
    const shell = await sideProjectPressedAfter([frame], { kind: 'waits' });
    expect(shell.requestsOf(LIST)).toHaveLength(3);

    await expectSideProjectReadAsItOpened(shell);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_005_a_workspace_that_a_frame_may_have_changed_is_read_again_as_it_opens_also_once_the_list_was_read_again_or_that_read_failed', async () => {
  for (const reply of [both(), { kind: 'no_answer' }] as const) {
    const shell = await sideProjectPressedAfter([workspaceUpdated(SIDE_PROJECT.id)], reply);
    expect(shell.requestsOf(LIST)).toHaveLength(3);

    await expectSideProjectReadAsItOpened(shell);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_005_a_workspace_that_one_of_several_frames_may_have_changed_is_read_again_as_it_opens', async () => {
  const naming = workspaceUpdated(SIDE_PROJECT.id);
  const other = workspaceUpdated(ACME_LABS.id);
  for (const frames of [
    [naming, other],
    [other, naming],
  ]) {
    const shell = await sideProjectPressedAfter(frames, both());

    await expectSideProjectReadAsItOpened(shell);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_005_a_workspace_that_no_frame_may_have_changed_opens_with_its_row_and_no_read', async () => {
  for (const frames of [
    [],
    [workspaceUpdated(ACME_LABS.id)],
    [membershipCreated(ACME_LABS.id)],
    // Frames that name no workspace, and have the switcher read no list (WORKSPACES-019).
    [...OTHER_REASONS.map((reason) => streamClosed(reason)), opened(false)],
  ]) {
    const shell = await sideProjectPressedAfter(frames, both());

    await expectSideProjectOpenedWithNoRead(shell);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_005_a_workspace_that_a_frame_named_before_the_switcher_opened_opens_with_its_row_and_no_read', async () => {
  const shell = await acmeOpen(RENAMED);
  shell.replies(LIST, both());
  const frames = [workspaceUpdated(SIDE_PROJECT.id)];
  // Before the switcher's first opening, and during one that opened nothing.
  await takes(shell, frames);
  await openSwitcher();
  await takes(shell, frames);
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  await chooseInTheSwitcher(SIDE_PROJECT.name);

  await expectSideProjectOpenedWithNoRead(shell);
});

test('workspaces_005_a_workspace_that_a_frame_may_have_changed_and_that_opens_while_the_persons_workspaces_are_read_is_read_again_once_that_read_ends', async () => {
  const shell = await acmeWent();
  shell.replies(LIST, both());
  const before = shell.requestsOf(BY_ID);
  const switcher = await openSwitcher();
  const row = await within(switcher).findByRole('option', { name: SIDE_PROJECT.name });
  // This frame has the area read the person's workspaces where they are in none alone.
  await takes(shell, [membershipCreated(SIDE_PROJECT.id)]);
  shell.replies(BY_ID, RENAMED);
  await userEvent.click(row);
  await screen.findByText('open: Side Project');
  await settled();
  expect(shell.requestsOf(BY_ID)).toEqual(before);

  await act(async () => shell.answerWaiting(LIST, both()));

  await screen.findByText('open: Moonshot');
  expect(shell.requestsOf(BY_ID)).toEqual([...before, readOf(SIDE_PROJECT.id)]);
});

/**
 * Draws the area with Acme open, whose read again waits, and has a person open Side Project
 * through the switcher and then Acme again, whose row holds the name Acme Two by then: gives the
 * stand-in once Acme shows so.
 */
async function acmeLeftAndOpenedAgainWhileItIsRead(): Promise<StandInShell> {
  const shell = await acmeReadAgainUnderWay();
  shell.replies(LIST, both(), workspacesRead({ ...ACME, name: 'Acme Two' }, SIDE_PROJECT));
  await chooseInTheSwitcher(SIDE_PROJECT.name);
  await screen.findByText('open: Side Project');
  await chooseInTheSwitcher('Acme Two', SIDE_PROJECT.name);
  await screen.findByText('open: Acme Two');
  return shell;
}

test('workspaces_012_the_answer_of_a_read_of_a_workspace_that_the_switcher_left_and_opened_again_meanwhile_is_dropped', async () => {
  const shell = await acmeLeftAndOpenedAgainWhileItIsRead();

  await act(async () => shell.answerWaiting(BY_ID, workspaceRead(ACME)));

  await settled();
  expect(screen.getByText('open: Acme Two')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
});

test('workspaces_015_a_refusal_of_not_found_of_a_read_of_a_workspace_that_the_switcher_left_and_opened_again_meanwhile_reads_no_workspaces', async () => {
  const shell = await acmeLeftAndOpenedAgainWhileItIsRead();
  const reads = shell.requestsOf(LIST).length;

  await act(async () => shell.answerWaiting(BY_ID, GONE));

  await settled();
  expect(screen.getByText('open: Acme Two')).toBeDefined();
  expect(shell.requestsOf(LIST)).toHaveLength(reads);
});
