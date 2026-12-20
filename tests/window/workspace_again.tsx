// What the window tests of what changes the open workspace share (TEST-07): the operations that
// read the person's workspaces and a workspace again, and those reads as the stand-in takes them, a
// failure of each kind of those reads, the reasons of `stream.closed` that change nothing of the
// person's access, a read of a workspace's members, which a refusal can have the area answer, the
// answer of a read of Acme whose permissions don't hold `members.read`, a stand-in for the shell
// that answers the reads of the person's workspaces, and one that keeps each choice too, what a
// test reads of the open workspace, the workspaces that the window asked the shell to keep, the
// area drawn where it takes frames, with the region of the toasts, on a stand-in that the test
// gives, or on one that answers its reads, with its first read under way, with Acme open, with its
// read again sent, or under way, or gone, or where the person is in none, and the tests of a frame
// that comes while the person's workspaces are read, which that read's end decides.
// What the tests of the area's answers to a refused permission and to a workspace not found share
// is in `workspace_answers.tsx`.
import { screen, waitFor } from '@testing-library/dom';
import { act, type ReactNode, useState } from 'react';
import { expect } from 'vitest';
import type { CloseReason, Frame } from '../../src/contract';
import { send, Toasts } from '../../src/shell';
import { HeldWorkspace, NoWorkspace, useOpenWorkspace, WorkspaceControl } from '../../src/workspaces';
import { failuresOfEachKind, GONE } from './answers';
import { settled } from './draw';
import { type Reply, type StandInShell, shellTakingLines } from './shell';
import { keepEachChoice } from './window_frame';
import {
  ACME,
  drawInStart,
  SIDE_PROJECT,
  workspaceRead,
  workspacesRead,
  workspaceUpdated,
} from './window_frame_reads';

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

/** Each reason of `stream.closed`, as the contract's `CloseReason` lists them: the compiler fails on a record that lacks one. */
const REASONS: Record<CloseReason, null> = {
  session_ended: null,
  access_changed: null,
  lagging: null,
  shutdown: null,
  interrupted: null,
};

/** Each reason of `stream.closed` but `access_changed`. */
export const OTHER_REASONS = (Object.keys(REASONS) as CloseReason[]).filter(
  (reason) => reason !== 'access_changed',
);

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

/** A stand-in for the shell that gives the reads of the person's workspaces `replies`, in turn. */
export function shellReplying(...replies: Reply[]): StandInShell {
  const shell = shellTakingLines();
  shell.replies(LIST, ...replies);
  return shell;
}

/**
 * A stand-in for the shell that gives the reads of the person's workspaces `replies`, in turn, as
 * {@link shellReplying} does, and keeps each choice ({@link keepEachChoice}).
 */
export function shellKeeping(...replies: Reply[]): StandInShell {
  const shell = shellReplying(...replies);
  keepEachChoice(shell);
  return shell;
}

/**
 * Draws the area where it takes frames, on `shell`, with what the test reads of the open workspace
 * ({@link Shows}) while the person is signed in, and the region of the toasts.
 */
export function drawTheArea(shell: StandInShell): void {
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
}

/**
 * Draws the area as {@link drawTheArea} does, on a stand-in for the shell whose read of the
 * workspaces answers `opening`, whose reads of a workspace by its ID answer `again`, in turn, and
 * which keeps each choice, and gives the stand-in.
 */
export function drawn(opening: Reply, ...again: Reply[]): StandInShell {
  const shell = shellKeeping(opening);
  shell.replies(BY_ID, ...again);
  drawTheArea(shell);
  return shell;
}

/**
 * Draws the area as {@link drawn} does, whose first read of the person's workspaces waits, and
 * whose reads of a workspace by its ID answer `again`, in turn, and waits until that first read is
 * sent: gives the stand-in.
 */
export async function firstReadUnderWay(...again: Reply[]): Promise<StandInShell> {
  const shell = drawn({ kind: 'waits' }, ...again);
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(1));
  return shell;
}

/**
 * Draws the area as {@link drawTheArea} does, on a stand-in for the shell that keeps each choice,
 * whose first read of the person's workspaces answers no workspace, and whose reads of them after it
 * answer `next`, in turn, or no workspace where none is given, and waits until it shows No
 * workspace: gives the stand-in.
 */
export async function inNone(...next: Reply[]): Promise<StandInShell> {
  const shell = shellKeeping(workspacesRead(), ...next);
  drawTheArea(shell);
  await screen.findByRole('heading', { name: "You're not in a workspace" });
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

/** The read of the person's workspaces, `LIST` with `limit` 100, as the stand-in takes it. */
export const LIST_READ = { operation: LIST, query: { limit: 100 } };

/** The answer of 200 to a read of Acme by its ID, with the role `member`, whose permissions don't hold `members.read`. */
export const WITHOUT = workspaceRead(ACME, { role: 'member', permissions: ['workspace.read'] });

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
 * Draws the area with Acme open, as {@link acmeOpen} does, whose first read again answers `first`,
 * and whose reads of a workspace by its ID after it answer `again`, in turn, and sends the frame
 * that has it read Acme again: gives the stand-in once that read is sent.
 */
export async function acmeReadAgain(first: Reply, ...again: Reply[]): Promise<StandInShell> {
  const shell = await acmeOpen(first, ...again);
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));
  return shell;
}

/**
 * Draws the area with Acme open, as {@link acmeReadAgain} does, whose first read again waits, and
 * whose reads of a workspace by its ID after it answer `again`, in turn: gives the stand-in once
 * that read is sent.
 */
export function acmeReadAgainUnderWay(...again: Reply[]): Promise<StandInShell> {
  return acmeReadAgain({ kind: 'waits' }, ...again);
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

/**
 * Fails unless the area on `shell`, whose read of the person's workspaces is under way and took a
 * frame then that names Side Project, or says that the replay was cut short or that the person's
 * access changed, has read no workspace by its ID but `before` a turn of the event loop later, and
 * reads Side Project again once that read answers Side Project and it opened: that read by its ID
 * answers the name Side Project Ltd, which then shows (WORKSPACES-013, WORKSPACES-017).
 */
export async function expectSideProjectReadAgainOnceItOpens(
  shell: StandInShell,
  before: readonly unknown[],
): Promise<void> {
  shell.replies(BY_ID, workspaceRead(SIDE_PROJECT, { name: 'Side Project Ltd' }));
  await act(async () => undefined);
  expect(shell.requestsOf(BY_ID)).toEqual(before);

  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));

  expect(await screen.findByText('open: Side Project Ltd')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toEqual([...before, readOf(SIDE_PROJECT.id)]);
}

/**
 * Sends `frame` to the area on `shell`, whose read of the person's workspaces is under way, and has
 * that read end with no answer: fails unless the area shows that it failed, and, a turn of the
 * event loop later, `shell` holds `reads` reads of the person's workspaces, so that the frame read
 * nothing (WORKSPACES-017).
 */
export async function expectNothingReadWhereTheReadFails(
  shell: StandInShell,
  frame: Frame,
  reads: number,
): Promise<void> {
  await act(() => shell.frame(frame));

  await act(async () => shell.answerWaiting(LIST, { kind: 'no_answer' }));

  expect(await screen.findByText('failed')).toBeDefined();
  await settled();
  expect(shell.requestsOf(LIST)).toHaveLength(reads);
}
