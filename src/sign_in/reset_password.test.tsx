import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { moveClock, personWithClock } from '../../tests/window/clock';
import {
  expectDisabled,
  expectNoPressTaken,
  expectNoWaitLine,
  expectWaiting,
  expectWorking,
} from '../../tests/window/controls';
import {
  ASK_FOR_A_CODE,
  ASKED,
  expectFieldRefused,
  expectLinesKeptAtTyping,
  expectLinksDisabled,
  expectToWaitTwelveMinutes,
  IS_RESET,
  linkNamed,
  NEW_PASSWORD,
  newPasswordField,
  RESET,
  RESET_CODE,
  resetAs,
  resetButton,
  resetCodeField,
  resetShown,
  sendCodeButton,
} from '../../tests/window/new_account';
import { expectAccessible, expectInOrder, toastOf } from '../../tests/window/page';
import {
  EMAIL,
  emailField,
  fieldErrors,
  NOTHING_CHANGED,
  passwordField,
  refusal,
} from '../../tests/window/sign_in';
import { capabilities, emailOff, read } from '../../tests/window/start';

/** The line of the screen, the line of a refused code, and the line of a password that is easy to guess. */
const LINE = `If an account uses ${EMAIL}, a code is on its way. It works once, for 10 minutes.`;
const WRONG = 'This code is wrong or has expired. Check it, or send another.';
const GUESSED = 'This password is too easy to guess. Choose another.';

/** What the screen sends of what {@link resetAs} types. */
const REQUEST = { operation: RESET, body: { email: EMAIL, code: RESET_CODE, password: NEW_PASSWORD } };

/** Resets the password as {@link resetAs} does, as a person whose clock the test moves, which the API answers with `reply`. */
async function answeredOnTheClock(reply: typeof IS_RESET | typeof TOO_MANY) {
  const { shell } = await resetShown();
  shell.replies(RESET, { kind: 'waits' });
  const person = personWithClock();
  await resetAs(person);
  await act(async () => shell.answerWaiting(RESET, reply));
  return { shell, person };
}

/** Fails unless the toast `title`, which shows, leaves by itself after 4 seconds. */
async function expectToLeaveAfterFourSeconds(title: string): Promise<void> {
  moveClock(3_999);
  expect(screen.queryByText(title)).not.toBeNull();
  moveClock(1);
  await act(async () => moveClock(1_000));
  expect(screen.queryByText(title)).toBeNull();
}

/** Fails unless the fields hold what {@link resetAs} typed. */
function expectKept(): void {
  expect([resetCodeField().value, newPasswordField().value]).toEqual([RESET_CODE, NEW_PASSWORD]);
}

test('sign_in_070_reset_password_shows_its_line_and_its_fields_and_focus_starts_on_the_code', async () => {
  const { root } = await resetShown();

  expect(resetCodeField().placeholder).toBe('XXXX XXXX XXXX XXXX');
  expect(newPasswordField().type).toBe('password');
  expect(screen.getByRole('button', { name: 'Show password' })).toBeDefined();
  expectInOrder(
    screen.getByText(LINE),
    resetCodeField(),
    newPasswordField(),
    screen.getByText('At least 8 characters.'),
    resetButton(),
    linkNamed('Send another code'),
    linkNamed('Back to sign in'),
  );
  expect(screen.queryByText(/Terms of Service/)).toBeNull();
  expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
    'Send another code',
    'Back to sign in',
  ]);
  expect([resetCodeField().autocomplete, newPasswordField().autocomplete]).toEqual([
    'one-time-code',
    'new-password',
  ]);
  await waitFor(() => expect(document.activeElement).toBe(resetCodeField()));
  await expectAccessible(root);
});

test('sign_in_070_back_to_sign_in_goes_back_with_the_address', async () => {
  await resetShown();

  await userEvent.click(linkNamed('Back to sign in'));

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
  expect(emailField().value).toBe(EMAIL);
  expect(screen.queryByText('Password changed')).toBeNull();
});

test('sign_in_071_reset_password_sends_what_was_typed_by_a_press_and_by_enter_and_checks_nothing_first', async () => {
  const { shell } = await resetShown();
  shell.replies(RESET, { kind: 'waits' });
  await resetAs();
  expect(shell.requestsOf(RESET)).toEqual([REQUEST]);

  const second = await resetShown();
  second.shell.replies(RESET, { kind: 'waits' });
  await userEvent.type(resetCodeField(), ' k ');
  await userEvent.type(newPasswordField(), ' p {Enter}');
  expect(second.shell.requestsOf(RESET)).toEqual([
    { operation: RESET, body: { email: EMAIL, code: ' k ', password: ' p ' } },
  ]);
});

