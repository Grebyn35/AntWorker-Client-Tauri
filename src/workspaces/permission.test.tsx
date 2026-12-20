import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { undraw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  ACME,
  SIDE_PROJECT,
  workspaceRead,
  workspacesRead,
  workspaceUpdated,
} from '../../tests/window/frame_reads';
import { TRACE_ID } from '../../tests/window/shell';
import { acmeOpen, acmeWent, BY_ID, GONE, readOf } from '../../tests/window/workspace_again';
import { answerWith, send } from '../shell';
import { holdKeptWorkspace } from './kept';
import { readPermissionsAgain } from './open';

/** The operation of a workspace whose `x-permission` is `members.read`, which Acme's permissions hold. */
const MEMBERS = 'GET /v1/workspaces/{workspace_id}/members';

/** The refusal of a permission, as the stand-in gives it. */
const DENIED = { kind: 'refusal', status: 403, code: 'request.permission_denied' } as const;

/** The refusal of a permission, as the code that sent the request gets it back. */
const REFUSED = { ...DENIED, trace_id: TRACE_ID };

/** The request ended as answered, as the code that sent it gets it. */
const ANSWERED = { kind: 'answered', code: 'request.permission_denied' };

/** The operation that reads the person's workspaces. */
const LIST = 'GET /v1/workspaces';

/** The answer of 200 to a read of Acme by its ID, whose permissions don't hold `members.read`. */
const WITHOUT = workspaceRead(ACME, { role: 'member', permissions: ['workspace.read'] });

beforeEach(() => {
  holdKeptWorkspace(null);
  answerWith({ permissionDenied: readPermissionsAgain });
});
afterEach(undrawAndRemoveStandInShell);

/** Sends a read of the members of the workspace `workspace`, Acme where none is given, and gives how it ends. */
function members(workspace: string = ACME.id): Promise<unknown> {
  return send({ operation: MEMBERS, path: { workspace_id: workspace } }).then(
    (answer) => answer,
    (failure: unknown) => failure,
  );
}

test('workspaces_014_a_refusal_of_a_permission_in_the_open_workspace_reads_it_again_and_where_the_permission_went_the_request_ends_as_answered', async () => {
  const shell = await acmeOpen(WITHOUT);
  shell.replies(MEMBERS, DENIED);

  const ended = await act(() => members());

  expect(ended).toEqual(ANSWERED);
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
  expect(screen.getByText('role: member; may: workspace.read')).toBeDefined();
});

test('workspaces_014_the_window_shows_the_permissions_read_again_when_the_code_that_sent_the_request_learns_that_it_ended', async () => {
  const shell = await acmeOpen(WITHOUT);
  shell.replies(MEMBERS, DENIED);
  let shownAsItEnded: boolean | null = null;

  await act(() =>
    members().then(() => {
      shownAsItEnded = screen.queryByText('role: member; may: workspace.read') !== null;
    }),
  );

  expect(shownAsItEnded).toBe(true);
});

test('workspaces_014_where_the_read_answers_permissions_that_hold_the_permission_the_refusal_comes_back', async () => {
  const shell = await acmeOpen(workspaceRead(ACME));
  shell.replies(MEMBERS, DENIED);

  const ended = await act(() => members());

  expect(ended).toEqual(REFUSED);
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
});

test('workspaces_014_where_the_read_fails_the_refusal_comes_back', async () => {
  const shell = await acmeOpen({ kind: 'no_answer' });
  shell.replies(MEMBERS, DENIED);

  const ended = await act(() => members());

  expect(ended).toEqual(REFUSED);
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
});

test('workspaces_014_the_open_workspace_is_the_one_that_the_request_names_whatever_the_case_of_the_ids_letters', async () => {
  const shell = await acmeOpen(WITHOUT);
  shell.replies(MEMBERS, DENIED);

  const ended = await act(() => members(ACME.id.toUpperCase()));

  expect(ended).toEqual(ANSWERED);
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
});

