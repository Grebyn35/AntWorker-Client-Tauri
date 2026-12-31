import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { beforeEach, expect, test } from 'vitest';
import { DENIED, GONE } from '../../tests/window/answers';
import { moveClock, personWithClock } from '../../tests/window/clock';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectInOrder, toastOf } from '../../tests/window/page';
import type { Reply } from '../../tests/window/shell';
import { opened } from '../../tests/window/start';
import {
  ACME,
  ACME_LABS,
  membershipCreated,
  SIDE_PROJECT,
  streamClosed,
  workspaceRead,
  workspacesRead,
  workspaceUpdated,
} from '../../tests/window/window_frame_reads';
import {
  acmeReadAgain,
  acmeReadAgainUnderWay,
  acmeWent,
  BY_ID,
  expectNothingReadWhereTheReadFails,
  expectSideProjectReadAgainOnceItOpens,
  FAILURES,
  firstReadUnderWay,
  kept,
  LIST,
  LIST_READ,
  readOf,
} from '../../tests/window/workspace_again';
import { NORTHWIND } from '../../tests/window/workspaces';
import type { Frame } from '../contract';
import { holdKeptWorkspace } from './kept';
import { readWorkspaceAgain } from './open';

/** The title of the toast that says that Acme went. */
const ACME_WENT = 'You no longer have access to Acme';

/** The title of the toast that says that Side Project went. */
const SIDE_PROJECT_WENT = 'You no longer have access to Side Project';

beforeEach(() => holdKeptWorkspace(null));

test('workspaces_015_a_read_again_refused_with_not_found_reads_the_persons_workspaces_while_the_window_shows_what_it_holds', async () => {
  const shell = await acmeWent();

  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
  expect(shell.requestsOf(LIST)).toEqual([LIST_READ, LIST_READ]);
  expect(screen.getByText('read')).toBeDefined();
  expect(screen.getByText('open: Acme')).toBeDefined();
});

test('workspaces_015_of_the_answer_the_first_opens_and_the_device_keeps_it_where_the_answer_doesnt_hold_the_one_that_went', async () => {
  const shell = await acmeWent();

  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT, ACME_LABS)));

  expect(await screen.findByText('open: Side Project')).toBeDefined();
  expect(screen.getByRole('button', { name: 'Side Project, switch workspace' })).toBeDefined();
  expect(kept(shell)).toEqual([
    { choice: { workspace_id: ACME.id } },
    { choice: { workspace_id: SIDE_PROJECT.id } },
  ]);
});

test('workspaces_015_where_the_answer_holds_the_workspace_that_went_that_one_opens_again', async () => {
  const shell = await acmeWent();

  await act(async () => shell.answerWaiting(LIST, workspacesRead(NORTHWIND, ACME)));

  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));
  expect(screen.getByText('open: Acme')).toBeDefined();
  expect(kept(shell)).toEqual([{ choice: { workspace_id: ACME.id } }]);
});

test('workspaces_015_where_the_answer_holds_none_the_person_is_in_no_workspace', async () => {
  const shell = await acmeWent();

  await act(async () => shell.answerWaiting(LIST, workspacesRead()));

  expect(await screen.findByRole('heading', { name: "You're not in a workspace" })).toBeDefined();
  expect(screen.queryByText('open: Acme')).toBeNull();
  expect(screen.getByRole('button', { name: 'No workspace' })).toBeDefined();
});

