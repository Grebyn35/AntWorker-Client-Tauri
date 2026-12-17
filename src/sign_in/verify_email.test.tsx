import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { undraw } from '../../tests/window/draw';
import { expectAccessible, moveClock, personWithClock, toastOf } from '../../tests/window/page';
import { removeStandInShell } from '../../tests/window/shell';
import {
  expectSixBoxes,
  REFERENCE,
  refusal,
  SIGN_OUT,
  SIGNED_OUT,
  signOutLink,
  typeAndPress,
  UNAVAILABLE,
  verifyShown,
} from '../../tests/window/sign_in';
import { aSession, OWES_THE_PROOF, owingTheProof, signedIn, USER } from '../../tests/window/start';

afterEach(() => {
  undraw();
  removeStandInShell();
});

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

/** A code of the form that the copy of the contract gives one. */
const CODE = '421337';

/** The line of a wrong code, and of one that ran out. */
const WRONG = 'That code is not right. Check the email and try again.';
const EXPIRED = 'This code has expired. Send a new one.';

/** The code boxes, which the line under the heading names, and which take the code in one input. */
function codeBoxes(line = SEND_LINE): HTMLInputElement {
  const input = screen.getByRole('textbox', { name: line });
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('the code boxes take their characters in an input');
  }
  return input;
}

const verifyButton = () => screen.getByRole('button', { name: 'Verify' });
const sendButton = () => screen.getByRole('button', { name: 'Send a new code' });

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

test('sign_in_016_while_verify_is_under_way_it_works_and_the_boxes_the_other_button_and_sign_out_wait', async () => {
  const { shell, root } = await verifyShown();
  shell.replies(CONFIRM, { kind: 'waits' });

  await userEvent.keyboard(CODE);
  await userEvent.click(verifyButton());
  await userEvent.click(verifyButton());
  await userEvent.click(sendButton());
  await userEvent.click(signOutLink());
  await userEvent.keyboard('{Enter}');

  expect(verifyButton().getAttribute('aria-disabled')).toBe('true');
  expect(codeBoxes().disabled).toBe(true);
  expect(sendButton().hasAttribute('disabled')).toBe(true);
  expect(signOutLink().getAttribute('aria-disabled')).toBe('true');
  expect(shell.requestsOf(CONFIRM)).toHaveLength(1);
  expect(shell.requestsOf(SEND)).toEqual([]);
  expect(shell.requestsOf(SIGN_OUT)).toEqual([]);
  await expectAccessible(root);
});

test('sign_in_016_the_session_that_the_confirmation_answered_is_the_one_that_the_window_holds', async () => {
  const { shell } = await verifyShown([owingTheProof, { kind: 'waits' }]);
  shell.replies(CONFIRM, confirmed);

  await userEvent.keyboard(`${CODE}{Enter}`);

  expect(await screen.findByText(`Signed in as ${CONFIRMED_USER}`)).toBeDefined();
  expect(screen.queryByText(OWES_THE_PROOF)).toBeNull();
  expect(screen.queryByRole('heading', { name: 'Verify your email' })).toBeNull();
});

test('sign_in_017_a_wrong_code_empties_the_boxes_marks_them_and_says_so_and_focus_goes_to_them', async () => {
  const { shell, root } = await verifyShown();
  shell.replies(
    CONFIRM,
    refusal(422, 'auth.wrong_code'),
    refusal(400, 'request.invalid_fields', { errors: [{ field: '/code', code: 'invalid_format' }] }),
  );

  for (const _ of [1, 2]) {
    await typeAndPress(codeBoxes(), CODE, verifyButton);
    expect((await screen.findByRole('alert')).textContent).toBe(WRONG);
    expect(codeBoxes().value).toBe('');
    expect(codeBoxes().getAttribute('aria-invalid')).toBe('true');
    expect(codeBoxes().getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id);
    await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
  }
  await expectAccessible(root);
});

test('sign_in_017_a_code_that_ran_out_empties_the_boxes_and_says_to_send_a_new_one', async () => {
  const { shell, root } = await verifyShown();
  shell.replies(CONFIRM, refusal(422, 'auth.code_expired'));

  await typeAndPress(codeBoxes(), CODE, verifyButton);

  expect((await screen.findByRole('alert')).textContent).toBe(EXPIRED);
  expect(codeBoxes().value).toBe('');
  expect(codeBoxes().getAttribute('aria-invalid')).toBe('true');
  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
  await expectAccessible(root);
});