test('workspaces_014_a_refusal_in_another_workspace_than_the_open_one_reads_nothing_and_comes_back', async () => {
  const shell = await acmeOpen(WITHOUT);
  shell.replies(MEMBERS, DENIED);

  const ended = await act(() => members(SIDE_PROJECT.id));

  expect(ended).toEqual(REFUSED);
  expect(shell.requestsOf(BY_ID)).toEqual([]);
});

test('workspaces_014_where_the_area_isnt_drawn_the_refusal_comes_back_and_nothing_is_read', async () => {
  const shell = await acmeOpen(WITHOUT);
  shell.replies(MEMBERS, DENIED);
  undraw();

  const ended = await members();

  expect(ended).toEqual(REFUSED);
  expect(shell.requestsOf(BY_ID)).toEqual([]);
});

test('workspaces_014_an_ask_while_a_read_is_under_way_waits_for_the_read_that_begins_after_it', async () => {
  const shell = await acmeOpen({ kind: 'waits' }, workspaceRead(ACME));
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));
  shell.replies(MEMBERS, DENIED);

  const ending = members();
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));
  await act(async () => shell.answerWaiting(BY_ID, WITHOUT));

  expect(await act(() => ending)).toEqual(REFUSED);
  expect(shell.requestsOf(BY_ID)).toHaveLength(2);
});

test('workspaces_014_where_the_read_after_the_ask_is_of_a_workspace_that_another_replaced_the_permission_didnt_go', async () => {
  const shell = await acmeOpen(
    { kind: 'waits' },
    workspaceRead(SIDE_PROJECT, { permissions: ['workspace.read'] }),
  );
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));
  shell.replies(MEMBERS, DENIED);
  const ending = members();
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));

  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));
  await act(async () => shell.answerWaiting(BY_ID, workspaceRead(ACME)));

  expect(await act(() => ending)).toEqual(REFUSED);
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id), readOf(SIDE_PROJECT.id)]);
});

test('workspaces_014_a_refusal_of_a_permission_of_the_areas_own_read_is_its_failure_and_reads_nothing_more', async () => {
  const shell = await acmeOpen(DENIED);

  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));
  shell.replies(MEMBERS, DENIED);
  const ended = await act(() => members());

  expect(ended).toEqual(REFUSED);
  await act(async () => undefined);
  expect(shell.requestsOf(BY_ID)).toHaveLength(2);
  expect(shell.requestsOf(MEMBERS)).toHaveLength(1);
  expect(screen.getByText('role: owner; may: workspace.read members.read')).toBeDefined();
});

test('workspaces_014_where_the_area_stops_being_drawn_before_a_read_begins_after_the_ask_the_refusal_comes_back', async () => {
  const shell = await acmeOpen({ kind: 'waits' }, WITHOUT);
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));
  shell.replies(MEMBERS, DENIED);
  const ending = members();
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));

  undraw();
  await act(async () => shell.answerWaiting(BY_ID, WITHOUT));

  expect(await act(() => ending)).toEqual(REFUSED);
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
});

test('workspaces_018_where_the_read_of_a_refused_permission_is_refused_with_not_found_the_request_ends_as_answered_once_what_opened_shows', async () => {
  const outcomes = [
    { answer: workspacesRead(SIDE_PROJECT), shows: 'open: Side Project' },
    { answer: workspacesRead(), shows: "You're not in a workspace" },
  ];
  for (const { answer, shows } of outcomes) {
    holdKeptWorkspace(null);
    const shell = await acmeOpen(GONE);
    shell.replies(MEMBERS, DENIED);
    shell.replies(LIST, answer);
    let shownAsItEnded: boolean | null = null;

    const ended = await act(() =>
      members().then((end) => {
        shownAsItEnded = screen.queryByText(shows) !== null;
        return end;
      }),
    );

    expect(ended).toEqual(ANSWERED);
    expect(shownAsItEnded).toBe(true);
    expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_018_where_the_read_of_the_persons_workspaces_after_it_fails_the_request_ends_as_answered_once_the_failure_shows', async () => {
  const shell = await acmeOpen(GONE);
  shell.replies(MEMBERS, DENIED);
  shell.replies(LIST, { kind: 'no_answer' });
  let shownAsItEnded: boolean | null = null;

  const ended = await act(() =>
    members().then((end) => {
      shownAsItEnded = screen.queryByText('failed') !== null;
      return end;
    }),
  );

  expect(ended).toEqual(ANSWERED);
  expect(shownAsItEnded).toBe(true);
});

test('workspaces_018_an_ask_about_the_workspace_that_went_while_the_persons_workspaces_are_read_waits_for_that_read', async () => {
  const shell = await acmeWent();
  shell.replies(MEMBERS, DENIED);
  let ended: unknown = null;

  const ending = members().then((end) => {
    ended = end;
  });
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));
  await act(async () => undefined);
  expect(ended).toBeNull();
  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  await act(() => ending);

  expect(ended).toEqual(ANSWERED);
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
});

