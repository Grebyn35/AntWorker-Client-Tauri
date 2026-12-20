// What the window tests of what changes the open workspace share (TEST-07): the operations that
// read the person's workspaces and a workspace again, and those reads as the stand-in takes them, a
// failure of each kind of those reads, the reasons of `stream.closed` that change nothing of the
// person's access, a read of a workspace's members, which a refusal can have the area answer, how
// that request ends, and that it hasn't ended once a turn has passed, the answers of a read of Acme
// again that have the area's answer end it as answered, what a test reads of the open workspace,
// the workspaces that the window asked the shell to keep, the area drawn where it takes frames,
// with the region of the toasts, on a stand-in for the shell that answers its reads, with Acme
// open, with its read again under way, or gone, and the tests that the answer to a refused
// permission and the answer to a workspace not found share, which take the refusal.

import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, type ReactNode, useState } from 'react';
import { expect } from 'vitest';
import type { CloseReason } from '../../src/contract';
import { send, Toasts } from '../../src/shell';
import { HeldWorkspace, NoWorkspace, useOpenWorkspace, WorkspaceControl } from '../../src/workspaces';
import { type DENIED, failuresOfEachKind, GONE } from './answers';
import { settled, undraw } from './draw';
import {
  ACME,
  drawInStart,
  SIDE_PROJECT,
  workspaceRead,
  workspacesRead,
  workspaceUpdated,
} from './frame_reads';
import { type Reply, type StandInShell, shellTakingLines, TRACE_ID } from './shell';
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
 * Draws the area with Acme open, as {@link acmeOpen} does, whose first read again waits, and whose
 * reads of a workspace by its ID after it answer `again`, in turn, and sends the frame that has it
 * read Acme again: gives the stand-in once that read is sent.
 */
export async function acmeReadAgainUnderWay(...again: Reply[]): Promise<StandInShell> {
  const shell = await acmeOpen({ kind: 'waits' }, ...again);
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));
  return shell;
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
 * A refusal that has the bridge ask the area its answer, as the stand-in gives it: of a permission,
 * `DENIED`, which the area's answer to a refused permission answers, or of a workspace of which the
 * person is no member, `GONE`, which its answer to a workspace not found answers.
 */
export type AskingRefusal = typeof DENIED | typeof GONE;

/** What the code that sent a request gets back where `refusal` comes back to it. */
export function refusedOf(refusal: AskingRefusal) {
  return { ...refusal, trace_id: TRACE_ID };
}

/** What the code that sent a request gets back where the area answered `refusal`: the request ended as answered. */
export function answeredOf(refusal: AskingRefusal) {
  return { kind: 'answered', code: refusal.code };
}

/**
 * The answer of a read of Acme again that has the area's answer to `refusal` of a request of Acme
 * end the request as answered: {@link WITHOUT} for `DENIED` (WORKSPACES-014), and `GONE` for
 * `GONE`, which has the area read the person's workspaces, and end the request once that read has
 * ended (WORKSPACES-018).
 */
export function answeringRead(refusal: AskingRefusal): Exclude<Reply, { kind: 'waits' }> {
  return refusal.code === GONE.code ? GONE : WITHOUT;
}

/** How a request that {@link askAbout} sent ended, as it gives it. */
export interface RequestEnd {
  /** How the request ended, `null` until it has. */
  ended: unknown;
  /** Whether the window showed Side Project open as it ended, `null` until it has. */
  shownAsItEnded: boolean | null;
}

/**
 * Has `shell` refuse {@link members} with `refusal`, sends it of Acme, and gives how the request
 * ended, as {@link RequestEnd} holds it, and the promise of that end.
 */
export function askAbout(shell: StandInShell, refusal: AskingRefusal) {
  shell.replies(MEMBERS, refusal);
  const end: RequestEnd = { ended: null, shownAsItEnded: null };
  const ending = members().then((ended) => {
    end.ended = ended;
    end.shownAsItEnded = screen.queryByText('open: Side Project') !== null;
  });
  return { end, ending };
}

/**
 * Fails unless the request whose end `end` holds hasn't ended once a turn of the event loop has
 * passed ({@link settled}), in which an answer given at once would have ended it.
 */
export async function expectNotEndedYet(end: RequestEnd): Promise<void> {
  await settled();
  expect(end.ended).toBeNull();
}