test('workspaces_015_a_failure_of_any_kind_of_that_read_is_held', async () => {
  for (const failure of FAILURES) {
    const shell = await acmeWent();

    await act(async () => shell.answerWaiting(LIST, failure));

    expect(await screen.findByText('failed')).toBeDefined();
    expect(screen.queryByText('open: Acme')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_015_where_the_read_fails_the_area_holds_the_failure_and_try_again_reads_the_persons_workspaces_again', async () => {
  const shell = await acmeWent();

  await act(async () => shell.answerWaiting(LIST, { kind: 'no_answer' }));
  expect(await screen.findByText('failed')).toBeDefined();
  expect(screen.queryByText('open: Acme')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));

  expect(await screen.findByText('open: Side Project')).toBeDefined();
  expect(shell.requestsOf(LIST)).toHaveLength(3);
});

test('workspaces_015_a_read_again_refused_with_another_code_or_another_status_reads_no_workspaces_and_keeps_what_the_area_holds', async () => {
  const refusals: Reply[] = [
    DENIED,
    // TEST-04's exception: the copy documents `request.not_found` for the read with the status 404
    // alone, and the stand-in gives it with 410, and gives 404 with another code, to show that the
    // area reads both.
    { kind: 'refusal', status: 410, code: 'request.not_found', checked: false },
    { kind: 'refusal', status: 404, code: 'request.permission_denied', checked: false },
  ];
  for (const refusal of refusals) {
    const shell = await acmeReadAgain(refusal);

    await settled();

    expect(shell.requestsOf(LIST)).toHaveLength(1);
    expect(screen.getByText('open: Acme')).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_015_a_refusal_of_not_found_of_a_read_of_a_workspace_that_the_switcher_replaced_reads_no_workspaces', async () => {
  const shell = await acmeReadAgainUnderWay();

  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));
  await act(async () => shell.answerWaiting(BY_ID, GONE));

  expect(screen.getByText('open: Side Project')).toBeDefined();
  expect(shell.requestsOf(LIST)).toHaveLength(1);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('workspaces_015_where_the_switcher_opens_another_while_the_read_is_under_way_its_answer_holds_nothing', async () => {
  const shell = await acmeWent();

  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME_LABS)));

  expect(screen.getByText('open: Side Project')).toBeDefined();
  expect(screen.queryByText('open: acme labs')).toBeNull();
  expect(kept(shell)).toEqual([
    { choice: { workspace_id: ACME.id } },
    { choice: { workspace_id: SIDE_PROJECT.id } },
  ]);
});

test('workspaces_015_where_the_switcher_opens_another_while_the_read_is_under_way_its_failure_holds_nothing', async () => {
  const shell = await acmeWent();

  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));
  await act(async () => shell.answerWaiting(LIST, { kind: 'no_answer' }));

  expect(screen.getByText('open: Side Project')).toBeDefined();
  expect(screen.queryByText('failed')).toBeNull();
});

test('workspaces_016_where_another_workspace_opens_a_toast_says_which_went_and_which_opened', async () => {
  const shell = await acmeWent();

  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));

  expect(within(toastOf(ACME_WENT)).getByText("You're now in Side Project.")).toBeDefined();
  expect(screen.getAllByRole('alertdialog')).toHaveLength(1);
});

