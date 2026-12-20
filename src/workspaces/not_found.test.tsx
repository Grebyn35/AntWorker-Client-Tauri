import { screen, waitFor } from '@testing-library/dom';
import { act } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { GONE } from '../../tests/window/answers';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { ACME, SIDE_PROJECT, workspaceRead, workspacesRead } from '../../tests/window/window_frame_reads';
import {
  acmeOpen,
  acmeReadAgainUnderWay,
  acmeWent,
  BY_ID,
  LIST,
  MEMBERS,
  members,
  readOf,
} from '../../tests/window/workspace_again';
import {
  answeredOf,
  expectAnAnswerWhereTheReadUnderWayAsItAsksFindsThatAcmeWent,
  expectAnAnswerWithNothingReadWhereAcmeWentOnceAnotherOpened,
  expectAnAskAboutTheWorkspaceThatWentToWaitForTheRead,
  expectTheOpenWorkspaceToBeTheOneThatTheRequestNamesWhateverTheCaseOfTheIdsLetters,
  expectTheRefusalBackAtOnceOnceTheAreaStoppedBeingDrawnAfterAcmeWent,
  expectTheRefusalBackWhereAnotherOpenedBeforeTheReadAfterTheAsk,
  expectTheRefusalBackWhereTheAreaStopsBeingDrawnBeforeTheReadAfterTheAsk,
  expectTheRefusalBackWhereTheAreaStopsBeingDrawnDuringTheReadAfterAcmeWent,
  expectTheRefusalBackWhereTheAreaStopsBeingDrawnDuringTheReadAgain,
  expectTheRefusalBackWithNothingReadWhereTheAreaIsntDrawn,
  expectTheRefusalInAnotherWorkspaceThanTheOpenOneToReadNothingAndComeBack,
  refusedOf,
} from '../../tests/window/workspace_answers';
import { answerWith } from '../shell';
import { holdKeptWorkspace } from './kept';
import { readWorkspaceAgain } from './open';

/** The refusal of a workspace of which the person is no member, as the code that sent the request gets it back. */
const REFUSED = refusedOf(GONE);

/** The request ended as answered, as the code that sent it gets it. */
const ANSWERED = answeredOf(GONE);

beforeEach(() => {
  holdKeptWorkspace(null);
  answerWith({ notFound: readWorkspaceAgain });
});
afterEach(undrawAndRemoveStandInShell);

test('workspaces_018_where_the_read_of_a_refusal_of_not_found_in_the_open_workspace_is_refused_so_the_request_ends_as_answered_once_the_next_shows', async () => {
  const shell = await acmeOpen(GONE);
  shell.replies(MEMBERS, GONE);
  shell.replies(LIST, workspacesRead(SIDE_PROJECT));
  let shownAsItEnded: boolean | null = null;

  const ended = await act(() =>
    members().then((end) => {
      shownAsItEnded = screen.queryByText('open: Side Project') !== null;
      return end;
    }),
  );

  expect(ended).toEqual(ANSWERED);
  expect(shownAsItEnded).toBe(true);
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
});

test('workspaces_020_where_the_read_answers_the_workspace_the_refusal_comes_back', async () => {
  const shell = await acmeOpen(workspaceRead(ACME));
  shell.replies(MEMBERS, GONE);

  const ended = await act(() => members());

  expect(ended).toEqual(REFUSED);
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
  expect(shell.requestsOf(LIST)).toHaveLength(1);
  expect(screen.getByText('open: Acme')).toBeDefined();
});

test('workspaces_020_where_the_read_fails_in_another_way_the_refusal_comes_back', async () => {
  const shell = await acmeOpen({ kind: 'no_answer' });
  shell.replies(MEMBERS, GONE);

  const ended = await act(() => members());

  expect(ended).toEqual(REFUSED);
  expect(shell.requestsOf(LIST)).toHaveLength(1);
});