test('sign_in_017_the_next_verify_and_a_code_sent_take_the_mark_and_the_line_away', async () => {
  const { shell } = await verifyShown();
  shell.replies(CONFIRM, refusal(422, 'auth.wrong_code'), { kind: 'waits' });
  shell.replies(SEND, sent);

  await userEvent.keyboard(`${CODE}{Enter}`);
  await screen.findByRole('alert');
  await userEvent.keyboard(`${CODE}{Enter}`);
  expect(screen.queryByText(WRONG)).toBeNull();
  expect(codeBoxes().getAttribute('aria-invalid')).toBe('false');

  const second = await verifyShown();
  second.shell.replies(CONFIRM, refusal(422, 'auth.code_expired'));
  second.shell.replies(SEND, sent);
  await userEvent.keyboard(`${CODE}{Enter}`);
  await screen.findByRole('alert');
  await userEvent.click(sendButton());
  await screen.findByText(SENT_LINE);
  expect(screen.queryByText(EXPIRED)).toBeNull();
  expect(codeBoxes(SENT_LINE).getAttribute('aria-invalid')).toBe('false');
});

test('sign_in_018_send_a_new_code_asks_for_one_and_says_where_it_went_with_a_toast_that_leaves_by_itself', async () => {
  const person = personWithClock();
  const { shell, root } = await verifyShown();
  shell.replies(SEND, { kind: 'waits' });

  await person.keyboard('42');
  await person.click(sendButton());
  await person.click(sendButton());
  expect(sendButton().getAttribute('aria-disabled')).toBe('true');
  expect(verifyButton().hasAttribute('disabled')).toBe(true);
  expect(signOutLink().getAttribute('aria-disabled')).toBe('true');
  expect(codeBoxes().disabled).toBe(true);
  expect(shell.requestsOf(SEND)).toEqual([{ operation: SEND }]);
  await act(async () => shell.answerWaiting(SEND, sent));

  expect(screen.getByText(SENT_LINE)).toBeDefined();
  expect(screen.queryByText(SEND_LINE)).toBeNull();
  expect(codeBoxes(SENT_LINE).value).toBe('');
  expect(
    within(toastOf('A new code is on its way')).getByText(
      'Use the newest email. Earlier codes no longer work.',
    ),
  ).toBeDefined();
  await expectAccessible(root);
  moveClock(5_000);
  expect(screen.queryByText('A new code is on its way')).toBeNull();
});

test('sign_in_019_too_many_tries_of_verify_says_when_under_it_and_verify_alone_waits_until_then', async () => {
  const person = personWithClock();
  const { shell, root } = await verifyShown();
  shell.replies(CONFIRM, { kind: 'waits' });
  shell.replies(SEND, { kind: 'waits' });

  await person.type(codeBoxes(), `${CODE}{Enter}`);
  await act(async () =>
    shell.answerWaiting(CONFIRM, refusal(429, 'request.rate_limited', { retry_after: 720 })),
  );
  expect(screen.getByRole('status').textContent).toBe('Too many tries. Try again in 12 minutes.');
  expect(verifyButton().hasAttribute('disabled')).toBe(true);
  expect(verifyButton().nextElementSibling).toBe(screen.getByRole('status'));
  expect(sendButton().hasAttribute('disabled')).toBe(false);
  await expectAccessible(root);
  await person.type(codeBoxes(), `${CODE}{Enter}`);
  expect(shell.requestsOf(CONFIRM)).toHaveLength(1);

  moveClock(719_999);
  expect(screen.getByRole('status').textContent).toBe('Too many tries. Try again in 1 minute.');
  moveClock(1);
  expect(screen.queryByRole('status')).toBeNull();
  await person.click(verifyButton());
  expect(shell.requestsOf(CONFIRM)).toHaveLength(2);

  await act(async () => shell.answerWaiting(CONFIRM, UNAVAILABLE));
  expect(screen.queryByRole('status')).toBeNull();
  expect(verifyButton().hasAttribute('disabled')).toBe(false);
});

