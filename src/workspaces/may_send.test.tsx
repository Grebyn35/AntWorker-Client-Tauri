import { screen, waitFor } from '@testing-library/dom';
import { act, type ReactNode } from 'react';
import { expect, test } from 'vitest';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  ACME,
  drawInStart,
  workspaceRead,
  workspacesRead,
  workspaceUpdated,
} from '../../tests/window/window_frame_reads';
import { BY_ID, LIST, MEMBERS, shellKeeping, WITHOUT } from '../../tests/window/workspace_again';
import { HeldWorkspace, useMaySend, useRolesBelow } from '.';

/** Says whether the person may read the members of the open workspace, and whether they may change a member's role. */
function MaySend() {
  const maySend = useMaySend();
  const reads = maySend(MEMBERS);
  const changes = maySend('PATCH /v1/workspaces/{workspace_id}/members/{user_id}');
  return <p>{`reads: ${reads}, changes: ${changes}`}</p>;
}

/** Says which roles rank below the person's own in the open workspace. */
function RolesBelow() {
  return <p>{`below: ${useRolesBelow().join(', ')}.`}</p>;
}

/** Draws `node` in the area, {@link MaySend} where none is given, on a stand-in whose read of the workspaces answers `opening`, and gives the stand-in. */
function drawn(opening: ReturnType<typeof workspacesRead>, node: ReactNode = <MaySend />) {
  const shell = shellKeeping(opening);
  drawInStart(shell, <HeldWorkspace>{node}</HeldWorkspace>);
  return shell;
}

test('workspaces_024_the_person_may_send_an_operation_whose_permission_the_open_workspace_holds_and_no_other', async () => {
  drawn(workspacesRead(ACME));

  expect(await screen.findByText('reads: true, changes: false')).toBeDefined();
});

test('workspaces_024_the_answer_follows_the_permissions_that_a_read_of_the_workspace_again_gives', async () => {
  const shell = drawn(workspacesRead(ACME));
  shell.replies(
    BY_ID,
    WITHOUT,
    workspaceRead(ACME, { permissions: ['workspace.read', 'members.read', 'members.update'] }),
  );
  await screen.findByText('reads: true, changes: false');

  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  expect(await screen.findByText('reads: false, changes: false')).toBeDefined();
  await act(() => shell.frame(workspaceUpdated(ACME.id)));

  expect(await screen.findByText('reads: true, changes: true')).toBeDefined();
});

test('workspaces_024_the_person_may_send_none_while_the_workspace_that_opens_is_read_and_in_no_workspace', async () => {
  const shell = drawn(workspacesRead());
  shell.replies(LIST, { kind: 'waits' });

  expect(await screen.findByText('reads: false, changes: false')).toBeDefined();
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(1));
  await act(async () => shell.answerWaiting(LIST, workspacesRead()));

  expect(screen.getByText('reads: false, changes: false')).toBeDefined();
});

test('workspaces_059_the_roles_below_the_persons_own_follow_their_role_in_the_open_workspace_and_are_none_in_no_workspace', async () => {
  const shell = drawn(workspacesRead({ ...ACME, role: 'owner' }), <RolesBelow />);
  shell.replies(BY_ID, workspaceRead(ACME, { role: 'admin' }), workspaceRead(ACME, { role: 'member' }));
  expect(await screen.findByText('below: admin, member.')).toBeDefined();

  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  expect(await screen.findByText('below: member.')).toBeDefined();
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  expect(await screen.findByText('below: .')).toBeDefined();
  undrawAndRemoveStandInShell();

  const none = drawn(workspacesRead(), <RolesBelow />);
  none.replies(LIST, { kind: 'waits' });
  expect(await screen.findByText('below: .')).toBeDefined();
  await act(async () => none.answerWaiting(LIST, workspacesRead()));
  expect(screen.getByText('below: .')).toBeDefined();
});