test('sign_in_071_while_the_reset_is_under_way_the_button_works_and_nothing_else_takes_a_press_or_a_letter', async () => {
  const { shell } = await resetShown();
  shell.replies(RESET, { kind: 'waits' });

  await resetAs();
  await expectNoPressTaken(userEvent.setup(), resetButton(), () => shell.requestsOf(RESET).length, 1);

  expectWorking(resetButton(), true);
  expectWaiting(resetCodeField(), true);
  expectWaiting(newPasswordField(), true);
  expectDisabled(screen.getByRole('button', { name: 'Show password' }), true);
  expectLinksDisabled(true);
});

test('sign_in_071_once_the_password_is_reset_sign_in_shows_with_the_address_and_the_toast_says_so_for_4_seconds', async () => {
  await answeredOnTheClock(IS_RESET);

  expect(screen.getByRole('heading', { name: 'Sign in' })).toBeDefined();
  expect(emailField().value).toBe(EMAIL);
  expect(document.activeElement).toBe(passwordField());
  expect(within(toastOf('Password changed')).getByText('Sign in with the new password.')).toBeDefined();
  await expectToLeaveAfterFourSeconds('Password changed');
});

test('sign_in_072_a_code_that_the_api_refuses_says_so_under_its_field_and_the_next_press_takes_that_away', async () => {
  for (const refused of [refusal(401, 'auth.invalid_reset_code'), fieldErrors('/code')]) {
    const { shell, root } = await resetShown();
    shell.replies(RESET, refused, { kind: 'waits' });

    await resetAs();
    await expectFieldRefused(resetCodeField, WRONG);
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.queryByLabelText('Authenticator code')).toBeNull();
    expectKept();
    await expectAccessible(root);

    await expectLinesKeptAtTyping(resetCodeField(), newPasswordField());
    await userEvent.click(resetButton());
    expect(screen.queryByRole('alert')).toBeNull();
    expect(resetCodeField().getAttribute('aria-invalid')).toBeNull();
  }
});

test('sign_in_072_a_refused_password_says_so_in_the_place_of_its_line_and_after_the_code_where_both_are', async () => {
  const { shell } = await resetShown();
  shell.replies(RESET, fieldErrors('/password'), fieldErrors('/password', '/code'));

  await resetAs();
  await expectFieldRefused(newPasswordField, GUESSED);
  expect(screen.queryByText('At least 8 characters.')).toBeNull();
  expectKept();

  await userEvent.click(resetButton());
  await expectFieldRefused(resetCodeField, WRONG);
  const lines = () => screen.getAllByRole('alert').map((alert) => alert.textContent);
  expect(lines()).toEqual([WRONG, GUESSED]);

  shell.replies(ASK_FOR_A_CODE, ASKED);
  await userEvent.click(linkNamed('Send another code'));
  await waitFor(() => expect(toastOf('Check your email')).toBeDefined());
  expect(lines()).toEqual([WRONG, GUESSED]);

  shell.replies(RESET, { kind: 'waits' });
  await userEvent.click(resetButton());
  expect(screen.queryByRole('alert')).toBeNull();
  for (const field of [resetCodeField(), newPasswordField()]) {
    expect(field.getAttribute('aria-invalid')).toBeNull();
  }
});

test('sign_in_075_send_another_code_asks_for_one_for_the_same_address_and_says_so_and_the_fields_keep_what_they_hold', async () => {
  const { shell } = await resetShown();
  await userEvent.type(resetCodeField(), RESET_CODE);
  await userEvent.type(newPasswordField(), NEW_PASSWORD);
  shell.replies(ASK_FOR_A_CODE, { kind: 'waits' });

  await userEvent.click(linkNamed('Send another code'));
  const sent = () => shell.requestsOf(ASK_FOR_A_CODE);
  await expectNoPressTaken(userEvent.setup(), linkNamed('Send another code'), () => sent().length, 2);
  expect(sent()[1]).toEqual({ operation: ASK_FOR_A_CODE, body: { email: EMAIL } });
  expectWaiting(linkNamed('Send another code'), true);
  expectDisabled(linkNamed('Back to sign in'), true);
  expectDisabled(resetButton(), true);
  expectDisabled(screen.getByRole('button', { name: 'Show password' }), true);
  expectWaiting(resetCodeField(), true);
  expectWaiting(newPasswordField(), true);

  await act(async () => shell.answerWaiting(ASK_FOR_A_CODE, ASKED));
  const line = `If an account uses ${EMAIL}, another code is on its way.`;
  expect(within(toastOf('Check your email')).getByText(line)).toBeDefined();
  expectWaiting(linkNamed('Send another code'), false);
  expectKept();
});

