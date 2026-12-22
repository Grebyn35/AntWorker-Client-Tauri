import { screen, waitFor } from '@testing-library/dom';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  ACME,
  drawInStart,
  workspaceRead,
  workspacesRead,
  workspaceUpdated,
} from '../../tests/window/window_frame_reads';
import { BY_ID, shellKeeping, WITHOUT } from '../../tests/window/workspace_again';
import { HeldWorkspace, useMaySend } from '.';

afterEach(undrawAndRemoveStandInShell);

/** Says whether the person may read the members of the open workspace, and whether they may change a member's role. */
function MaySend() {
  const maySend = useMaySend();
  const reads = maySend('GET /v1/workspaces/{workspace_id}/members');
  const changes = maySend('PATCH /v1/workspaces/{workspace_id}/members/{user_id}');
  return <p>{`reads: ${reads}, changes: ${changes}`}</p>;
}

/** Draws {@link MaySend} in the area, on a stand-in whose read of the workspaces answers `opening`, and gives the stand-in. */
function drawn(opening: ReturnType<typeof workspacesRead>) {
  const shell = shellKeeping(opening);
  drawInStart(
    shell,
    <HeldWorkspace>
      <MaySend />
    </HeldWorkspace>,
  );
  return shell;
}

test('workspaces_024_the_person_may_send_an_operation_whose_permission_the_open_workspace_holds_and_no_other', async () => {
  drawn(workspacesRead(ACME));

  expect(await screen.findByText('reads: true, changes: false')).toBeDefined();
});

test('workspaces_024_the_answer_follows_the_permissions_that_a_read_of_the_workspace_again_gives', async () => {
  const shell = drawn(workspacesRead(ACME));
  shell.replies(BY_ID, WITHOUT, workspaceRead(ACME, { permissions: ['members.update', 'members.read'] }));
  await screen.findByText('reads: true, changes: false');

  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  expect(await screen.findByText('reads: false, changes: false')).toBeDefined();
  await act(() => shell.frame(workspaceUpdated(ACME.id)));

  expect(await screen.findByText('reads: true, changes: true')).toBeDefined();
});

test('workspaces_024_the_person_may_send_none_while_the_workspace_that_opens_is_read_and_in_no_workspace', async () => {
  const shell = drawn(workspacesRead());
  shell.replies('GET /v1/workspaces', { kind: 'waits' });

  expect(await screen.findByText('reads: false, changes: false')).toBeDefined();
  await waitFor(() => expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(1));
  await act(async () => shell.answerWaiting('GET /v1/workspaces', workspacesRead()));

  expect(screen.getByText('reads: false, changes: false')).toBeDefined();
});
