// What the window tests of the area's answers to a refused permission and to a workspace not found
// share (TEST-07): the answers of a read of Acme again that have the area's answer end a request as
// answered, how a request that a test sends ends, with what the window shows as it ends, and that
// it hasn't ended once a turn has passed, a request asked about while the switcher opens another
// workspace before the read after the ask, and the tests that the two answers share, which take
// the refusal. The refusals that have the bridge ask the area its answer, and what the code that
// sent a request gets back where the refusal comes back to it or the request ends as answered, are
// in `answers.ts`.

import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect } from 'vitest';
import { holdKeptWorkspace } from '../../src/workspaces';
import { type AskingRefusal, answeredOf, GONE, refusedOf } from './answers';
import { settled, undraw, undrawAndRemoveStandInShell } from './draw';
import type { Reply, StandInShell } from './shell';
import { ACME, SIDE_PROJECT, workspaceRead, workspacesRead } from './window_frame_reads';
import {
  acmeOpen,
  acmeReadAgainUnderWay,
  acmeWent,
  BY_ID,
  firstReadUnderWay,
  kept,
  LIST,
  MEMBERS,
  members,
  readOf,
  WITHOUT,
} from './workspace_again';

/**
 * The answer of a read of Acme again that has the area's answer to `refusal` of a request of Acme
 * end the request as answered: {@link WITHOUT} for `DENIED` (WORKSPACES-014), and `GONE` for
 * `GONE`, which has the area read the person's workspaces, and end the request once that read has
 * ended (WORKSPACES-018).
 */
function answeringRead(refusal: AskingRefusal): Exclude<Reply, { kind: 'waits' }> {
  return refusal.code === GONE.code ? GONE : WITHOUT;
}

/** How a request that {@link askAbout} sent ended, as it gives it. */
interface RequestEnd {
  /** How the request ended, `null` until it has. */
  ended: unknown;
  /** Whether the window showed the text that {@link askAbout} reads as the request ended, `null` until it has. */
  shownAsItEnded: boolean | null;
}

/**
 * Has `shell` refuse {@link members} with `refusal`, sends it of the workspace `workspace`, Acme
 * where none is given, and gives how the request ended, as {@link RequestEnd} holds it, with whether
 * the window showed the text `shows`, `open: Side Project` where none is given, as it ended, and the
 * promise of that end.
 */
export function askAbout(
  shell: StandInShell,
  refusal: AskingRefusal,
  shows = 'open: Side Project',
  workspace?: string,
) {
  shell.replies(MEMBERS, refusal);
  const end: RequestEnd = { ended: null, shownAsItEnded: null };
  const ending = members(workspace).then((ended) => {
    end.ended = ended;
    end.shownAsItEnded = screen.queryByText(shows) !== null;
  });
  return { end, ending };
}

/**
 * Fails unless the request whose end `end` holds hasn't ended once a turn of the event loop has
 * passed ({@link settled}), in which an answer given at once would have ended it.
 */
async function expectNotEndedYet(end: RequestEnd): Promise<void> {
  await settled();
  expect(end.ended).toBeNull();
}

/**
 * Has `shell` refuse a request of the workspace `workspace`, Acme where none is given, with
 * `refusal`, sends it as {@link askAbout} does, and fails unless the refusal has come back once a
 * turn of the event loop has passed.
 */
async function expectTheRefusalBackAtOnce(
  shell: StandInShell,
  refusal: AskingRefusal,
  workspace?: string,
): Promise<void> {
  const { end, ending } = askAbout(shell, refusal, undefined, workspace);
  await settled();
  expect(end.ended).toEqual(refusedOf(refusal));
  await act(() => ending);
}

/**
 * Fails unless `refusal` of a request of Acme comes back where the read of Acme again answers `again`,
 * with one such read, and no read of the person's workspaces after the first.
 */
async function expectTheRefusalBackAfterOneReadAgain(refusal: AskingRefusal, again: Reply): Promise<void> {
  const shell = await acmeOpen(again);
  shell.replies(MEMBERS, refusal);

  const ended = await act(() => members());

  expect(ended).toEqual(refusedOf(refusal));
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
  expect(shell.requestsOf(LIST)).toHaveLength(1);
}

/**
 * Fails unless `refusal` of a request of Acme comes back where the read of Acme again answers Acme,
 * whose permissions hold `members.read`, with no read of the person's workspaces after the first,
 * while the window shows Acme (WORKSPACES-014, WORKSPACES-020).
 */
export async function expectTheRefusalBackWhereTheReadAnswersTheWorkspace(refusal: AskingRefusal) {
  await expectTheRefusalBackAfterOneReadAgain(refusal, workspaceRead(ACME));
  expect(screen.getByText('open: Acme')).toBeDefined();
}