test('workspaces_016_a_workspace_that_a_read_again_renamed_before_it_went_is_named_as_the_area_held_it_then', async () => {
  for (const [answer, says] of [
    [workspacesRead(), 'You no longer have access to Acme Ltd.'],
    [workspacesRead(SIDE_PROJECT), 'You no longer have access to Acme Ltd'],
  ] as const) {
    const shell = await acmeReadAgain(workspaceRead(ACME, { name: 'Acme Ltd' }), GONE);
    await screen.findByText('open: Acme Ltd');
    shell.replies(LIST, answer);

    await act(() => shell.frame(workspaceUpdated(ACME.id)));

    expect(await screen.findByText(says)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_016_each_toast_that_says_which_went_goes_once_the_area_stops_being_drawn', async () => {
  // Each read again of a workspace by its ID is refused as of one that the person is in no more.
  const shell = await acmeWent();
  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  shell.replies(LIST, workspacesRead(ACME_LABS));
  await act(() => shell.frame(workspaceUpdated(SIDE_PROJECT.id)));
  expect(await screen.findByText('open: acme labs')).toBeDefined();
  expect(toastOf(ACME_WENT)).toBeDefined();
  expect(toastOf(SIDE_PROJECT_WENT)).toBeDefined();
  const person = personWithClock();

  await person.click(screen.getByRole('button', { name: 'Sign out' }));
  moveClock(1_000);

  expect(screen.queryByText(ACME_WENT)).toBeNull();
  expect(screen.queryByText(SIDE_PROJECT_WENT)).toBeNull();
});

test('workspaces_016_where_none_opens_no_workspace_says_which_went_above_its_heading_as_a_status', async () => {
  const shell = await acmeWent();

  await act(async () => shell.answerWaiting(LIST, workspacesRead()));

  const sentence = await screen.findByText('You no longer have access to Acme.');
  expect(sentence.getAttribute('role')).toBe('status');
  const heading = screen.getByRole('heading', { name: "You're not in a workspace" });
  expectInOrder(sentence, heading);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('workspaces_018_who_asked_of_the_workspace_that_went_learns_it_once_no_workspace_says_which_went', async () => {
  const shell = await acmeWent();
  let said: boolean | null = null;
  const learns = readWorkspaceAgain(ACME.id).then(() => {
    said = screen.queryByText('You no longer have access to Acme.') !== null;
  });

  shell.answerWaiting(LIST, workspacesRead());
  await act(() => learns);

  expect(said).toBe(true);
});

test('workspaces_016_where_the_workspace_that_went_opens_again_nothing_is_said', async () => {
  const shell = await acmeWent();

  await act(async () => shell.answerWaiting(LIST, workspacesRead(NORTHWIND, ACME)));

  expect(screen.getByText('open: Acme')).toBeDefined();
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(screen.queryByText(/no longer have access/)).toBeNull();
});

test('workspaces_016_the_workspace_that_went_is_the_one_that_opens_again_whatever_the_case_of_the_ids_letters', async () => {
  const shell = await acmeWent();

  await act(async () =>
    shell.answerWaiting(LIST, workspacesRead(NORTHWIND, { ...ACME, id: ACME.id.toUpperCase() })),
  );

  expect(await screen.findByText('open: Acme')).toBeDefined();
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('workspaces_016_where_the_read_failed_the_message_waits_for_the_answer_of_the_read_that_try_again_sends', async () => {
  const shell = await acmeWent();

  await act(async () => shell.answerWaiting(LIST, { kind: 'no_answer' }));
  await screen.findByText('failed');
  expect(screen.queryByRole('alertdialog')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));

  expect(within(toastOf(ACME_WENT)).getByText("You're now in Side Project.")).toBeDefined();
});

test('workspaces_016_where_the_switcher_opens_another_while_the_read_is_under_way_nothing_is_said', async () => {
  const shell = await acmeWent();

  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME_LABS)));

  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('workspaces_016_the_sentence_stays_while_the_person_is_in_none_and_goes_once_a_workspace_opens_with_nothing_said', async () => {
  const shell = await acmeWent();
  await act(async () => shell.answerWaiting(LIST, workspacesRead()));
  await screen.findByText('You no longer have access to Acme.');
  shell.replies(LIST, workspacesRead(), workspacesRead(SIDE_PROJECT));

  await act(() => shell.frame(membershipCreated(SIDE_PROJECT.id)));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(3));
  await settled();
  expect(screen.getByText('You no longer have access to Acme.')).toBeDefined();
  await act(() => shell.frame(membershipCreated(SIDE_PROJECT.id)));

  expect(await screen.findByText('open: Side Project')).toBeDefined();
  expect(screen.queryByText('You no longer have access to Acme.')).toBeNull();
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

/**
 * Fails unless `frame`, sent while the person's workspaces are read after Acme went, reads nothing
 * while that read is under way, and has the area read Side Project again once that read answered
 * Side Project, which it opens (WORKSPACES-013, WORKSPACES-017).
 */
async function expectSideProjectReadAgainOnceItOpenedAfterAcmeWent(frame: Frame): Promise<void> {
  const shell = await acmeWent();

  await act(() => shell.frame(frame));
  await expectSideProjectReadAgainOnceItOpens(shell, [readOf(ACME.id)]);
}

test('workspaces_013_a_frame_that_names_the_workspace_that_opens_after_one_went_while_it_is_read_has_it_read_again_once_it_opened', async () => {
  await expectSideProjectReadAgainOnceItOpenedAfterAcmeWent(workspaceUpdated(SIDE_PROJECT.id));
});

test('workspaces_013_a_replay_cut_short_after_one_went_while_the_persons_workspaces_are_read_has_the_workspace_that_opens_read_again_once_it_opened', async () => {
  await expectSideProjectReadAgainOnceItOpenedAfterAcmeWent(opened(true));
});

test('workspaces_017_access_changed_after_one_went_while_the_persons_workspaces_are_read_has_the_workspace_that_opens_read_again_once_it_opened', async () => {
  await expectSideProjectReadAgainOnceItOpenedAfterAcmeWent(streamClosed('access_changed'));
});

test('workspaces_013_a_frame_during_the_read_of_the_persons_workspaces_has_the_one_that_the_switcher_opens_read_again_as_it_opens', async () => {
  for (const [frame, names] of [
    [workspaceUpdated(SIDE_PROJECT.id), true],
    [streamClosed('access_changed'), true],
    [opened(true), true],
    [workspaceUpdated(ACME.id), false],
    [membershipCreated(SIDE_PROJECT.id), false],
  ] as const) {
    const shell = await acmeWent();
    shell.replies(BY_ID, workspaceRead(SIDE_PROJECT, { name: 'Side Project Ltd' }));
    await act(() => shell.frame(frame));
    await settled();
    expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);

    await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));

    const reads = [readOf(ACME.id), ...(names ? [readOf(SIDE_PROJECT.id)] : [])];
    expect(await screen.findByText(names ? 'open: Side Project Ltd' : 'open: Side Project')).toBeDefined();
    expect(shell.requestsOf(BY_ID)).toEqual(reads);
    await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME)));
    await settled();
    expect(shell.requestsOf(BY_ID)).toEqual(reads);
    undrawAndRemoveStandInShell();
    holdKeptWorkspace(null);
  }
});