test('sign_in_019_too_many_codes_sent_says_when_under_send_a_new_code_which_alone_waits_until_then', async () => {
  const person = personWithClock();
  const { shell, root } = await verifyShown();
  shell.replies(SEND, { kind: 'waits' });
  shell.replies(CONFIRM, { kind: 'waits' });

  await person.click(sendButton());
  await act(async () =>
    shell.answerWaiting(SEND, refusal(429, 'request.rate_limited', { retry_after: 540 })),
  );
  expect(screen.getByRole('status').textContent).toBe('Too many codes sent. Try again in 9 minutes.');
  expect(sendButton().nextElementSibling).toBe(screen.getByRole('status'));
  expect(sendButton().hasAttribute('disabled')).toBe(true);
  expect(verifyButton().hasAttribute('disabled')).toBe(false);
  await expectAccessible(root);
  await person.type(codeBoxes(), `${CODE}{Enter}`);
  expect(shell.requestsOf(CONFIRM)).toHaveLength(1);

  await act(async () => shell.answerWaiting(CONFIRM, refusal(422, 'auth.wrong_code')));
  moveClock(539_999);
  expect(screen.getByRole('status').textContent).toBe('Too many codes sent. Try again in 1 minute.');
  moveClock(1);
  expect(screen.queryByRole('status')).toBeNull();
  await person.click(sendButton());
  expect(shell.requestsOf(SEND)).toHaveLength(2);

  await act(async () => shell.answerWaiting(SEND, UNAVAILABLE));
  expect(screen.queryByRole('status')).toBeNull();
  expect(sendButton().hasAttribute('disabled')).toBe(false);
});

test('sign_in_020_an_address_proven_already_has_the_window_read_the_session_again_and_says_nothing', async () => {
  for (const [operation, press] of [
    [CONFIRM, () => userEvent.keyboard(`${CODE}{Enter}`)],
    [SEND, () => userEvent.click(sendButton())],
  ] as const) {
    const { shell } = await verifyShown([owingTheProof, signedIn]);
    shell.replies(operation, refusal(409, 'auth.email_already_verified'));

    await press();

    await shell.sentTimes('session', 2);
    expect(await screen.findByText(`Signed in as ${USER}`)).toBeDefined();
    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    undraw();
    removeStandInShell();
  }
});

test('sign_in_020_while_the_read_again_is_under_way_the_button_takes_a_press_again', async () => {
  for (const [operation, button, press] of [
    [CONFIRM, verifyButton, () => userEvent.keyboard(`${CODE}{Enter}`)],
    [SEND, sendButton, () => userEvent.click(sendButton())],
  ] as const) {
    const { shell } = await verifyShown([owingTheProof, { kind: 'waits' }]);
    shell.replies(operation, refusal(409, 'auth.email_already_verified'));

    await press();
    await shell.sentTimes('session', 2);

    expect(button().getAttribute('aria-disabled'), operation).toBeNull();
    expect(button().hasAttribute('disabled'), operation).toBe(false);
    undraw();
    removeStandInShell();
  }
});

test('sign_in_021_another_failure_of_verify_shows_the_toast_that_names_the_code_s_check_and_keeps_the_code', async () => {
  const { shell } = await verifyShown();
  shell.replies(
    CONFIRM,
    refusal(500, 'request.internal_error'),
    refusal(400, 'request.invalid_fields', { errors: [{ field: '/other', code: 'unknown' }] }),
    refusal(429, 'request.rate_limited'),
    { kind: 'answered', code: 'request.feature_disabled' },
    { kind: 'no_answer' },
  );

  await userEvent.keyboard(`${CODE}{Enter}`);
  const region = await screen.findByRole('region');
  expect(
    within(region).getByText(`Nothing was changed. Try again, or quote reference ${REFERENCE}.`),
  ).toBeDefined();
  for (const count of [2, 3, 4]) {
    await userEvent.click(verifyButton());
    expect(within(region).getAllByText("Couldn't verify the code")).toHaveLength(count);
  }
  expect(within(region).getByText('Nothing was changed. This is no longer available.')).toBeDefined();
  expect(screen.queryByText(WRONG)).toBeNull();
  await userEvent.click(verifyButton());
  expect(within(region).getByText('No connection')).toBeDefined();
  expect(codeBoxes().value).toBe(CODE);
});

