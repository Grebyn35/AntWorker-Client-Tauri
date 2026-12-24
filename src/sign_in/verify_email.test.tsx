import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  codeBoxesNamed,
  expectAccessible,
  expectDisabled,
  expectNoPressTaken,
  expectRightUnder,
  expectWaiting,
  expectWorking,
  moveClock,
  personWithClock,
  toastOf,
} from '../../tests/window/page';
import type { Reply, SessionReply } from '../../tests/window/shell';
import {
  CODE,
  expectSixBoxes,
  expectWrongCode,
  fieldErrors,
  fieldErrorsOfAnotherCode,
  NOTHING_CHANGED,
  refusal,
  SIGN_OUT,
  signOutLink,
  UNAVAILABLE,
  verifyButton,
  verifyShown,
} from '../../tests/window/sign_in';
import {
  expectSignInWithNoLine,
  expectSignOutFails,
  expectSignOutShowsSignInWithNoLine,
  signOutEndedOnItsWay,
} from '../../tests/window/sign_out';
import { aSession, OWES_THE_PROOF, owingTheProof, signedIn, USER } from '../../tests/window/start';

afterEach(undrawAndRemoveStandInShell);

const CONFIRM = 'POST /v1/users/me/email/verification/confirm';
const SEND = 'POST /v1/users/me/email/verification';
/** The line under the heading until the screen has sent a code, of the session's `email_to_verify`. */
const SEND_LINE = 'Send a 6-digit code to owner@example.com, then enter it here. A code lasts 10 minutes.';

/** The address of the answer of 202 that {@link sent} gives, which is not the session's. */
const SENT_TO = 'ada@example.com';

/** The line under the heading once the screen has sent a code to {@link SENT_TO}. */
const SENT_LINE = `A 6-digit code was sent to ${SENT_TO}. It lasts 10 minutes.`;

/** The answer of 202 to `POST /v1/users/me/email/verification`, whose code went to {@link SENT_TO}. */
const sent = { kind: 'success' as const, status: 202, body: { email: SENT_TO } };

/** The user of the session that {@link confirmed} gives, who is not the one that a read of the session gives. */
const CONFIRMED_USER = '7d8e9f0a-1b2c-4d3e-8f4a-5b6c7d8e9f0a';

/** The answer of 200 to the confirmation, the session of {@link CONFIRMED_USER} whose account owes no proof. */
const confirmed = { kind: 'success' as const, status: 200, body: { ...aSession, user_id: CONFIRMED_USER } };

/** The line of a wrong code, and of one that ran out. */
const WRONG = 'That code is not right. Check the email and try again.';
const EXPIRED = 'This code has expired. Send a new one.';

/** The code boxes, which `line`, the line under the heading, names. */
const codeBoxes = (line = SEND_LINE) => codeBoxesNamed(line);

const sendButton = () => screen.getByRole('button', { name: 'Send a new code' });

/**
 * Shows the screen, whose asks for the session answer `sessions`, as {@link verifyShown} does, types
 * {@link CODE} into its code boxes, and presses Enter, which sends `Verify`, whose requests answer
 * `replies`, in turn.
 */
async function verifySent(replies: Reply[], sessions?: SessionReply[]) {
  const drawn = await verifyShown(sessions);
  drawn.shell.replies(CONFIRM, ...replies);
  await userEvent.keyboard(`${CODE}{Enter}`);
  return drawn;
}

/**
 * Shows the screen to a person whose clock the test moves, whose `Send a new code` waits for the
 * answer that the test gives it.
 */
async function sendWaiting() {
  const person = personWithClock();
  const drawn = await verifyShown();
  drawn.shell.replies(SEND, { kind: 'waits' });
  return { ...drawn, person };
}

test('sign_in_015_verify_your_email_shows_its_line_its_boxes_its_buttons_and_sign_out_and_focus_starts_on_the_boxes', async () => {
  const { root, shell } = await verifyShown();

  expect(screen.getByText(SEND_LINE)).toBeDefined();
  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
  expect(verifyButton()).toBeDefined();
  expect(sendButton()).toBeDefined();
  expect(signOutLink()).toBeDefined();
  expect(shell.requestsOf(SEND)).toEqual([]);
  expect(shell.requestsOf(CONFIRM)).toEqual([]);
  await expectAccessible(root);
});

