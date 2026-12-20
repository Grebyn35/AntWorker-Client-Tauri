// What the window tests of what changes the open workspace share (TEST-07): the operations that
// read the person's workspaces and a workspace again, a failure of each kind of those reads, the
// refusal that says that the person is in a workspace no more, a read of a workspace's members,
// which a refusal can have the area answer, what a test reads of the open workspace, the
// workspaces that the window asked the shell to keep, and the area drawn where it takes frames,
// with the region of the toasts, on a stand-in for the shell that answers its reads.

import { screen, waitFor } from '@testing-library/dom';
import { act, type ReactNode, useState } from 'react';
import { expect } from 'vitest';
import { send, Toasts } from '../../src/shell';
import { HeldWorkspace, NoWorkspace, useOpenWorkspace, WorkspaceControl } from '../../src/workspaces';
import { ACME, drawInStart, SIDE_PROJECT, workspacesRead, workspaceUpdated } from './frame_reads';
import { failuresOfEachKind } from './answers';
import { type Reply, type StandInShell, shellTakingLines } from './shell';
import { keepEachChoice } from './window_frame';

/** The operation that reads the person's workspaces. */
export const LIST = 'GET /v1/workspaces';

/** The operation by which the area reads a workspace by its ID. */
export const BY_ID = 'GET /v1/workspaces/{workspace_id}';

/**
 * An operation of a workspace whose `x-permission` is `members.read`, which Acme's permissions
 * hold, and for which the copy documents `request.not_found`.
 */
export const MEMBERS = 'GET /v1/workspaces/{workspace_id}/members';

/**
 * A failure of each kind that ARCH-05 names, as `failuresOfEachKind` gives them, of a read of the
 * person's workspaces or of a workspace by its ID, for each of which the copy documents the refusal
 * `request.second_factor_setup_required` that an area answers.
 */
export const FAILURES = failuresOfEachKind('request.second_factor_setup_required');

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
 * What the test draws while the person is signed in, `children`, with a button `Sign out` that
 * stops drawing it, as a sign-out takes the window's frame away while the region of the toasts
 * stays.
 */
function SignedIn({ children }: { readonly children: ReactNode }) {
  const [signedIn, setSignedIn] = useState(true);
  return signedIn ? (
    <>
      {children}
      <button type="button" onClick={() => setSignedIn(false)}>
        Sign out
      </button>
    </>
  ) : null;
}

/**
 * Draws the area where it takes frames, on a stand-in for the shell whose read of the workspaces
 * answers `opening`, and whose reads of a workspace by its ID answer `again`, in turn, and gives
 * the stand-in.
 */
export function drawn(opening: Reply, ...again: Reply[]): StandInShell {
  const shell = shellTakingLines();
  shell.replies(LIST, opening);
  shell.replies(BY_ID, ...again);
  keepEachChoice(shell);
  drawInStart(
    shell,
    <>
      <SignedIn>
        <HeldWorkspace>
          <Shows />
        </HeldWorkspace>
      </SignedIn>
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
 * Sends a read of the members of the workspace `workspace`, Acme where none is given, through the
 * bridge's `send`, and gives how it ends: the answer, or the failure that it was rejected with.
 */
export function members(workspace: string = ACME.id): Promise<unknown> {
  return send({ operation: MEMBERS, path: { workspace_id: workspace } }).then(
    (answer) => answer,
    (failure: unknown) => failure,
  );
}

/** The workspaces that the window asked `shell` to keep, as the inputs of `choose` that name one, in turn. */
export function kept(shell: StandInShell): unknown[] {
  return shell.inputsOf('choose').filter((input) => 'workspace_id' in (input as { choice: object }).choice);
}

/**
 * Draws the area with Acme open, whose read again is refused as of a workspace that the person is
 * in no more, and whose read of the person's workspaces after it waits, and sends the frame that
 * has it read Acme again: gives the stand-in once that read is sent.
 */
export async function acmeWent(): Promise<StandInShell> {
  const shell = await acmeOpen(GONE);
  shell.replies(LIST, { kind: 'waits' });
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));
  return shell;
}
