import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { TOO_MANY } from '../../tests/window/answers';
import { moveClock, personWithClock } from '../../tests/window/clock';
import { expectDisabled, expectNoWaitLine, expectWaiting, waitLine } from '../../tests/window/controls';
import {
  createAs,
  createButton,
  createShown,
  expectLinksDisabled,
  linkNamed,
  REGISTER,
  readTermsOf,
} from '../../tests/window/new_account';
import { expectAccessible, expectInOrder, expectRightUnder } from '../../tests/window/page';
import {
  answerOf,
  continueButton,
  GITHUB,
  pagesOn,
  providerOf,
  providerPressed,
  withProviders,
  withProvidersAndTerms,
} from '../../tests/window/providers';
import { emailField, refusal, signInAs, signInShown } from '../../tests/window/sign_in';
import { read, TERMS_VERSION, withTerms } from '../../tests/window/start';

/** The operation that signs in through a provider. */
const THROUGH = 'POST /v1/sessions/provider';

/** The line under the buttons of Sign in, and the ones once the terms changed. */
const ACCEPTS = 'No account yet? Continuing with a provider creates one and accepts the Terms of Service.';
const CHANGED =
  'The Terms of Service changed while this form was open. Continuing with a provider accepts the new version.';
const CREATING_CHANGED =
  'The Terms of Service changed while this form was open. Creating the account accepts the new version.';

/** The paragraph that says `words`, a link's among them. */
const lineOf = (words: string) =>
  screen.getByText((_, element) => element?.tagName === 'P' && element.textContent === words);

const signInButton = () => screen.getByRole('button', { name: 'Sign in' });

test('sign_in_078_sign_in_shows_a_button_for_each_provider_under_the_form_in_the_capabilities_order', async () => {
  const { root } = await signInShown(undefined, [read(withProviders)]);

  expectInOrder(
    signInButton(),
    screen.getByText('or'),
    continueButton('GitHub'),
    continueButton('Google'),
    continueButton('Company SSO'),
    linkNamed('Create account'),
  );
  for (const name of ['GitHub', 'Google', 'Company SSO']) {
    expect(continueButton(name).querySelector('svg')).not.toBeNull();
  }
  // No line stands under the buttons before an attempt has ended.
  expect(continueButton('Company SSO').nextElementSibling).toBeNull();
  expect(screen.queryByText(/Terms of Service/)).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(emailField()));
  await expectAccessible(root);
});

test('sign_in_078_create_account_shows_them_too_over_the_line_of_the_terms', async () => {
  const { root } = await createShown([read(withProvidersAndTerms)]);

  expectInOrder(
    createButton(),
    screen.getByText('or'),
    continueButton('GitHub'),
    continueButton('Company SSO'),
    lineOf('By creating an account you accept the Terms of Service.'),
  );
  await expectAccessible(root);
});

test('sign_in_078_with_no_provider_that_this_app_can_ask_there_is_no_rule_no_button_and_no_line_of_the_terms', async () => {
  const web = providerOf('web', 'Web', ['https://app.example/callback']);
  for (const capabilities of [withTerms, { ...withTerms, sign_in_providers: [web] }]) {
    await signInShown(undefined, [read(capabilities)]);

    expect(screen.queryByText('or')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Continue with/ })).toBeNull();
    expect(screen.queryByText(/Terms of Service/)).toBeNull();
  }
});

test('sign_in_078_while_a_form_s_request_is_under_way_the_buttons_are_disabled', async () => {
  const signIn = await signInShown(undefined, [read(withProviders)]);
  signIn.shell.replies('POST /v1/sessions', { kind: 'waits' });
  await signInAs(userEvent);
  expectDisabled(continueButton(), true);
  expectDisabled(continueButton('Google'), true);

  const create = await createShown([read(withProviders)]);
  create.shell.replies(REGISTER, { kind: 'waits' });
  await createAs();
  expectDisabled(continueButton(), true);
});