test('sign_in_015_the_six_boxes_take_six_characters_and_no_seventh', async () => {
  await verifyShown();

  await expectSixBoxes(() => codeBoxes());
});

test('sign_in_016_verify_and_enter_send_the_code_as_it_was_typed', async () => {
  const { shell } = await verifyShown();
  shell.replies(CONFIRM, { kind: 'waits' });

  await userEvent.keyboard(CODE);
  await userEvent.click(verifyButton());
  expect(shell.requestsOf(CONFIRM)).toEqual([{ operation: CONFIRM, body: { code: CODE } }]);

  const second = await verifyShown();
  second.shell.replies(CONFIRM, { kind: 'waits' });
  await userEvent.keyboard('42{Enter}');
  expect(second.shell.requestsOf(CONFIRM)).toEqual([{ operation: CONFIRM, body: { code: '42' } }]);
});

test('sign_in_016_while_verify_is_under_way_it_works_the_boxes_wait_and_the_other_button_and_sign_out_are_disabled', async () => {
  const { shell, root } = await verifySent([{ kind: 'waits' }]);

  await expectNoPressTaken(userEvent.setup(), verifyButton(), () => shell.requestsOf(CONFIRM).length, 1);
  await userEvent.click(sendButton());
  await userEvent.click(signOutLink());

  expectWorking(verifyButton(), true);
  expectWaiting(codeBoxes(), true);
  expectDisabled(sendButton(), true);
  expectDisabled(signOutLink(), true);
  expect(shell.requestsOf(CONFIRM)).toHaveLength(1);
  expect(shell.requestsOf(SEND)).toEqual([]);
  expect(shell.requestsOf(SIGN_OUT)).toEqual([]);
  await expectAccessible(root);
});

test('sign_in_016_where_the_session_that_the_confirmation_answered_still_owes_the_proof_verify_takes_a_press_again', async () => {
  // TEST-04's exception: the copy says that the session of this answer owes no proof.
  await verifySent([{ kind: 'success', status: 200, body: owingTheProof.session }]);

  await waitFor(() => expectWorking(verifyButton(), false));
  expect(screen.getByRole('heading', { name: 'Verify your email' })).toBeDefined();
});

test('sign_in_016_the_session_that_the_confirmation_answered_is_the_one_that_the_window_holds', async () => {
  await verifySent([confirmed], [owingTheProof, { kind: 'waits' }]);

  expect(await screen.findByText(`Signed in as ${CONFIRMED_USER}`)).toBeDefined();
  expect(screen.queryByText(OWES_THE_PROOF)).toBeNull();
  expect(screen.queryByRole('heading', { name: 'Verify your email' })).toBeNull();
});

test('sign_in_017_the_code_boxes_show_unmarked_with_no_line_until_the_api_refuses_a_code', async () => {
  await verifyShown();

  expect(codeBoxes().getAttribute('aria-invalid')).not.toBe('true');
  expect(screen.queryByRole('alert')).toBeNull();
});

test('sign_in_017_a_wrong_code_empties_the_boxes_marks_them_and_says_so_and_focus_goes_to_them', async () => {
  const { shell, root } = await verifyShown();
  shell.replies(
    CONFIRM,
    refusal(422, 'auth.wrong_code'),
    fieldErrors('/code'),
    fieldErrors('/other', '/code'),
  );

  for (const _ of [1, 2, 3]) {
    await expectWrongCode(codeBoxes, WRONG);
  }
  await expectAccessible(root);
});

test('sign_in_017_a_code_that_ran_out_empties_the_boxes_and_says_to_send_a_new_one', async () => {
  const { shell, root } = await verifyShown();
  shell.replies(CONFIRM, refusal(422, 'auth.code_expired'));

  await expectWrongCode(codeBoxes, EXPIRED);
  await expectAccessible(root);
});