test('workspaces_017_membership_created_after_one_went_while_the_persons_workspaces_are_read_has_them_read_again_where_that_read_answers_none', async () => {
  const shell = await acmeWent();
  await act(() => shell.frame(membershipCreated(SIDE_PROJECT.id)));
  shell.replies(LIST, workspacesRead(SIDE_PROJECT));

  await act(async () => shell.answerWaiting(LIST, workspacesRead()));

  expect(await screen.findByText('open: Side Project')).toBeDefined();
  expect(shell.requestsOf(LIST)).toEqual([LIST_READ, LIST_READ, LIST_READ]);
});

test('workspaces_017_a_frame_that_comes_during_one_read_of_the_persons_workspaces_asks_for_nothing_after_the_next', async () => {
  for (const [frame, ...again] of [
    [opened(true), workspaceRead(ACME), GONE],
    [membershipCreated(ACME.id), GONE],
  ] as const) {
    const shell = await firstReadUnderWay(...again);
    await act(() => shell.frame(frame));
    await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME)));
    await settled();
    shell.replies(LIST, workspacesRead());

    await act(() => shell.frame(workspaceUpdated(ACME.id)));

    await screen.findByRole('heading', { name: "You're not in a workspace" });
    await settled();
    expect(shell.requestsOf(LIST)).toHaveLength(2);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_017_a_frame_after_one_went_while_the_persons_workspaces_are_read_reads_nothing_where_that_read_fails', async () => {
  const shell = await acmeWent();

  await expectNothingReadWhereTheReadFails(shell, streamClosed('access_changed'), 2);
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
});