test('sign_in_083_the_line_under_sign_in_s_buttons_says_that_a_new_account_accepts_the_terms_and_opens_them', async () => {
  const { shell } = await signInShown(undefined, [read(withProvidersAndTerms)]);
  shell.answer('open_terms', () => null);

  expectInOrder(continueButton('Company SSO'), lineOf(ACCEPTS), linkNamed('Create account'));
  expect(lineOf(ACCEPTS).getAttribute('role')).toBeNull();
  await userEvent.click(linkNamed('Terms of Service'));

  expect(shell.inputsOf('open_terms')).toEqual([{}]);
});

test('sign_in_083_the_link_of_the_terms_is_disabled_while_the_sign_in_is_under_way', async () => {
  const { shell } = await signInShown(undefined, [read(withProvidersAndTerms)]);
  shell.replies('POST /v1/sessions', { kind: 'waits' });

  await signInAs(userEvent);

  expectLinksDisabled(true);
});

test('sign_in_083_terms_that_changed_are_read_again_said_in_the_line_and_accepted_by_the_next_press', async () => {
  const { shell } = await signInShown(undefined, [read(withProvidersAndTerms), { kind: 'waits' }]);
  const pages = pagesOn(shell);
  shell.replies(THROUGH, refusal(409, 'auth.terms_version_not_current'), { kind: 'waits' });

  await providerPressed();
  await pages.came();
  await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2));
  expect(screen.getByText('Signing you in')).toBeDefined();
  const changed = readTermsOf('2027-01-15');
  const body = { ...changed.body, sign_in_providers: [GITHUB] };
  await act(async () => shell.answerWaiting('GET /v1/capabilities', { ...changed, body }));

  expect(lineOf(CHANGED).getAttribute('role')).toBe('status');
  await waitFor(() => expect(document.activeElement).toBe(continueButton()));
  await providerPressed();
  await pages.came();
  expect(shell.requestsOf(THROUGH)).toEqual([
    { operation: THROUGH, body: { ...answerOf('github'), terms_version: TERMS_VERSION } },
    { operation: THROUGH, body: { ...answerOf('github'), terms_version: '2027-01-15' } },
  ]);
});

test('sign_in_083_on_create_account_the_line_of_the_form_says_so_until_another_screen_shows', async () => {
  const { shell } = await createShown([read(withProvidersAndTerms)]);
  const pages = pagesOn(shell);
  shell.replies(THROUGH, refusal(409, 'auth.terms_version_not_current'));

  await providerPressed();
  await pages.came();

  await waitFor(() => expect(lineOf(CREATING_CHANGED).getAttribute('role')).toBe('status'));
  await userEvent.click(linkNamed('Sign in'));
  expect(lineOf(ACCEPTS)).toBeDefined();
});

test('sign_in_083_the_version_that_stood_under_the_button_as_it_was_pressed_is_the_one_that_is_accepted', async () => {
  const { shell } = await signInShown(undefined, [read(withProvidersAndTerms), readTermsOf('2027-01-15')]);
  const pages = pagesOn(shell);
  shell.replies(THROUGH, { kind: 'waits' });

  await providerPressed();
  await act(() => shell.send('feature_disabled', null));
  await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2));
  await pages.came();

  expect(shell.requestsOf(THROUGH)).toEqual([
    { operation: THROUGH, body: { ...answerOf('github'), terms_version: TERMS_VERSION } },
  ]);
});

test('sign_in_082_too_many_tries_has_each_provider_s_button_wait_with_the_line_under_them', async () => {
  const { shell } = await signInShown(undefined, [read(withProviders)]);
  const pages = pagesOn(shell);
  shell.replies(THROUGH, { kind: 'waits' });
  await providerPressed();
  await pages.came();
  const person = personWithClock();
  await act(async () => shell.answerWaiting(THROUGH, TOO_MANY));

  expect(waitLine().textContent).toBe('Too many tries. Try again in 12 minutes.');
  expectRightUnder(waitLine(), continueButton('Company SSO'));
  for (const name of ['GitHub', 'Google', 'Company SSO']) {
    expectWaiting(continueButton(name), true);
    await person.click(continueButton(name));
  }
  expect(shell.inputsOf('continue_with')).toHaveLength(1);
  expectWaiting(signInButton(), false);

  moveClock(720_000);
  expectNoWaitLine();
  expectWaiting(continueButton(), false);
});