test('sign_in_017_the_next_verify_and_a_code_sent_take_the_mark_and_the_line_away', async () => {
  await verifySent([refusal(422, 'auth.wrong_code'), { kind: 'waits' }]);
  await screen.findByRole('alert');
  await userEvent.keyboard(`${CODE}{Enter}`);
  expect(screen.queryByText(WRONG)).toBeNull();
  expect(codeBoxes().getAttribute('aria-invalid')).toBe('false');

  const { shell } = await verifySent([refusal(422, 'auth.code_expired')]);
  await screen.findByRole('alert');
  shell.replies(SEND, sent);
  await userEvent.click(sendButton());
  await screen.findByText(SENT_LINE);
  expect(screen.queryByText(EXPIRED)).toBeNull();
  expect(codeBoxes(SENT_LINE).getAttribute('aria-invalid')).toBe('false');
});

test('sign_in_017_the_mark_and_the_line_stay_while_send_a_new_code_is_under_way_and_where_it_fails', async () => {
  const { shell } = await verifyShown();
  shell.replies(CONFIRM, refusal(422, 'auth.wrong_code'));
  shell.replies(SEND, { kind: 'waits' });
  await expectWrongCode(codeBoxes, WRONG);

  await userEvent.click(sendButton());
  expect(shell.requestsOf(SEND)).toHaveLength(1);
  expect(screen.getByText(WRONG)).toBeDefined();
  expect(codeBoxes().getAttribute('aria-invalid')).toBe('true');
  await act(async () => shell.answerWaiting(SEND, INTERNAL_ERROR));

  expect(toastOf("Couldn't send the code")).toBeDefined();
  expect(screen.getByText(WRONG)).toBeDefined();
  expect(codeBoxes().getAttribute('aria-invalid')).toBe('true');
});

test('sign_in_018_send_a_new_code_asks_for_one_and_says_where_it_went_with_a_toast_that_leaves_by_itself', async () => {
  const { shell, root, person } = await sendWaiting();

  await person.keyboard('42');
  await person.click(sendButton());
  expectWorking(sendButton(), true);
  await expectNoPressTaken(person, sendButton(), () => shell.requestsOf(SEND), [{ operation: SEND }]);
  expectDisabled(verifyButton(), true);
  expectDisabled(signOutLink(), true);
  expectWaiting(codeBoxes(), true);
  await expectAccessible(root);
  await act(async () => shell.answerWaiting(SEND, sent));

  expectRightUnder(screen.getByText(SENT_LINE), screen.getByRole('heading', { name: 'Verify your email' }));
  expect(screen.queryByText(SEND_LINE)).toBeNull();
  expect(codeBoxes(SENT_LINE).value).toBe('');
  expect(
    within(toastOf('A new code is on its way')).getByText(
      'Use the newest email. Earlier codes no longer work.',
    ),
  ).toBeDefined();
  expectWorking(sendButton(), false);
  expectDisabled(verifyButton(), false);
  await expectAccessible(root);
  moveClock(5_000);
  expect(screen.queryByText('A new code is on its way')).toBeNull();
});

test('sign_in_019_too_many_tries_of_verify_says_when_under_it_and_verify_alone_waits_until_then', async () => {
  const { shell, root, person } = await sendWaiting();
  shell.replies(CONFIRM, { kind: 'waits' });

  await person.type(codeBoxes(), `${CODE}{Enter}`);
  await act(async () => shell.answerWaiting(CONFIRM, TOO_MANY));
  expect(screen.getByRole('status').textContent).toBe('Too many tries. Try again in 12 minutes.');
  expectWaiting(verifyButton(), true);
  expectRightUnder(screen.getByRole('status'), verifyButton());
  expectWaiting(sendButton(), false);
  await expectAccessible(root);
  await person.type(codeBoxes(), `${CODE}{Enter}`);
  expect(shell.requestsOf(CONFIRM)).toHaveLength(1);
  const confirms = () => shell.requestsOf(CONFIRM).length;
  await expectNoPressTaken(person, verifyButton(), confirms, 1);
  await person.click(sendButton());
  expect(shell.requestsOf(SEND)).toHaveLength(1);

  await act(async () => shell.answerWaiting(SEND, sent));
  moveClock(719_999);
  expect(screen.getByRole('status').textContent).toBe('Too many tries. Try again in 1 minute.');
  expectWaiting(verifyButton(), true);
  await expectNoPressTaken(person, verifyButton(), confirms, 1);
  moveClock(1);
  expect(screen.queryByRole('status')).toBeNull();
  await person.click(verifyButton());
  expect(shell.requestsOf(CONFIRM)).toHaveLength(2);

  await act(async () => shell.answerWaiting(CONFIRM, UNAVAILABLE));
  expect(within(root).queryByRole('status')).toBeNull();
  expectWaiting(verifyButton(), false);
});