/**
 * Fails unless `refusal` of a request of Acme comes back where the read of Acme again ends with no
 * answer, with no read of the person's workspaces after the first (WORKSPACES-014, WORKSPACES-020).
 */
export async function expectTheRefusalBackWhereTheReadFails(refusal: AskingRefusal) {
  await expectTheRefusalBackAfterOneReadAgain(refusal, { kind: 'no_answer' });
}

/**
 * Fails unless the area's answer to `refusal` of a request of Acme, whose read of Acme again is
 * refused as of a workspace that the person is in no more, ends the request as answered once the
 * window shows what the read of the person's workspaces after it opened: Side Project, where it
 * answers Side Project, and No workspace, where it answers none, with no read of Acme again
 * (WORKSPACES-018).
 */
export async function expectAnAnswerOnceWhatOpenedShowsWhereTheReadFindsThatAcmeWent(refusal: AskingRefusal) {
  const outcomes = [
    { answer: workspacesRead(SIDE_PROJECT), shows: 'open: Side Project' },
    { answer: workspacesRead(), shows: "You're not in a workspace" },
  ];
  for (const { answer, shows } of outcomes) {
    holdKeptWorkspace(null);
    const shell = await acmeOpen(GONE);
    shell.replies(LIST, answer);

    const { end, ending } = askAbout(shell, refusal, shows);
    await act(() => ending);

    expect(end.ended).toEqual(answeredOf(refusal));
    expect(end.shownAsItEnded).toBe(true);
    expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
    undrawAndRemoveStandInShell();
  }
}

/**
 * Fails unless `refusal` of a request of Side Project, asked while the person's workspaces are read
 * after Acme went, comes back at once, with no read of a workspace by its ID after the ask, while the
 * window still shows Acme (WORKSPACES-018), and has Side Project read once the switcher opened it, though
 * that read of the person's workspaces is still under way, and ends as answered where it went too.
 */
export async function expectAnAskAboutAnotherWorkspaceToWaitForNoReadOfThePersonsWorkspaces(
  refusal: AskingRefusal,
) {
  const shell = await acmeWent();
  await expectTheRefusalBackAtOnce(shell, refusal, SIDE_PROJECT.id);
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
  shell.replies(BY_ID, GONE);
  shell.replies(LIST, workspacesRead(ACME));
  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));

  const { end, ending } = askAbout(shell, refusal, undefined, SIDE_PROJECT.id);
  await act(() => ending);

  expect(end.ended).toEqual(answeredOf(refusal));
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id), readOf(SIDE_PROJECT.id)]);
  expect(screen.getByText('open: Acme')).toBeDefined();
}

/**
 * Fails unless the area's answer to `refusal` of a request of Acme, asked once Acme went and the switcher opened
 * Side Project, waits for the read of the person's workspaces after Acme went, though it opens nothing any more,
 * and ends the request as answered then (WORKSPACES-018, ADR-0080).
 */
export async function expectAnAskAboutTheWorkspaceThatWentToWaitForTheReadThatOpensNothing(
  refusal: AskingRefusal,
) {
  const shell = await acmeWent();
  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));
  const { end, ending } = askAbout(shell, refusal);
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));
  await expectNotEndedYet(end);

  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME)));
  await act(() => ending);

  expect(end.ended).toEqual(answeredOf(refusal));
  expect(screen.getByText('open: Side Project')).toBeDefined();
}

/**
 * Fails unless the area's answer to `refusal` of a request of Acme, which names Acme's ID as
 * `named`, as the area holds it where none is given, asked while the person's workspaces are read
 * after Acme went, waits for that read, and ends the request as answered once it has ended, as the
 * window shows Side Project, which it opened, with no read of Acme again (WORKSPACES-018).
 */
export async function expectAnAskAboutTheWorkspaceThatWentToWaitForTheRead(
  refusal: AskingRefusal,
  named?: string,
) {
  const shell = await acmeWent();
  const { end, ending } = askAbout(shell, refusal, undefined, named);
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));
  await expectNotEndedYet(end);

  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  await act(() => ending);

  expect(end.ended).toEqual(answeredOf(refusal));
  expect(end.shownAsItEnded).toBe(true);
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
}

/**
 * Fails unless `refusal` of a request of Acme, asked once the read of the person's workspaces after
 * Acme went ended with no answer, comes back at once, with no read of a workspace after the ask
 * (WORKSPACES-014, WORKSPACES-020).
 */