test('workspaces_018_an_ask_about_another_workspace_while_the_persons_workspaces_are_read_after_one_went_comes_back_at_once', async () => {
  const shell = await acmeWent();
  shell.replies(MEMBERS, DENIED);

  const ended = await act(() => members(SIDE_PROJECT.id));

  expect(ended).toEqual(REFUSED);
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
});

test('workspaces_014_where_the_switcher_opened_another_before_a_read_begins_after_the_ask_the_refusal_comes_back_whatever_that_ones_read_finds', async () => {
  const shell = await acmeOpen({ kind: 'waits' }, GONE);
  shell.replies(LIST, workspacesRead());
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));
  shell.replies(MEMBERS, DENIED);
  let ended: unknown = null;
  const ending = members().then((end) => {
    ended = end;
  });
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));

  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));
  await act(async () => shell.answerWaiting(BY_ID, workspaceRead(ACME)));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));

  await waitFor(() => expect(ended).toEqual(REFUSED));
  await act(() => ending);
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id), readOf(SIDE_PROJECT.id)]);
});

test('workspaces_014_where_the_area_stops_being_drawn_while_the_persons_workspaces_are_read_after_the_open_one_went_an_ask_about_it_comes_back_at_once', async () => {
  const shell = await acmeWent();
  shell.replies(MEMBERS, DENIED);
  undraw();
  let ended: unknown = null;

  const ending = members().then((end) => {
    ended = end;
  });

  await waitFor(() => expect(ended).toEqual(REFUSED));
  await act(() => ending);
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
});

test('workspaces_018_where_the_read_under_way_as_the_bridge_asks_is_refused_with_not_found_the_request_ends_as_answered_once_what_opened_shows', async () => {
  const shell = await acmeOpen({ kind: 'waits' });
  shell.replies(LIST, workspacesRead(SIDE_PROJECT));
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));
  shell.replies(MEMBERS, DENIED);
  let ended: unknown = null;
  let shownAsItEnded: boolean | null = null;
  const ending = members().then((end) => {
    ended = end;
    shownAsItEnded = screen.queryByText('open: Side Project') !== null;
  });
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));

  await act(async () => shell.answerWaiting(BY_ID, GONE));

  await waitFor(() => expect(ended).toEqual(ANSWERED));
  await act(() => ending);
  expect(shownAsItEnded).toBe(true);
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
});

test('workspaces_018_where_the_read_that_the_answer_waits_for_is_refused_with_not_found_once_another_workspace_opened_the_request_ends_as_answered_with_nothing_read', async () => {
  const shell = await acmeOpen({ kind: 'waits' });
  shell.replies(MEMBERS, DENIED);
  let ended: unknown = null;
  const ending = members().then((end) => {
    ended = end;
  });
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));

  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));
  await act(async () => shell.answerWaiting(BY_ID, GONE));

  await waitFor(() => expect(ended).toEqual(ANSWERED));
  await act(() => ending);
  expect(shell.requestsOf(LIST)).toHaveLength(1);
  expect(screen.getByText('open: Side Project')).toBeDefined();
});