test('sign_in_019_too_many_codes_sent_says_when_under_send_a_new_code_which_alone_waits_until_then', async () => {
  const { shell, root, person } = await sendWaiting();
  shell.replies(CONFIRM, { kind: 'waits' });

  await person.click(sendButton());
  await act(async () =>
    shell.answerWaiting(SEND, refusal(429, 'request.rate_limited', { retry_after: 540 })),
  );
  expect(screen.getByRole('status').textContent).toBe('Too many codes sent. Try again in 9 minutes.');
  expectRightUnder(screen.getByRole('status'), sendButton());
  expectWaiting(sendButton(), true);
  expectWaiting(verifyButton(), false);
  await expectAccessible(root);
  const sends = () => shell.requestsOf(SEND).length;
  await expectNoPressTaken(person, sendButton(), sends, 1);
  await person.type(codeBoxes(), `${CODE}{Enter}`);
  expect(shell.requestsOf(CONFIRM)).toHaveLength(1);

  await act(async () => shell.answerWaiting(CONFIRM, refusal(422, 'auth.wrong_code')));
  moveClock(539_999);
  expect(screen.getByRole('status').textContent).toBe('Too many codes sent. Try again in 1 minute.');
  expectWaiting(sendButton(), true);
  await expectNoPressTaken(person, sendButton(), sends, 1);
  moveClock(1);
  expect(screen.queryByRole('status')).toBeNull();
  vi.useRealTimers();
  await userEvent.click(sendButton());
  expect(shell.requestsOf(SEND)).toHaveLength(2);

  await act(async () => shell.answerWaiting(SEND, UNAVAILABLE));
  expect(within(root).queryByRole('status')).toBeNull();
  expectWaiting(sendButton(), false);
});

/** The two requests of the screen: the operation of each, its button, and the press that sends it. */
const REQUESTS = [
  { operation: CONFIRM, button: verifyButton, press: () => userEvent.keyboard(`${CODE}{Enter}`) },
  { operation: SEND, button: sendButton, press: () => userEvent.click(sendButton()) },
] as const;

/**
 * Shows the screen, sends `request`, which the API refuses as the address is proven already, and
 * waits until the window has asked for the session a second time, which answers `again`.
 */
async function refusedAsProven({ operation, press }: (typeof REQUESTS)[number], again: SessionReply) {
  const { shell } = await verifyShown([owingTheProof, again]);
  shell.replies(operation, refusal(409, 'auth.email_already_verified'));
  await press();
  await shell.sentTimes('session', 2);
}