export async function expectAnAskAboutTheWorkspaceThatWentOnceTheReadAfterItFailedToComeBackAtOnce(
  refusal: AskingRefusal,
) {
  const shell = await acmeWent();
  await act(async () => shell.answerWaiting(LIST, { kind: 'no_answer' }));
  await screen.findByText('failed');

  await expectTheRefusalBackAtOnce(shell, refusal);

  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
  expect(shell.requestsOf(LIST)).toHaveLength(2);
}

/**
 * Has `shell`, on which Acme's read again is under way, refuse a request of Acme with `refusal`,
 * and sends it, as {@link askAbout} does, and, once it is sent, has the switcher open Side Project,
 * fails unless the request hasn't ended then ({@link expectNotEndedYet}), and has Acme's read again
 * answer Acme, whose permissions hold `members.read`: gives how the request ends, as `askAbout`
 * gives it.
 */
export async function askedAsAnotherOpensBeforeTheReadAfterTheAsk(
  shell: StandInShell,
  refusal: AskingRefusal,
) {
  const asked = askAbout(shell, refusal);
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));

  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));
  await expectNotEndedYet(asked.end);
  await act(async () => shell.answerWaiting(BY_ID, workspaceRead(ACME)));
  return asked;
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
  const { end, ending } = await askedAsAnotherOpensBeforeTheReadAfterTheAsk(shell, refusal);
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
 * Draws the area with Acme open, refuses a request of Acme with `refusal`, as {@link askAbout} does,
 * and waits until the read of Acme again that the refusal begins is under way: gives the stand-in,
 * and what `askAbout` gives.
 */
async function askedWithTheReadAgainUnderWay(refusal: AskingRefusal) {
  const shell = await acmeOpen({ kind: 'waits' });
  const asked = askAbout(shell, refusal);
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(1));
  return { shell, ...asked };
}

/**
 * Fails unless the area's answer to `refusal` of a request of Acme ends the request as answered
 * where the read of Acme that it waits for answers `answer` once the switcher opened Side Project,
 * whose permissions hold `members.read`, with no read of the person's workspaces after the first,
 * while the window shows Side Project: `GONE` where none is given (WORKSPACES-018), and for `DENIED`
 * also {@link WITHOUT} (WORKSPACES-014).
 */
export async function expectAnAnswerWithNothingReadWhereAcmesReadEndsOnceAnotherOpened(
  refusal: AskingRefusal,
  answer: Exclude<Reply, { kind: 'waits' }> = GONE,
) {
  const { shell, end, ending } = await askedWithTheReadAgainUnderWay(refusal);

  await userEvent.click(screen.getByRole('button', { name: 'Open Side Project' }));
  await act(async () => shell.answerWaiting(BY_ID, answer));

  await waitFor(() => expect(end.ended).toEqual(answeredOf(refusal)));
  await act(() => ending);
  expect(shell.requestsOf(LIST)).toHaveLength(1);
  expect(screen.getByText('open: Side Project')).toBeDefined();
}

/**
 * Stops drawing the area on `shell`, on which Acme's read again is under way, and on which a request
 * of Acme, whose end `asked` holds, was refused with `refusal`. Fails unless the request hasn't ended
 * then ({@link expectNotEndedYet}), and unless the refusal comes back once that read has answered as
 * {@link answeringRead} gives.
 */
async function expectTheRefusalBackOnceTheReadAgainEndsUndrawn(
  shell: StandInShell,
  refusal: AskingRefusal,
  { end, ending }: ReturnType<typeof askAbout>,
): Promise<void> {
  undraw();
  await expectNotEndedYet(end);
  await act(async () => shell.answerWaiting(BY_ID, answeringRead(refusal)));
  await act(() => ending);
  expect(end.ended).toEqual(refusedOf(refusal));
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
  const { shell, ...asked } = await askedWithTheReadAgainUnderWay(refusal);

  await expectTheRefusalBackOnceTheReadAgainEndsUndrawn(shell, refusal, asked);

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
  const asked = askAbout(shell, refusal);
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));

  await expectTheRefusalBackOnceTheReadAgainEndsUndrawn(shell, refusal, asked);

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
 * Fails unless `refusal` of a request of Acme, sent while the first read of the person's workspaces
 * is under way, where no workspace is open and none went, comes back at once, with no read of a
 * workspace by its ID (WORKSPACES-014, WORKSPACES-020).
 */
export async function expectTheRefusalBackAtOnceWhileTheFirstReadIsUnderWay(refusal: AskingRefusal) {
  const shell = await firstReadUnderWay(workspaceRead(ACME));
  shell.replies(MEMBERS, refusal);

  const ended = await act(() => members());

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
