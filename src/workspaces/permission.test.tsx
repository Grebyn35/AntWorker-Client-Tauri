import { screen, waitFor } from '@testing-library/dom';
import { act } from 'react';
import { beforeEach, expect, test } from 'vitest';
import { answeredOf, DENIED, GONE, refusedOf } from '../../tests/window/answers';
import { settled } from '../../tests/window/draw';
import { ACME, SIDE_PROJECT, workspaceRead } from '../../tests/window/window_frame_reads';
import {
  acmeOpen,
  acmeReadAgain,
  acmeReadAgainUnderWay,
  BY_ID,
  LIST,
  MEMBERS,
  members,
  readOf,
  WITHOUT,
} from '../../tests/window/workspace_again';
import {
  askAbout,
  askedAsAnotherOpensBeforeTheReadAfterTheAsk,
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
import { readPermissionsAgain } from './open';

/** The refusal of a permission, as the code that sent the request gets it back. */
const REFUSED = refusedOf(DENIED);

/** The request ended as answered, as the code that sent it gets it. */
const ANSWERED = answeredOf(DENIED);

beforeEach(() => {
  holdKeptWorkspace(null);
  answerWith({ permissionDenied: readPermissionsAgain });
});

test('workspaces_014_a_refusal_of_a_permission_in_the_open_workspace_reads_it_again_and_where_the_permission_went_the_request_ends_as_answered', async () => {
  const shell = await acmeOpen(WITHOUT);
  shell.replies(MEMBERS, DENIED);

  const ended = await act(() => members());

  expect(ended).toEqual(ANSWERED);
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]);
  expect(screen.getByText('role: member; may: workspace.read')).toBeDefined();
});

test('workspaces_014_the_window_shows_the_permissions_read_again_when_the_code_that_sent_the_request_learns_that_it_ended', async () => {
  const shell = await acmeOpen(WITHOUT);

  const { end, ending } = askAbout(shell, DENIED, 'role: member; may: workspace.read');
  await act(() => ending);

  expect(end.shownAsItEnded).toBe(true);
});

test('workspaces_014_where_the_read_answers_permissions_that_hold_the_permission_the_refusal_comes_back', async () => {
  await expectTheRefusalBackWhereTheReadAnswersTheWorkspace(DENIED);
});

test('workspaces_014_where_the_read_fails_the_refusal_comes_back', async () => {
  await expectTheRefusalBackWhereTheReadFails(DENIED);
});

test('workspaces_014_the_open_workspace_is_the_one_that_the_request_names_whatever_the_case_of_the_ids_letters', async () => {
  await expectTheOpenWorkspaceToBeTheOneThatTheRequestNamesWhateverTheCaseOfTheIdsLetters(DENIED);
});

test('workspaces_014_a_refusal_in_another_workspace_than_the_open_one_reads_nothing_and_comes_back', async () => {
  await expectTheRefusalInAnotherWorkspaceThanTheOpenOneToReadNothingAndComeBack(DENIED);
});

test('workspaces_014_where_the_area_isnt_drawn_the_refusal_comes_back_and_nothing_is_read', async () => {
  await expectTheRefusalBackWithNothingReadWhereTheAreaIsntDrawn(DENIED);
});

test('workspaces_014_an_ask_while_the_first_read_of_the_persons_workspaces_is_under_way_comes_back_at_once_and_reads_nothing', async () => {
  await expectTheRefusalBackAtOnceWhileTheFirstReadIsUnderWay(DENIED);
});

test('workspaces_014_an_ask_while_a_read_is_under_way_waits_for_the_read_that_begins_after_it', async () => {
  const shell = await acmeReadAgainUnderWay(workspaceRead(ACME));

  const { end, ending } = askAbout(shell, DENIED);
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));
  await act(async () => shell.answerWaiting(BY_ID, WITHOUT));

  await act(() => ending);
  expect(end.ended).toEqual(REFUSED);
  expect(shell.requestsOf(BY_ID)).toHaveLength(2);
});

test('workspaces_014_where_the_read_after_the_ask_is_of_a_workspace_that_another_replaced_the_permission_didnt_go', async () => {
  const shell = await acmeReadAgainUnderWay(workspaceRead(SIDE_PROJECT, { permissions: ['workspace.read'] }));
  const { end, ending } = await askedAsAnotherOpensBeforeTheReadAfterTheAsk(shell, DENIED);
  await act(() => ending);

  expect(end.ended).toEqual(REFUSED);
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id), readOf(SIDE_PROJECT.id)]);
});

test('workspaces_014_where_the_switcher_opens_another_while_the_read_after_the_ask_is_under_way_the_permissions_of_that_reads_answer_say_whether_the_permission_went', async () => {
  await expectAnAnswerWithNothingReadWhereAcmesReadEndsOnceAnotherOpened(DENIED, WITHOUT);
});

