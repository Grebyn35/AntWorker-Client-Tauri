import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  ACME,
  drawInStart,
  SIDE_PROJECT,
  workspaceRead,
  workspacesRead,
  workspaceTransferred,
  workspaceUpdated,
} from '../../tests/window/frame_reads';
import { type Reply, type StandInShell, shellTakingLines } from '../../tests/window/shell';
import { opened } from '../../tests/window/start';
import { WorkspaceControl } from './control';
import { holdKeptWorkspace } from './kept';
import { HeldWorkspace, useOpenWorkspace } from './open';

/** The operation by which the area reads a workspace by its ID. */
const BY_ID = 'GET /v1/workspaces/{workspace_id}';

/** The path of a picture of a workspace. */
const PICTURE = '/v1/public/workspace-pictures/5b4a3928-1706-4f5e-8d4c-3b2a19080706';

beforeEach(() => holdKeptWorkspace(null));
afterEach(undrawAndRemoveStandInShell);

/**
 * What the test reads of the open workspace: where the read of the workspace that opens is, the
 * open workspace's name, its role, its permissions and its picture, the workspace's control that
 * shows it, and a button that opens Side Project, as the switcher does.
 */
function Shows() {
  const read = useOpenWorkspace();
  const open = read.state === 'read' ? read.open : null;
  return (
    <>
      <p>{read.state}</p>
      {open === null ? null : (
        <>
          <p>{`open: ${open.name}`}</p>
          <p>{`role: ${open.role}; may: ${open.permissions.join(' ')}`}</p>
          <p>{`picture: ${open.picture_url ?? 'none'}`}</p>
        </>
      )}
      {read.state === 'read' ? <WorkspaceControl open={open} folded={false} onOpen={read.choose} /> : null}
      <button type="button" onClick={() => read.choose(SIDE_PROJECT)}>
        Open Side Project
      </button>
    </>
  );
}

/**
 * Draws the area where it takes frames, on a stand-in for the shell whose read of the workspaces
 * answers `opening`, and whose reads of a workspace by its ID answer `again`, in turn, and gives
 * the stand-in.
 */
function drawn(opening: Reply, ...again: Reply[]): StandInShell {
  const shell = shellTakingLines();
  shell.replies('GET /v1/workspaces', opening);
  shell.replies(BY_ID, ...again);
  shell.answer('choose', () => null);
  drawInStart(
    shell,
    <HeldWorkspace>
      <Shows />
    </HeldWorkspace>,
  );
  return shell;
}

/** Draws the area as {@link drawn} does with Acme open, and waits until it shows. */
async function acmeOpen(...again: Reply[]): Promise<StandInShell> {
  const shell = drawn(workspacesRead(ACME, SIDE_PROJECT), ...again);
  await screen.findByText('open: Acme');
  return shell;
}

/** The read of the workspace `id` by its ID, as the stand-in takes it. */
const readOf = (id: string) => ({ operation: BY_ID, path: { workspace_id: id } });

test('workspaces_012_a_frame_workspace_updated_that_names_the_open_workspace_has_it_read_again_and_its_control_shows_the_name', async () => {
  const shell = await acmeOpen({ kind: 'waits' });

  await act(() => shell.frame(workspaceUpdated(ACME.id)));

  await waitFor(() => expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]));
  expect(screen.getByText('open: Acme')).toBeDefined();
  expect(screen.getByText('read')).toBeDefined();
  await act(async () => shell.answerWaiting(BY_ID, workspaceRead(ACME, { name: 'Acme Corp' })));
  expect(await screen.findByText('open: Acme Corp')).toBeDefined();
  expect(screen.getByRole('button', { name: 'Acme Corp, switch workspace' })).toBeDefined();
});

test('workspaces_012_a_frame_workspace_transferred_that_names_the_open_workspace_has_it_hold_the_role_and_the_permissions_that_it_reads', async () => {
  const shell = await acmeOpen(
    workspaceRead(ACME, { role: 'admin', permissions: ['workspace.read', 'members.read', 'members.update'] }),
  );

  await act(() => shell.frame(workspaceTransferred(ACME.id)));

  expect(
    await screen.findByText('role: admin; may: workspace.read members.read members.update'),
  ).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
});

