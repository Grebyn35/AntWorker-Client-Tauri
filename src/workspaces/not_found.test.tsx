import { waitFor } from '@testing-library/dom';
import { act } from 'react';
import { beforeEach, expect, test } from 'vitest';
import { answeredOf, GONE } from '../../tests/window/answers';
import { ACME, SIDE_PROJECT, workspaceRead, workspacesRead } from '../../tests/window/window_frame_reads';
import { acmeReadAgainUnderWay, BY_ID, LIST, MEMBERS } from '../../tests/window/workspace_again';
import {
  askAbout,
  expectAnAnswerOnceWhatOpenedShowsWhereTheReadFindsThatAcmeWent,
  expectAnAnswerWhereTheReadUnderWayAsItAsksFindsThatAcmeWent,
  expectAnAnswerWithNothingReadWhereAcmesReadEndsOnceAnotherOpened,
  expectAnAskAboutAnotherWorkspaceToWaitForNoReadOfThePersonsWorkspaces,
  expectAnAskAboutTheWorkspaceThatWentOnceTheReadAfterItFailedToComeBackAtOnce,
  expectAnAskAboutTheWorkspaceThatWentToWaitForTheRead,
  expectAnAskAboutTheWorkspaceThatWentToWaitForTheReadThatOpensNothing,
  expectTheOpenWorkspaceToBeTheOneThatTheRequestNamesWhateverTheCaseOfTheIdsLetters,
  expectTheRefusalBackAtOnceOnceTheAreaStoppedBeingDrawnAfterAcmeWent,
  expectTheRefusalBackAtOnceWhileTheFirstReadIsUnderWay,
  expectTheRefusalBackWhereAnotherOpenedBeforeTheReadAfterTheAsk,
  expectTheRefusalBackWhereTheAreaStopsBeingDrawnBeforeTheReadAfterTheAsk,
  expectTheRefusalBackWhereTheAreaStopsBeingDrawnDuringTheReadAfterAcmeWent,
  expectTheRefusalBackWhereTheAreaStopsBeingDrawnDuringTheReadAgain,
  expectTheRefusalBackWhereTheReadAnswersTheWorkspace,
  expectTheRefusalBackWhereTheReadFails,
  expectTheRefusalBackWithNothingReadWhereTheAreaIsntDrawn,
  expectTheRefusalInAnotherWorkspaceThanTheOpenOneToReadNothingAndComeBack,
} from '../../tests/window/workspace_answers';
import { answerWith } from '../shell';
import { holdKeptWorkspace } from './kept';
import { readWorkspaceAgain } from './open';

/** The request ended as answered, as the code that sent it gets it. */
const ANSWERED = answeredOf(GONE);

beforeEach(() => {
  holdKeptWorkspace(null);
  answerWith({ notFound: readWorkspaceAgain });
});

test('workspaces_018_where_the_read_of_a_refusal_of_not_found_in_the_open_workspace_is_refused_so_the_request_ends_as_answered_once_what_opened_shows', async () => {
  await expectAnAnswerOnceWhatOpenedShowsWhereTheReadFindsThatAcmeWent(GONE);
});

test('workspaces_020_where_the_read_answers_the_workspace_the_refusal_comes_back', async () => {
  await expectTheRefusalBackWhereTheReadAnswersTheWorkspace(GONE);
});

test('workspaces_020_where_the_read_fails_in_another_way_the_refusal_comes_back', async () => {
  await expectTheRefusalBackWhereTheReadFails(GONE);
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

test('workspaces_020_an_ask_while_the_first_read_of_the_persons_workspaces_is_under_way_comes_back_at_once_and_reads_nothing', async () => {
  await expectTheRefusalBackAtOnceWhileTheFirstReadIsUnderWay(GONE);
});

test('workspaces_020_an_ask_while_a_read_is_under_way_waits_for_the_read_that_begins_after_it', async () => {
  const shell = await acmeReadAgainUnderWay(GONE);
  shell.replies(LIST, workspacesRead(SIDE_PROJECT));

  const { end, ending } = askAbout(shell, GONE);
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));
  await act(async () => shell.answerWaiting(BY_ID, workspaceRead(ACME)));

  await act(() => ending);
  expect(end.ended).toEqual(ANSWERED);
  expect(shell.requestsOf(BY_ID)).toHaveLength(2);
});

test('workspaces_018_an_ask_of_not_found_about_the_workspace_that_went_while_the_persons_workspaces_are_read_waits_for_that_read', async () => {
  await expectAnAskAboutTheWorkspaceThatWentToWaitForTheRead(GONE);
});

test('workspaces_018_an_ask_of_not_found_about_the_workspace_that_went_waits_for_that_read_also_once_the_switcher_opened_another', async () => {
  await expectAnAskAboutTheWorkspaceThatWentToWaitForTheReadThatOpensNothing(GONE);
});

test('workspaces_018_the_workspace_that_went_is_the_one_that_an_ask_of_not_found_names_whatever_the_case_of_the_ids_letters', async () => {
  await expectAnAskAboutTheWorkspaceThatWentToWaitForTheRead(GONE, ACME.id.toUpperCase());
});

test('workspaces_018_an_ask_of_not_found_about_another_workspace_while_the_persons_workspaces_are_read_after_one_went_comes_back_at_once_and_has_it_read_once_the_switcher_opened_it', async () => {
  await expectAnAskAboutAnotherWorkspaceToWaitForNoReadOfThePersonsWorkspaces(GONE);
});

test('workspaces_020_an_ask_about_the_workspace_that_went_once_the_read_of_the_persons_workspaces_after_it_failed_comes_back_at_once', async () => {
  await expectAnAskAboutTheWorkspaceThatWentOnceTheReadAfterItFailedToComeBackAtOnce(GONE);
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
  await expectAnAnswerWithNothingReadWhereAcmesReadEndsOnceAnotherOpened(GONE);
});

test('workspaces_023_where_the_area_stops_being_drawn_while_the_read_again_that_an_answer_to_not_found_waits_for_is_under_way_the_refusal_comes_back_once_it_ends', async () => {
  await expectTheRefusalBackWhereTheAreaStopsBeingDrawnDuringTheReadAgain(GONE);
});

test('workspaces_023_where_the_area_stops_being_drawn_while_the_persons_workspaces_are_read_after_the_workspace_that_an_answer_to_not_found_asks_of_went_the_refusal_comes_back_once_that_read_ends', async () => {
  await expectTheRefusalBackWhereTheAreaStopsBeingDrawnDuringTheReadAfterAcmeWent(GONE);
});
