// What the window tests of what changes the open workspace share (TEST-07): the operation that
// reads a workspace again, the refusal that says that the person is in it no more, what a test
// reads of the open workspace, and the area drawn where it takes frames, with the region of the
// toasts, on a stand-in for the shell that answers its reads.

import { screen, waitFor } from '@testing-library/dom';
import { act } from 'react';
import { expect } from 'vitest';
import { Toasts } from '../../src/shell';
import { HeldWorkspace, NoWorkspace, useOpenWorkspace, WorkspaceControl } from '../../src/workspaces';
import { ACME, drawInStart, SIDE_PROJECT, workspacesRead, workspaceUpdated } from './frame_reads';
import { type Reply, type StandInShell, shellTakingLines } from './shell';

/** The operation by which the area reads a workspace by its ID. */
export const BY_ID = 'GET /v1/workspaces/{workspace_id}';

/** The refusal of a read of a workspace by its ID of which the person is no member, as the stand-in gives it. */
export const GONE = { kind: 'refusal', status: 404, code: 'request.not_found' } as const;

/** The path of a picture of a workspace. */
export const PICTURE = '/v1/public/workspace-pictures/5b4a3928-1706-4f5e-8d4c-3b2a19080706';

/**
 * What the test reads of the open workspace: where the read of the workspace that opens is, the
 * open workspace's name, its role, its permissions and its picture, or No workspace where the
 * person is in none, the workspace's control that shows it, `Try again` where the read failed, as
 * the start-up screen's panel gives it, and a button that opens Side Project, as the switcher does.
 */
function Shows() {
  const read = useOpenWorkspace();
  const open = read.state === 'read' ? read.open : null;
  return (
    <>
      <p>{read.state}</p>
      {read.state === 'read' && open === null ? <NoWorkspace went={read.went} /> : null}
      {open === null ? null : (
        <>
          <p>{`open: ${open.name}`}</p>
          <p>{`role: ${open.role}; may: ${open.permissions.join(' ')}`}</p>
          <p>{`picture: ${open.picture_url ?? 'none'}`}</p>
        </>
      )}
      {read.state === 'read' ? <WorkspaceControl open={open} folded={false} onOpen={read.choose} /> : null}
      {read.state === 'failed' ? (
        <button type="button" onClick={read.again}>
          Try again
        </button>
      ) : null}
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
export function drawn(opening: Reply, ...again: Reply[]): StandInShell {
  const shell = shellTakingLines();
  shell.replies('GET /v1/workspaces', opening);
  shell.replies(BY_ID, ...again);
  shell.answer('choose', () => null);
  drawInStart(
    shell,
    <>
      <HeldWorkspace>
        <Shows />
      </HeldWorkspace>
      <Toasts />
    </>,
  );
  return shell;
}

/** Draws the area as {@link drawn} does with Acme open, and waits until it shows. */
export async function acmeOpen(...again: Reply[]): Promise<StandInShell> {
  const shell = drawn(workspacesRead(ACME, SIDE_PROJECT), ...again);
  await screen.findByText('open: Acme');
  return shell;
}

/** The read of the workspace `id` by its ID, as the stand-in takes it. */
export const readOf = (id: string) => ({ operation: BY_ID, path: { workspace_id: id } });

/**
 * Draws the area with Acme open, whose read again is refused as of a workspace that the person is
 * in no more, and whose read of the person's workspaces after it waits, and sends the frame that
 * has it read Acme again: gives the stand-in once that read is sent.
 */
export async function acmeWent(): Promise<StandInShell> {
  const shell = await acmeOpen(GONE);
  shell.replies('GET /v1/workspaces', { kind: 'waits' });
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(2));
  return shell;
}