/**
 * Fails unless the area's answer to `refusal` of a request of Acme, asked while the person's
 * workspaces are read after Acme went, waits for that read, and ends the request as answered once
 * it has ended, as the window shows Side Project, which it opened, with no read of Acme again
 * (WORKSPACES-018).
 */
export async function expectAnAskAboutTheWorkspaceThatWentToWaitForTheRead(refusal: AskingRefusal) {
  const shell = await acmeWent();
  const { end, ending } = askAbout(shell, refusal);
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));
  await expectNotEndedYet(end);

  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  await act(() => ending);

  expect(end.ended).toEqual(answeredOf(refusal));
  expect(end.shownAsItEnded).toBe(true);
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
}

/**
 * Fails unless `refusal` of a request of Acme, asked while Acme's read again is under way, comes
 * back once that read has ended, and not before, where the switcher opens Side Project before it
 * ends, though the read of Side Project that follows is refused as of a workspace that the person
 * is in no more (WORKSPACES-014, WORKSPACES-020).
 */
export async function expectTheRefusalBackWhereAnotherOpenedBeforeTheReadAfterTheAsk(refusal: AskingRefusal) {
  const shell = await acmeReadAgainUnderWay(GONE);
  shell.replies(LIST, workspacesRead());
  const { end, ending } = askAbout(shell, refusal);
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));

  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));
  await expectNotEndedYet(end);
  await act(async () => shell.answerWaiting(BY_ID, workspaceRead(ACME)));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));

  await waitFor(() => expect(end.ended).toEqual(refusedOf(refusal)));
  await act(() => ending);
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id), readOf(SIDE_PROJECT.id)]);
}

/**
 * Fails unless `refusal` of a request of Acme, asked once the area stopped being drawn while the
 * person's workspaces were read after Acme went, comes back at once, with no read of Acme again
 * (WORKSPACES-014, WORKSPACES-020).
 */
export async function expectTheRefusalBackAtOnceOnceTheAreaStoppedBeingDrawnAfterAcmeWent(
  refusal: AskingRefusal,
) {
  const shell = await acmeWent();
  undraw();

  const { end, ending } = askAbout(shell, refusal);

  await waitFor(() => expect(end.ended).toEqual(refusedOf(refusal)));
  await act(() => ending);
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
}

/**
 * Fails unless the area's answer to `refusal` of a request of Acme, asked while Acme's read again is
 * under way, ends the request as answered where that read is refused as of a workspace that the
 * person is in no more, once the window shows Side Project, which the read of the person's
 * workspaces after it opened, with no read of Acme again (WORKSPACES-018).
 */
export async function expectAnAnswerWhereTheReadUnderWayAsItAsksFindsThatAcmeWent(refusal: AskingRefusal) {
  const shell = await acmeReadAgainUnderWay();
  shell.replies(LIST, workspacesRead(SIDE_PROJECT));
  const { end, ending } = askAbout(shell, refusal);
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));

  await act(async () => shell.answerWaiting(BY_ID, GONE));

  await waitFor(() => expect(end.ended).toEqual(answeredOf(refusal)));
  await act(() => ending);
  expect(end.shownAsItEnded).toBe(true);
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
}

/**
 * Fails unless the area's answer to `refusal` of a request of Acme ends the request as answered
 * where the read of Acme that it waits for is refused as of a workspace that the person is in no
 * more once the switcher opened Side Project, with no read of the person's workspaces
 * (WORKSPACES-018).
 */
export async function expectAnAnswerWithNothingReadWhereAcmeWentOnceAnotherOpened(refusal: AskingRefusal) {
  const shell = await acmeOpen({ kind: 'waits' });
  const { end, ending } = askAbout(shell, refusal);
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));

  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));
  await act(async () => shell.answerWaiting(BY_ID, GONE));

  await waitFor(() => expect(end.ended).toEqual(answeredOf(refusal)));
  await act(() => ending);
  expect(shell.requestsOf(LIST)).toHaveLength(1);
  expect(screen.getByText('open: Side Project')).toBeDefined();
}

/**
 * Fails unless `refusal` of a request of Acme, whose answer begins a read of Acme again, comes back
 * once that read has ended, with the answer that {@link answeringRead} gives, and not before, where
 * the area stops being drawn before it ends, and unless nothing reads the person's workspaces after
 * it (WORKSPACES-023).
 */