test('sign_in_075_the_toast_of_another_code_leaves_by_itself', async () => {
  const { shell } = await resetShown();
  shell.replies(ASK_FOR_A_CODE, { kind: 'waits' });
  await personWithClock().click(linkNamed('Send another code'));

  await act(async () => shell.answerWaiting(ASK_FOR_A_CODE, ASKED));

  await expectToLeaveAfterFourSeconds('Check your email');
});

test('sign_in_075_another_code_that_isnt_sent_shows_the_toast_that_names_it_also_after_too_many', async () => {
  const { shell } = await resetShown();
  shell.replies(ASK_FOR_A_CODE, TOO_MANY, INTERNAL_ERROR);

  await userEvent.click(linkNamed('Send another code'));
  const wait = 'Too many tries. You can try again in 12 minutes.';
  expect(within(toastOf("Couldn't send the code")).getByText(wait)).toBeDefined();
  expect(screen.queryByText(/^Too many tries\. Try/)).toBeNull();
  expectDisabled(linkNamed('Send another code'), false);

  await userEvent.click(linkNamed('Send another code'));
  expect(within(screen.getByRole('region')).getByText(NOTHING_CHANGED)).toBeDefined();
});

test('sign_in_076_too_many_tries_has_the_button_wait_for_that_address_alone_also_after_another_screen', async () => {
  const { shell, person } = await answeredOnTheClock(TOO_MANY);

  expectToWaitTwelveMinutes(resetButton());
  expectKept();
  await expectNoPressTaken(person, resetButton(), () => shell.requestsOf(RESET).length, 1);

  shell.replies(ASK_FOR_A_CODE, ASKED);
  await person.click(linkNamed('Back to sign in'));
  expectNoWaitLine();
  await person.click(linkNamed('Forgot password?'));
  await person.click(sendCodeButton());
  await screen.findByRole('heading', { name: 'Reset password' });
  expectToWaitTwelveMinutes(resetButton());

  shell.replies(ASK_FOR_A_CODE, ASKED);
  await person.click(linkNamed('Back to sign in'));
  await person.click(linkNamed('Forgot password?'));
  await person.type(emailField(), 'x');
  await person.click(sendCodeButton());
  await screen.findByRole('heading', { name: 'Reset password' });
  expectNoWaitLine();
  expectWaiting(resetButton(), false);
  await person.click(linkNamed('Back to sign in'));
});

test('sign_in_076_once_the_time_has_come_the_button_takes_a_press_again', async () => {
  await answeredOnTheClock(TOO_MANY);
  expectToWaitTwelveMinutes(resetButton());

  moveClock(720_000);
  expectNoWaitLine();
  expectWaiting(resetButton(), false);
});

test('sign_in_076_any_other_failure_shows_the_toast_that_names_the_password', async () => {
  const { shell } = await resetShown();
  shell.replies(RESET, INTERNAL_ERROR, fieldErrors('/email'), { kind: 'no_answer' });

  await resetAs();
  expect(within(toastOf("Couldn't reset the password")).getByText(NOTHING_CHANGED)).toBeDefined();
  await userEvent.click(resetButton());
  expect(within(screen.getByRole('region')).getAllByText("Couldn't reset the password")).toHaveLength(2);
  await userEvent.click(resetButton());

  expect(within(screen.getByRole('region')).getByText('No connection')).toBeDefined();
  expectKept();
  expectWorking(resetButton(), false);
});

test('sign_in_077_where_the_feature_email_goes_off_sign_in_shows_in_the_screen_s_place_and_stays', async () => {
  const { shell } = await resetShown([read(), read(emailOff), read(capabilities)]);
  shell.replies(RESET, { kind: 'answered', code: 'request.feature_disabled' });

  await resetAs();
  const gone = 'Nothing was changed. This is no longer available.';
  expect(within(toastOf("Couldn't reset the password")).getByText(gone)).toBeDefined();
  await act(() => shell.send('feature_disabled', null));

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
  expect(emailField().value).toBe(EMAIL);
  expect(screen.queryByRole('link', { name: 'Forgot password?' })).toBeNull();
  await act(() => shell.send('feature_disabled', null));
  expect(await screen.findByRole('link', { name: 'Forgot password?' })).toBeDefined();
  expect(screen.getByRole('heading', { name: 'Sign in' })).toBeDefined();
});