test('sign_in_020_an_address_proven_already_has_the_window_read_the_session_again_and_says_nothing', async () => {
  for (const request of REQUESTS) {
    await refusedAsProven(request, signedIn);

    expect(await screen.findByText(`Signed in as ${USER}`)).toBeDefined();
    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_020_while_the_read_again_is_under_way_the_screen_says_nothing_of_the_refusal_and_the_button_takes_a_press_again', async () => {
  for (const request of REQUESTS) {
    await refusedAsProven(request, { kind: 'waits' });

    expectWorking(request.button(), false);
    expectDisabled(request.button(), false);
    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(codeBoxes().getAttribute('aria-invalid')).toBe('false');
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_021_another_failure_of_verify_shows_the_toast_that_names_the_code_s_check_and_keeps_the_code', async () => {
  await verifySent([
    INTERNAL_ERROR,
    fieldErrors('/other'),
    refusal(429, 'request.rate_limited'),
    // TEST-04's exception: field errors of a refusal of another code than `request.invalid_fields`.
    fieldErrorsOfAnotherCode('/code'),
    { kind: 'answered', code: 'request.feature_disabled' },
    { kind: 'no_answer' },
  ]);

  const region = await screen.findByRole('region');
  expect(within(region).getByText(NOTHING_CHANGED)).toBeDefined();
  for (const count of [2, 3, 4, 5]) {
    await userEvent.click(verifyButton());
    expect(within(region).getAllByText("Couldn't verify the code")).toHaveLength(count);
  }
  expect(within(region).getByText('Nothing was changed. This is no longer available.')).toBeDefined();
  expect(screen.queryByText(WRONG)).toBeNull();
  expect(codeBoxes().getAttribute('aria-invalid')).toBe('false');
  await userEvent.click(verifyButton());
  expect(within(region).getByText('No connection')).toBeDefined();
  expect(codeBoxes().value).toBe(CODE);
});

test('sign_in_021_another_failure_of_send_a_new_code_shows_the_toast_that_names_the_sending_of_the_code', async () => {
  const { shell } = await verifyShown();
  shell.replies(
    SEND,
    INTERNAL_ERROR,
    { kind: 'answered', code: 'request.feature_disabled' },
    refusal(429, 'request.rate_limited'),
    { kind: 'no_answer' },
  );

  await userEvent.keyboard('42');
  await userEvent.click(sendButton());
  const region = await screen.findByRole('region');
  expect(within(region).getByText(NOTHING_CHANGED)).toBeDefined();
  await userEvent.click(sendButton());
  expect(within(region).getByText('Nothing was changed. This is no longer available.')).toBeDefined();
  await userEvent.click(sendButton());
  expect(within(region).getAllByText("Couldn't send the code")).toHaveLength(3);
  await userEvent.click(sendButton());
  expect(within(region).getByText('No connection')).toBeDefined();
  expect(screen.getByText(SEND_LINE)).toBeDefined();
  expect(codeBoxes().value).toBe('42');
  expect(codeBoxes().getAttribute('aria-invalid')).toBe('false');
});

test('sign_in_022_sign_out_ends_the_session_and_sign_in_shows_with_no_line', async () => {
  await expectSignOutShowsSignInWithNoLine(verifyShown);
});

test('sign_in_022_a_sign_out_that_ended_the_session_on_its_way_shows_sign_in_with_no_line_whichever_comes_first_of_the_message_and_the_answer', async () => {
  for (const messageFirst of [true, false]) {
    const { shell } = await verifyShown();
    shell.replies(SIGN_OUT, { kind: 'waits' });
    await userEvent.click(signOutLink());
    const message = async () => {
      await act(async () => shell.send('session_ended', null));
    };
    const answer = async () => {
      await act(async () => shell.answerWaiting(SIGN_OUT, signOutEndedOnItsWay));
    };

    for (const step of messageFirst ? [message, answer] : [answer, message]) {
      await step();
    }

    await expectSignInWithNoLine();
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_022_while_sign_out_is_under_way_nothing_else_is_sent', async () => {
  const { shell, root } = await verifyShown();
  shell.replies(SIGN_OUT, { kind: 'waits' });

  await userEvent.keyboard(CODE);
  await userEvent.click(signOutLink());
  await userEvent.click(verifyButton());
  await userEvent.click(sendButton());

  expectWaiting(signOutLink(), true);
  await expectNoPressTaken(userEvent.setup(), signOutLink(), () => shell.requestsOf(SIGN_OUT).length, 1);
  expectDisabled(verifyButton(), true);
  expectDisabled(sendButton(), true);
  expectWaiting(codeBoxes(), true);
  expect(shell.requestsOf(CONFIRM)).toEqual([]);
  expect(shell.requestsOf(SEND)).toEqual([]);
  await expectAccessible(root);
});

test('sign_in_022_a_sign_out_that_fails_shows_the_toast_that_names_it_and_the_screen_takes_a_press_again', async () => {
  const { shell } = await verifyShown();

  await expectSignOutFails(shell, 'Verify your email');
});