export async function expectTheRefusalBackWhereTheAreaStopsBeingDrawnDuringTheReadAgain(
  refusal: AskingRefusal,
) {
  const shell = await acmeOpen({ kind: 'waits' });
  const { end, ending } = askAbout(shell, refusal);
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));

  undraw();
  await expectNotEndedYet(end);
  await act(async () => shell.answerWaiting(BY_ID, answeringRead(refusal)));
  await act(() => ending);

  expect(end.ended).toEqual(refusedOf(refusal));
  expect(shell.requestsOf(LIST)).toHaveLength(1);
}

/**
 * Fails unless `refusal` of a request of Acme, whose answer waits for the read of the person's
 * workspaces after Acme went, comes back once that read has ended, and not before, where the area
 * stops being drawn before it ends, and unless the window holds none of the workspaces that the
 * read answered, which it would ask the shell to keep (WORKSPACES-023).
 */
export async function expectTheRefusalBackWhereTheAreaStopsBeingDrawnDuringTheReadAfterAcmeWent(
  refusal: AskingRefusal,
) {
  const shell = await acmeWent();
  const { end, ending } = askAbout(shell, refusal);
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));
  await expectNotEndedYet(end);

  undraw();
  await expectNotEndedYet(end);
  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  await act(() => ending);

  expect(end.ended).toEqual(refusedOf(refusal));
  expect(kept(shell)).toEqual([{ choice: { workspace_id: ACME.id } }]);
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
}

/**
 * Fails unless `refusal` of a request of Acme, asked while Acme's read again is under way, comes
 * back once that read has ended, and not before, where the area stops being drawn before it ends,
 * with no read of a workspace after it, though each read of Acme answers as {@link answeringRead}
 * gives (WORKSPACES-014, WORKSPACES-020).
 */
export async function expectTheRefusalBackWhereTheAreaStopsBeingDrawnBeforeTheReadAfterTheAsk(
  refusal: AskingRefusal,
) {
  const shell = await acmeReadAgainUnderWay(answeringRead(refusal));
  const { end, ending } = askAbout(shell, refusal);
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));

  undraw();
  await expectNotEndedYet(end);
  await act(async () => shell.answerWaiting(BY_ID, answeringRead(refusal)));
  await act(() => ending);

  expect(end.ended).toEqual(refusedOf(refusal));
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
  expect(shell.requestsOf(LIST)).toHaveLength(1);
}

/**
 * Fails unless the area's answer to `refusal` of a request that names Acme's ID in capitals reads
 * Acme again, by the ID that the area holds, and ends the request as answered, where that read
 * answers as {@link answeringRead} gives, and the read of the person's workspaces after it, where
 * one follows, answers Side Project (WORKSPACES-014, WORKSPACES-020).
 */
export async function expectTheOpenWorkspaceToBeTheOneThatTheRequestNamesWhateverTheCaseOfTheIdsLetters(
  refusal: AskingRefusal,
) {
  const shell = await acmeOpen(answeringRead(refusal));
  shell.replies(MEMBERS, refusal);
  shell.replies(LIST, workspacesRead(SIDE_PROJECT));

  const ended = await act(() => members(ACME.id.toUpperCase()));

  expect(ended).toEqual(answeredOf(refusal));
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
}

/**
 * Fails unless `refusal` of a request of Side Project, while Acme is open, comes back with no read
 * of a workspace, though a read of Acme would answer as {@link answeringRead} gives
 * (WORKSPACES-014, WORKSPACES-020).
 */
export async function expectTheRefusalInAnotherWorkspaceThanTheOpenOneToReadNothingAndComeBack(
  refusal: AskingRefusal,
) {
  const shell = await acmeOpen(answeringRead(refusal));
  shell.replies(MEMBERS, refusal);

  const ended = await act(() => members(SIDE_PROJECT.id));

  expect(ended).toEqual(refusedOf(refusal));
  expect(shell.requestsOf(BY_ID)).toEqual([]);
}

/**
 * Fails unless `refusal` of a request of Acme, sent once the area stopped being drawn, comes back
 * with no read of a workspace, though a read of Acme would answer as {@link answeringRead} gives
 * (WORKSPACES-014, WORKSPACES-020).
 */
export async function expectTheRefusalBackWithNothingReadWhereTheAreaIsntDrawn(refusal: AskingRefusal) {
  const shell = await acmeOpen(answeringRead(refusal));
  shell.replies(MEMBERS, refusal);
  undraw();

  const ended = await members();

  expect(ended).toEqual(refusedOf(refusal));
  expect(shell.requestsOf(BY_ID)).toEqual([]);
}