test('workspaces_014_a_refusal_of_a_permission_of_the_areas_own_read_is_its_failure_and_reads_nothing_more', async () => {
  const shell = await acmeReadAgain(DENIED);
  shell.replies(MEMBERS, DENIED);

  const ended = await act(() => members());

  expect(ended).toEqual(REFUSED);
  await settled();
  expect(shell.requestsOf(BY_ID)).toHaveLength(2);
  expect(shell.requestsOf(MEMBERS)).toHaveLength(1);
  expect(screen.getByText('role: owner; may: workspace.read members.read')).toBeDefined();
});

test('workspaces_014_where_the_area_stops_being_drawn_before_a_read_begins_after_the_ask_the_refusal_comes_back', async () => {
  await expectTheRefusalBackWhereTheAreaStopsBeingDrawnBeforeTheReadAfterTheAsk(DENIED);
});

test('workspaces_018_where_the_read_of_a_refused_permission_is_refused_with_not_found_the_request_ends_as_answered_once_what_opened_shows', async () => {
  await expectAnAnswerOnceWhatOpenedShowsWhereTheReadFindsThatAcmeWent(DENIED);
});

test('workspaces_018_where_the_read_of_the_persons_workspaces_after_it_fails_the_request_ends_as_answered_once_the_failure_shows', async () => {
  const shell = await acmeOpen(GONE);
  shell.replies(LIST, { kind: 'no_answer' });

  const { end, ending } = askAbout(shell, DENIED, 'failed');
  await act(() => ending);

  expect(end.ended).toEqual(ANSWERED);
  expect(end.shownAsItEnded).toBe(true);
});

test('workspaces_018_an_ask_about_the_workspace_that_went_while_the_persons_workspaces_are_read_waits_for_that_read', async () => {
  await expectAnAskAboutTheWorkspaceThatWentToWaitForTheRead(DENIED);
});

test('workspaces_018_an_ask_about_the_workspace_that_went_waits_for_that_read_also_once_the_switcher_opened_another', async () => {
  await expectAnAskAboutTheWorkspaceThatWentToWaitForTheReadThatOpensNothing(DENIED);
});

test('workspaces_018_the_workspace_that_went_is_the_one_that_an_ask_names_whatever_the_case_of_the_ids_letters', async () => {
  await expectAnAskAboutTheWorkspaceThatWentToWaitForTheRead(DENIED, ACME.id.toUpperCase());
});

test('workspaces_018_an_ask_about_another_workspace_while_the_persons_workspaces_are_read_after_one_went_comes_back_at_once_and_has_it_read_once_the_switcher_opened_it', async () => {
  await expectAnAskAboutAnotherWorkspaceToWaitForNoReadOfThePersonsWorkspaces(DENIED);
});

test('workspaces_014_an_ask_about_the_workspace_that_went_once_the_read_of_the_persons_workspaces_after_it_failed_comes_back_at_once', async () => {
  await expectAnAskAboutTheWorkspaceThatWentOnceTheReadAfterItFailedToComeBackAtOnce(DENIED);
});

test('workspaces_014_where_the_switcher_opened_another_before_a_read_begins_after_the_ask_the_refusal_comes_back_whatever_that_ones_read_finds', async () => {
  await expectTheRefusalBackWhereAnotherOpenedBeforeTheReadAfterTheAsk(DENIED);
});

test('workspaces_014_where_the_area_stops_being_drawn_while_the_persons_workspaces_are_read_after_the_open_one_went_an_ask_about_it_comes_back_at_once', async () => {
  await expectTheRefusalBackAtOnceOnceTheAreaStoppedBeingDrawnAfterAcmeWent(DENIED);
});

test('workspaces_018_where_the_read_under_way_as_the_bridge_asks_is_refused_with_not_found_the_request_ends_as_answered_once_what_opened_shows', async () => {
  await expectAnAnswerWhereTheReadUnderWayAsItAsksFindsThatAcmeWent(DENIED);
});

test('workspaces_018_where_the_read_that_the_answer_waits_for_is_refused_with_not_found_once_another_workspace_opened_the_request_ends_as_answered_with_nothing_read', async () => {
  await expectAnAnswerWithNothingReadWhereAcmesReadEndsOnceAnotherOpened(DENIED);
});

test('workspaces_023_where_the_area_stops_being_drawn_while_the_read_again_that_an_answer_to_a_refused_permission_waits_for_is_under_way_the_refusal_comes_back_once_it_ends', async () => {
  await expectTheRefusalBackWhereTheAreaStopsBeingDrawnDuringTheReadAgain(DENIED);
});

test('workspaces_023_where_the_area_stops_being_drawn_while_the_persons_workspaces_are_read_after_the_workspace_that_an_answer_to_a_refused_permission_asks_of_went_the_refusal_comes_back_once_that_read_ends', async () => {
  await expectTheRefusalBackWhereTheAreaStopsBeingDrawnDuringTheReadAfterAcmeWent(DENIED);
});
