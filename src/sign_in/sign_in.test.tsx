import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { TOO_MANY } from '../../tests/window/answers';
import { moveClock, personWithClock } from '../../tests/window/clock';
import { expectNoWaitLine, expectWaiting } from '../../tests/window/controls';
import {
  ASK_FOR_A_CODE,
  ASKED,
  createAs,
  createButton,
  expectLinksDisabled,
  expectToWaitTwelveMinutes,
  linkNamed,
  REGISTER,
  resetButton,
  sendCodeButton,
} from '../../tests/window/new_account';
import { expectInOrder } from '../../tests/window/page';
import { EMAIL, emailField, passwordField, signInAs, signInShown } from '../../tests/window/sign_in';
import { emailOff, read } from '../../tests/window/start';

/** The sign-in's button. */
const signInButton = () => screen.getByRole('button', { name: 'Sign in' });

test('sign_in_006_too_many_tries_has_the_button_wait_for_that_address_alone_also_after_another_screen', async () => {
  const { shell } = await signInShown();
  shell.replies('POST /v1/sessions', { kind: 'waits' });
  const person = personWithClock();
  await signInAs(person);
  await act(async () => shell.answerWaiting('POST /v1/sessions', TOO_MANY));

  expectToWaitTwelveMinutes(signInButton());
  await person.type(emailField(), 'x');
  expectNoWaitLine();
  expectWaiting(signInButton(), false);
  await person.type(emailField(), '{Backspace}');
  expectToWaitTwelveMinutes(signInButton());

  await person.click(linkNamed('Create account'));
  expectNoWaitLine();
  await person.click(linkNamed('Sign in'));
  expectToWaitTwelveMinutes(signInButton());

  moveClock(720_000);
  expectNoWaitLine();
  expectWaiting(signInButton(), false);
});

test('sign_in_066_the_wait_of_create_account_is_no_other_buttons', async () => {
  const { shell } = await signInShown();
  shell.replies(REGISTER, TOO_MANY);
  shell.replies(ASK_FOR_A_CODE, ASKED);
  await userEvent.click(linkNamed('Create account'));
  await createAs();
  await waitFor(() => expectWaiting(createButton(), true));

  await userEvent.click(linkNamed('Sign in'));
  expectWaiting(signInButton(), false);
  await userEvent.click(linkNamed('Forgot password?'));
  expect(emailField().value).toBe(EMAIL);
  expectNoWaitLine();
  await userEvent.click(sendCodeButton());
  await screen.findByRole('heading', { name: 'Reset password' });

  expectNoWaitLine();
  expectWaiting(resetButton(), false);
});

test('sign_in_058_forgot_password_shows_under_the_password_and_leads_there_with_the_address', async () => {
  await signInShown();
  await userEvent.type(emailField(), EMAIL);

  expectInOrder(passwordField(), linkNamed('Forgot password?'), signInButton());
  await userEvent.click(linkNamed('Forgot password?'));

  expect(await screen.findByRole('heading', { name: 'Forgot password' })).toBeDefined();
  expect(emailField().value).toBe(EMAIL);
});

test('sign_in_058_while_the_deployment_sends_no_email_no_link_leads_to_a_forgotten_password', async () => {
  await signInShown(undefined, [read(emailOff)]);

  expect(screen.queryByRole('link', { name: 'Forgot password?' })).toBeNull();
  expect(linkNamed('Create account')).toBeDefined();
});

test('sign_in_059_create_account_is_the_last_line_and_leads_there_with_the_address', async () => {
  await signInShown();
  await userEvent.type(emailField(), EMAIL);

  const line = linkNamed('Create account').closest('p') as HTMLElement;
  expect(line.textContent).toBe('New here? Create account');
  expectInOrder(signInButton(), line);
  await userEvent.click(linkNamed('Create account'));

  expect(await screen.findByRole('heading', { name: 'Create account' })).toBeDefined();
  await waitFor(() => expect(emailField().value).toBe(EMAIL));
});

test('sign_in_059_while_the_sign_in_is_under_way_its_links_are_disabled', async () => {
  const { shell } = await signInShown();
  shell.replies('POST /v1/sessions', { kind: 'waits' });

  await signInAs(userEvent);

  expect(linkNamed('Forgot password?')).toBeDefined();
  expectLinksDisabled(true);
});