test('workspaces_020_the_open_workspace_is_the_one_that_the_request_names_whatever_the_case_of_the_ids_letters', async () => {
  await expectTheOpenWorkspaceToBeTheOneThatTheRequestNamesWhateverTheCaseOfTheIdsLetters(GONE);
});

test('workspaces_020_a_refusal_in_another_workspace_than_the_open_one_reads_nothing_and_comes_back', async () => {
  await expectTheRefusalInAnotherWorkspaceThanTheOpenOneToReadNothingAndComeBack(GONE);
});

test('workspaces_020_where_the_area_isnt_drawn_the_refusal_comes_back_and_nothing_is_read', async () => {
  await expectTheRefusalBackWithNothingReadWhereTheAreaIsntDrawn(GONE);
});

test('workspaces_020_an_ask_while_a_read_is_under_way_waits_for_the_read_that_begins_after_it', async () => {
  const shell = await acmeReadAgainUnderWay(GONE);
  shell.replies(LIST, workspacesRead(SIDE_PROJECT));
  shell.replies(MEMBERS, GONE);

  const ending = members();
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));
  await act(async () => shell.answerWaiting(BY_ID, workspaceRead(ACME)));

  expect(await act(() => ending)).toEqual(ANSWERED);
  expect(shell.requestsOf(BY_ID)).toHaveLength(2);
});

test('workspaces_018_an_ask_of_not_found_about_the_workspace_that_went_while_the_persons_workspaces_are_read_waits_for_that_read', async () => {
  await expectAnAskAboutTheWorkspaceThatWentToWaitForTheRead(GONE);
});

test('workspaces_018_an_ask_of_not_found_about_another_workspace_while_the_persons_workspaces_are_read_after_one_went_comes_back_at_once', async () => {
  const shell = await acmeWent();
  shell.replies(MEMBERS, GONE);

  const ended = await act(() => members(SIDE_PROJECT.id));

  expect(ended).toEqual(REFUSED);
});

test('workspaces_020_where_the_switcher_opened_another_before_a_read_begins_after_the_ask_the_refusal_comes_back_whatever_that_ones_read_finds', async () => {
  await expectTheRefusalBackWhereAnotherOpenedBeforeTheReadAfterTheAsk(GONE);
});

test('workspaces_020_where_the_area_stops_being_drawn_while_the_persons_workspaces_are_read_after_the_open_one_went_an_ask_about_it_comes_back_at_once', async () => {
  await expectTheRefusalBackAtOnceOnceTheAreaStoppedBeingDrawnAfterAcmeWent(GONE);
});

test('workspaces_020_where_the_area_stops_being_drawn_before_a_read_begins_after_the_ask_the_refusal_comes_back', async () => {
  await expectTheRefusalBackWhereTheAreaStopsBeingDrawnBeforeTheReadAfterTheAsk(GONE);
});

test('workspaces_018_where_the_read_under_way_as_the_bridge_asks_of_not_found_is_refused_so_the_request_ends_as_answered_once_what_opened_shows', async () => {
  await expectAnAnswerWhereTheReadUnderWayAsItAsksFindsThatAcmeWent(GONE);
});

test('workspaces_018_where_the_read_that_an_answer_to_not_found_waits_for_is_refused_so_once_another_workspace_opened_the_request_ends_as_answered_with_nothing_read', async () => {
  await expectAnAnswerWithNothingReadWhereAcmeWentOnceAnotherOpened(GONE);
});

test('workspaces_023_where_the_area_stops_being_drawn_while_the_read_again_that_an_answer_to_not_found_waits_for_is_under_way_the_refusal_comes_back_once_it_ends', async () => {
  await expectTheRefusalBackWhereTheAreaStopsBeingDrawnDuringTheReadAgain(GONE);
});

test('workspaces_023_where_the_area_stops_being_drawn_while_the_persons_workspaces_are_read_after_the_workspace_that_an_answer_to_not_found_asks_of_went_the_refusal_comes_back_once_that_read_ends', async () => {
  await expectTheRefusalBackWhereTheAreaStopsBeingDrawnDuringTheReadAfterAcmeWent(GONE);
});