test('workspaces_012_the_area_holds_the_picture_that_a_read_again_answers_or_none_where_it_answers_none', async () => {
  const shell = await acmeOpen(workspaceRead(ACME, { picture_url: PICTURE }), workspaceRead(ACME));

  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  expect(await screen.findByText(`picture: ${PICTURE}`)).toBeDefined();
  await act(() => shell.frame(workspaceUpdated(ACME.id)));

  expect(await screen.findByText('picture: none')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toHaveLength(2);
});

test('workspaces_012_a_frame_names_the_open_workspace_whatever_the_case_of_the_ids_letters', async () => {
  const shell = await acmeOpen(workspaceRead(ACME, { name: 'Acme Corp' }));

  await act(() => shell.frame(workspaceUpdated(ACME.id.toUpperCase())));

  expect(await screen.findByText('open: Acme Corp')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
});

test('workspaces_012_a_frame_that_names_another_workspace_reads_nothing', async () => {
  const shell = await acmeOpen(workspaceRead(ACME));

  await act(() => shell.frame(workspaceUpdated(SIDE_PROJECT.id)));
  await act(() => shell.frame(workspaceTransferred(SIDE_PROJECT.id)));
  await act(async () => undefined);

  expect(shell.requestsOf(BY_ID)).toEqual([]);
});

test('workspaces_012_a_frame_stream_opened_whose_replay_was_cut_short_has_the_open_workspace_read_again', async () => {
  const shell = await acmeOpen(workspaceRead(ACME, { name: 'Acme Corp' }));

  await act(() => shell.frame(opened(true)));

  expect(await screen.findByText('open: Acme Corp')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
});

test('workspaces_012_a_frame_stream_opened_whose_replay_wasnt_cut_short_reads_nothing', async () => {
  const shell = await acmeOpen(workspaceRead(ACME));

  await act(() => shell.frame(opened(false)));
  await act(async () => undefined);

  expect(shell.requestsOf(BY_ID)).toEqual([]);
});

test('workspaces_012_a_frame_while_no_workspace_is_open_reads_nothing', async () => {
  const shell = drawn(workspacesRead(), workspaceRead(ACME));
  await screen.findByText('read');

  await act(() => shell.frame(opened(true)));
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await act(async () => undefined);

  expect(shell.requestsOf(BY_ID)).toEqual([]);
});

test('workspaces_012_a_read_again_that_ends_with_a_failure_of_any_kind_keeps_what_the_area_holds', async () => {
  const failures: Reply[] = [
    { kind: 'refusal', status: 500, code: 'request.internal_error' },
    { kind: 'no_answer' },
    { kind: 'undocumented' },
    { kind: 'answered', code: 'request.second_factor_setup_required' },
  ];
  for (const failure of failures) {
    const shell = await acmeOpen(failure);

    await act(() => shell.frame(workspaceUpdated(ACME.id)));
    await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));
    await act(async () => undefined);

    expect(screen.getByText('read')).toBeDefined();
    expect(screen.getByText('open: Acme')).toBeDefined();
    expect(screen.getByText('role: owner; may: workspace.read members.read')).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_012_the_answer_of_a_workspace_that_another_replaced_as_the_open_one_is_dropped', async () => {
  const shell = await acmeOpen({ kind: 'waits' });
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));

  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));
  await act(async () => shell.answerWaiting(BY_ID, workspaceRead(ACME, { name: 'Acme Corp' })));

  expect(await screen.findByText('open: Side Project')).toBeDefined();
  expect(screen.queryByText('open: Acme Corp')).toBeNull();
});

test('workspaces_013_frames_that_come_while_a_read_again_is_under_way_make_one_read_again_once_it_has_ended', async () => {
  const shell = await acmeOpen({ kind: 'waits' });
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));

  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await act(() => shell.frame(opened(true)));
  await act(async () => undefined);
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
  await act(async () => shell.answerWaiting(BY_ID, workspaceRead(ACME, { name: 'Acme Corp' })));

  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(2));
  await act(async () => shell.answerWaiting(BY_ID, workspaceRead(ACME, { name: 'Acme Labs' })));
  expect(await screen.findByText('open: Acme Labs')).toBeDefined();
  await act(async () => undefined);
  expect(shell.requestsOf(BY_ID)).toHaveLength(2);
});

test('workspaces_013_a_frame_that_names_the_workspace_that_opens_while_it_is_read_has_it_read_again_once_it_opened', async () => {
  const shell = drawn({ kind: 'waits' }, workspaceRead(ACME, { name: 'Acme Corp' }));
  await screen.findByText('reading');

  await act(() => shell.frame(workspaceUpdated(ACME.id.toUpperCase())));
  await act(async () => undefined);
  expect(shell.requestsOf(BY_ID)).toEqual([]);
  await act(async () => shell.answerWaiting('GET /v1/workspaces', workspacesRead(ACME, SIDE_PROJECT)));

  expect(await screen.findByText('open: Acme Corp')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
});

test('workspaces_013_a_replay_cut_short_while_the_workspace_that_opens_is_read_has_it_read_again_once_it_opened', async () => {
  const shell = drawn({ kind: 'waits' }, workspaceRead(ACME, { name: 'Acme Corp' }));
  await screen.findByText('reading');

  await act(() => shell.frame(opened(true)));
  await act(async () => shell.answerWaiting('GET /v1/workspaces', workspacesRead(ACME, SIDE_PROJECT)));

  expect(await screen.findByText('open: Acme Corp')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
});

test('workspaces_013_a_frame_that_names_another_workspace_while_the_one_that_opens_is_read_reads_nothing_once_it_opened', async () => {
  const shell = drawn({ kind: 'waits' }, workspaceRead(ACME));
  await screen.findByText('reading');

  await act(() => shell.frame(workspaceUpdated(SIDE_PROJECT.id)));
  await act(() => shell.frame(opened(false)));
  await act(async () => shell.answerWaiting('GET /v1/workspaces', workspacesRead(ACME, SIDE_PROJECT)));
  await screen.findByText('open: Acme');
  await act(async () => undefined);

  expect(shell.requestsOf(BY_ID)).toEqual([]);
});