test('sign_in_021_another_failure_of_send_a_new_code_shows_the_toast_that_names_the_sending_of_the_code', async () => {
  const { shell } = await verifyShown();
  shell.replies(
    SEND,
    refusal(500, 'request.internal_error'),
    { kind: 'answered', code: 'request.feature_disabled' },
    refusal(429, 'request.rate_limited'),
  );

  await userEvent.keyboard('42');
  await userEvent.click(sendButton());
  const region = await screen.findByRole('region');
  expect(
    within(region).getByText(`Nothing was changed. Try again, or quote reference ${REFERENCE}.`),
  ).toBeDefined();
  await userEvent.click(sendButton());
  expect(within(region).getByText('Nothing was changed. This is no longer available.')).toBeDefined();
  await userEvent.click(sendButton());
  expect(within(region).getAllByText("Couldn't send the code")).toHaveLength(3);
  expect(screen.getByText(SEND_LINE)).toBeDefined();
  expect(codeBoxes().value).toBe('42');
});

test('sign_in_022_sign_out_ends_the_session_and_sign_in_shows_with_no_line', async () => {
  for (const reply of [
    { kind: 'success' as const, status: 204, body: null },
    { kind: 'answered' as const, code: 'request.unauthenticated' },
  ]) {
    const { shell } = await verifyShown();
    shell.replies(SIGN_OUT, reply);

    await userEvent.click(signOutLink());

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
    expect(screen.queryByText(SIGNED_OUT)).toBeNull();
    expect(shell.requestsOf(SIGN_OUT)).toEqual([{ operation: SIGN_OUT }]);
    undraw();
    removeStandInShell();
  }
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
      await act(async () =>
        shell.answerWaiting(SIGN_OUT, { kind: 'answered', code: 'request.unauthenticated' }),
      );
    };

    for (const step of messageFirst ? [message, answer] : [answer, message]) {
      await step();
    }

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
    expect(screen.queryByText(SIGNED_OUT)).toBeNull();
    undraw();
    removeStandInShell();
  }
});

test('sign_in_022_while_sign_out_is_under_way_nothing_else_is_sent', async () => {
  const { shell } = await verifyShown();
  shell.replies(SIGN_OUT, { kind: 'waits' });

  await userEvent.keyboard(CODE);
  await userEvent.click(signOutLink());
  await userEvent.click(signOutLink());
  await userEvent.click(verifyButton());
  await userEvent.click(sendButton());

  expect(signOutLink().getAttribute('aria-disabled')).toBe('true');
  expect(verifyButton().hasAttribute('disabled')).toBe(true);
  expect(sendButton().hasAttribute('disabled')).toBe(true);
  expect(codeBoxes().disabled).toBe(true);
  expect(shell.requestsOf(SIGN_OUT)).toHaveLength(1);
  expect(shell.requestsOf(CONFIRM)).toEqual([]);
  expect(shell.requestsOf(SEND)).toEqual([]);
});

test('sign_in_022_a_sign_out_that_fails_shows_the_toast_that_names_it_and_the_screen_takes_a_press_again', async () => {
  const { shell } = await verifyShown();
  shell.replies(
    SIGN_OUT,
    refusal(500, 'request.internal_error'),
    refusal(429, 'request.rate_limited', { retry_after: 720 }),
    { kind: 'no_answer' },
  );

  await userEvent.click(signOutLink());
  const region = await screen.findByRole('region');
  expect(
    within(region).getByText(`Nothing was changed. Try again, or quote reference ${REFERENCE}.`),
  ).toBeDefined();
  expect(signOutLink().getAttribute('aria-disabled')).toBeNull();

  await userEvent.click(signOutLink());
  expect(within(region).getAllByText("Couldn't sign out")).toHaveLength(2);
  expect(within(region).getByText('Too many tries. You can try again in 12 minutes.')).toBeDefined();
  expect(signOutLink().getAttribute('aria-disabled')).toBeNull();

  await userEvent.click(signOutLink());
  expect(within(region).getByText('No connection')).toBeDefined();
  expect(screen.getByRole('heading', { name: 'Verify your email' })).toBeDefined();
});
