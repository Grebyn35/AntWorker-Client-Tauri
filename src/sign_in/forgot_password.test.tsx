import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { moveClock, personWithClock } from '../../tests/window/clock';
import {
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
  forgotShown,
  linkNamed,
  sendCodeButton,
} from '../../tests/window/new_account';
import { expectAccessible, expectInOrder, toastOf } from '../../tests/window/page';
import { EMAIL, emailField, fieldErrors, NOTHING_CHANGED, passwordField } from '../../tests/window/sign_in';
import { emailOff, read } from '../../tests/window/start';

/** The line of the screen. */
const LINE = 'Enter your email address. If an account uses it, a code to reset the password is sent there.';

test('sign_in_067_forgot_password_shows_its_line_its_field_which_has_focus_and_its_button', async () => {
  const { root } = await forgotShown();

  expectInOrder(screen.getByText(LINE), emailField(), sendCodeButton(), linkNamed('Back to sign in'));
  expect(emailField().placeholder).toBe('you@example.com');
  await waitFor(() => expect(document.activeElement).toBe(emailField()));
  await expectAccessible(root);
});

test('sign_in_067_the_field_is_not_marked_as_the_screen_shows', async () => {
  await forgotShown();

  expect(screen.queryByRole('alert')).toBeNull();
  expect(emailField().getAttribute('aria-invalid')).toBeNull();
});

test('sign_in_067_back_to_sign_in_goes_back_with_the_address_that_the_field_held', async () => {
  await forgotShown();
  await userEvent.type(emailField(), EMAIL);

  await userEvent.click(linkNamed('Back to sign in'));

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
  expect(emailField().value).toBe(EMAIL);
  expect(passwordField()).toBeDefined();
});

test('sign_in_068_send_code_sends_the_address_unchecked_by_a_press_and_by_enter_and_the_api_s_202_shows_reset_password', async () => {
  const { shell } = await forgotShown();
  shell.replies(ASK_FOR_A_CODE, ASKED);
  await userEvent.type(emailField(), EMAIL);
  await userEvent.click(sendCodeButton());
  expect(await screen.findByRole('heading', { name: 'Reset password' })).toBeDefined();
  expect(shell.requestsOf(ASK_FOR_A_CODE)).toEqual([{ operation: ASK_FOR_A_CODE, body: { email: EMAIL } }]);

  const second = await forgotShown();
  second.shell.replies(ASK_FOR_A_CODE, { kind: 'waits' });
  await userEvent.type(emailField(), 'owner{Enter}');
  expect(second.shell.requestsOf(ASK_FOR_A_CODE)).toEqual([
    { operation: ASK_FOR_A_CODE, body: { email: 'owner' } },
  ]);
});

test('sign_in_068_while_the_request_is_under_way_the_button_works_the_field_waits_and_the_link_is_disabled', async () => {
  const { shell } = await forgotShown();
  shell.replies(ASK_FOR_A_CODE, { kind: 'waits' });

  await userEvent.type(emailField(), `${EMAIL}{Enter}`);
  const sent = () => shell.requestsOf(ASK_FOR_A_CODE).length;
  await expectNoPressTaken(userEvent.setup(), sendCodeButton(), sent, 1);

  expectWorking(sendCodeButton(), true);
  expectWaiting(emailField(), true);
  expectLinksDisabled(true);
});

test('sign_in_069_a_refused_address_says_so_under_its_field_and_the_next_press_takes_that_away', async () => {
  const { shell } = await forgotShown();
  shell.replies(ASK_FOR_A_CODE, fieldErrors('/email'), { kind: 'waits' });

  await userEvent.type(emailField(), 'owner');
  await userEvent.click(sendCodeButton());
  await expectFieldRefused(emailField, 'Enter a valid email address.');
  expect(emailField().value).toBe('owner');

  await expectLinesKeptAtTyping(emailField());
  await userEvent.click(sendCodeButton());
  expect(screen.queryByRole('alert')).toBeNull();
  expect(emailField().getAttribute('aria-invalid')).toBeNull();
});

test('sign_in_077_where_the_feature_email_goes_off_while_forgot_password_shows_sign_in_takes_its_place', async () => {
  const { shell } = await forgotShown([read(), read(emailOff)]);
  await userEvent.type(emailField(), EMAIL);

  await act(() => shell.send('feature_disabled', null));

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
  expect(emailField().value).toBe(EMAIL);
});

test('sign_in_069_too_many_tries_has_the_button_wait_for_that_address_alone_also_after_another_screen', async () => {
  const { shell } = await forgotShown();
  const person = personWithClock();
  shell.replies(ASK_FOR_A_CODE, { kind: 'waits' });
  await person.type(emailField(), `${EMAIL}{Enter}`);
  await act(async () => shell.answerWaiting(ASK_FOR_A_CODE, TOO_MANY));

  expectToWaitTwelveMinutes(sendCodeButton());
  await expectNoPressTaken(person, sendCodeButton(), () => shell.requestsOf(ASK_FOR_A_CODE).length, 1);

  await person.type(emailField(), 'x');
  expectNoWaitLine();
  expectWaiting(sendCodeButton(), false);
  await person.type(emailField(), '{Backspace}');

  await person.click(linkNamed('Back to sign in'));
  expectNoWaitLine();
  await person.click(linkNamed('Forgot password?'));
  expectToWaitTwelveMinutes(sendCodeButton());

  moveClock(720_000);
  expectNoWaitLine();
  expectWaiting(sendCodeButton(), false);
});

test('sign_in_069_any_other_failure_shows_the_toast_that_names_the_code_and_the_screen_stays', async () => {
  const { shell } = await forgotShown();
  shell.replies(ASK_FOR_A_CODE, INTERNAL_ERROR, fieldErrors('/locale'), { kind: 'no_answer' });

  await userEvent.type(emailField(), `${EMAIL}{Enter}`);
  expect(within(toastOf("Couldn't send the code")).getByText(NOTHING_CHANGED)).toBeDefined();
  await userEvent.click(sendCodeButton());
  expect(within(screen.getByRole('region')).getAllByText("Couldn't send the code")).toHaveLength(2);
  expect(emailField().getAttribute('aria-invalid')).toBeNull();
  await userEvent.click(sendCodeButton());

  expect(within(screen.getByRole('region')).getByText('No connection')).toBeDefined();
  expect(screen.getByRole('heading', { name: 'Forgot password' })).toBeDefined();
  expect(emailField().value).toBe(EMAIL);
});
