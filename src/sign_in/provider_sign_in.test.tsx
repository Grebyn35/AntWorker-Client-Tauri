import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { expectNoPressTaken, expectWaiting, expectWorking } from '../../tests/window/controls';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { createShown, linkNamed, nameField } from '../../tests/window/new_account';
import {
  deferred,
  expectAccessible,
  expectInOrder,
  expectRightUnder,
  toastOf,
} from '../../tests/window/page';
import {
  answerOf,
  continueButton,
  GOOGLE,
  type Pages,
  pagesOn,
  providerPressed,
  withProviders,
} from '../../tests/window/providers';
import type { Reply, StandInShell } from '../../tests/window/shell';
import {
  CHALLENGE,
  challenged,
  created,
  EMAIL,
  emailField,
  NOTHING_CHANGED,
  passwordField,
  refusal,
  SIGNED_OUT,
  signInAs,
  signInShown,
} from '../../tests/window/sign_in';
import { read, USER } from '../../tests/window/start';

/** The operation that signs in through a provider. */
const THROUGH = 'POST /v1/sessions/provider';

const againLink = () => linkNamed('Open the browser again');
const backLink = () => linkNamed('Back to sign in');

/** Shows Sign in of a deployment that lists the providers, and presses GitHub's button. */
async function pressed(reads: Reply[] = [read(withProviders)]) {
  const { shell, root } = await signInShown(undefined, reads);
  const pages = pagesOn(shell);
  await providerPressed();
  return { shell, root, pages };
}

/** Presses GitHub's button, whose page gives its answer, which the API answers with `reply`. */
async function answeredWith(reply: Reply, reads?: Reply[]) {
  const drawn = await pressed(reads);
  drawn.shell.replies(THROUGH, reply);
  await drawn.pages.came();
  return drawn;
}

test('sign_in_079_the_screen_waits_for_the_page_in_the_form_s_place_and_focus_is_on_the_link_that_opens_it_again', async () => {
  const { shell, root } = await pressed();

  expect(shell.inputsOf('continue_with')).toMatchObject([{ provider: 'github' }]);
  expectInOrder(
    screen.getByRole('heading', { name: 'Sign in' }),
    screen.getByText("Finish signing in on GitHub's page. This window carries on by itself."),
    screen.getByText('Waiting for GitHub in your browser.'),
    againLink(),
    backLink(),
  );
  expect(screen.getByText('Waiting for GitHub in your browser.').getAttribute('role')).toBe('status');
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(againLink()));
  await expectAccessible(root);
});

test('sign_in_079_create_account_waits_under_its_own_title', async () => {
  const { shell } = await createShown([read(withProviders)]);
  pagesOn(shell);

  await providerPressed('Company SSO');

  expect(screen.getByRole('heading', { name: 'Create account' })).toBeDefined();
  expect(shell.inputsOf('continue_with')).toMatchObject([{ provider: 'company' }]);
  await userEvent.click(backLink());
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
});

test('sign_in_079_open_the_browser_again_opens_the_page_once_more_and_says_where_that_fails', async () => {
  const { shell } = await pressed();

  await userEvent.click(againLink());
  expect(shell.inputsOf('open_provider_again')).toHaveLength(1);
  expect(screen.queryByRole('region')).toBeNull();
  shell.answer('open_provider_again', () => Promise.reject('not_opened'));
  await userEvent.click(againLink());

  const toast = await waitFor(() => toastOf("Couldn't open the browser again"));
  expect(within(toast).getByText('Nothing was changed. Try again.')).toBeDefined();
  expect(againLink()).toBeDefined();
});

test('sign_in_079_back_to_sign_in_gives_the_attempt_up_and_focus_goes_back_to_the_provider_s_button', async () => {
  const { shell, pages } = await pressed();

  await userEvent.click(backLink());

  expect(shell.inputsOf('give_up_provider')).toHaveLength(1);
  await waitFor(() => expect(document.activeElement).toBe(continueButton()));
  await pages.failed('given_up');
  expect(screen.queryByText(/did not answer|was cancelled/)).toBeNull();
  expect(screen.queryByRole('region')).toBeNull();
  expect(shell.requestsOf(THROUGH)).toEqual([]);
});

test('sign_in_079_a_press_that_opened_nothing_says_nothing_once_the_person_is_back_at_sign_in', async () => {
  const { shell } = await pressed();
  const opens = deferred<null>();
  shell.answer('open_provider_again', () => opens.promise);
  await userEvent.click(againLink());
  await userEvent.click(backLink());

  await act(async () => opens.reject('not_opened'));

  await waitFor(() => expect(document.activeElement).toBe(continueButton()));
  expect(screen.queryByRole('region')).toBeNull();
});

test('sign_in_080_what_the_page_gave_goes_to_the_api_while_the_status_says_so_and_the_links_wait', async () => {
  const { shell } = await answeredWith({ kind: 'waits' });

  expect(shell.requestsOf(THROUGH)).toEqual([{ operation: THROUGH, body: answerOf('github') }]);
  expect(screen.getByText('Signing you in').getAttribute('role')).toBe('status');
  expect(screen.queryByText('Waiting for GitHub in your browser.')).toBeNull();
  for (const link of [againLink(), backLink()]) {
    expectWaiting(link, true);
    await expectNoPressTaken(userEvent.setup(), link, () => shell.inputsOf('open_provider_again').length, 0);
  }
  expect(document.activeElement).toBe(backLink());
  expect(shell.inputsOf('give_up_provider')).toEqual([]);
});

test('sign_in_080_the_session_that_the_api_answered_is_the_one_that_the_window_holds', async () => {
  await answeredWith(created);

  expect(await screen.findByText(`Signed in as ${USER}`)).toBeDefined();
});

test('sign_in_080_a_challenge_shows_the_two_step_code_and_an_answer_with_none_is_a_failure', async () => {
  const { shell } = await answeredWith(challenged);
  expect(await screen.findByRole('heading', { name: 'Two-step verification' })).toBeDefined();
  shell.replies('POST /v1/sessions/second-factor', { kind: 'waits' });
  await userEvent.keyboard('421337{Enter}');
  expect(shell.requestsOf('POST /v1/sessions/second-factor')).toEqual([
    { operation: 'POST /v1/sessions/second-factor', body: { challenge: CHALLENGE, code: '421337' } },
  ]);

  await answeredWith({ kind: 'success', status: 200, body: { expires_at: '2026-12-11T10:05:00Z' } });
  const toast = await waitFor(() => toastOf("Couldn't continue with GitHub"));
  expect(within(toast).getByText('Nothing was changed. Try again.')).toBeDefined();
  expect(emailField()).toBeDefined();
});

/** The line that a failure of the provider's shows under the buttons, and the role in which a screen reader hears it. */
const DID_NOT_ANSWER = ['GitHub did not answer. Try again, or sign in another way.', 'alert'] as const;

/** Fails unless the form shows with `line` under the buttons, in its role, and focus on GitHub's button. */
async function expectLine([words, role]: readonly [string, string]): Promise<void> {
  const line = await screen.findByText(words);
  expect(line.getAttribute('role')).toBe(role);
  expectRightUnder(line, continueButton('Company SSO'));
  await waitFor(() => expect(document.activeElement).toBe(continueButton()));
  expect(screen.queryByRole('region')).toBeNull();
}

test('sign_in_081_a_page_that_gave_no_answer_or_that_the_person_said_no_on_has_its_line_under_the_buttons', async () => {
  const cancelled = ['Sign-in through GitHub was cancelled.', 'status'] as const;
  for (const [failure, line] of [
    ['unanswered', DID_NOT_ANSWER],
    ['cancelled', cancelled],
  ] as const) {
    const { root, pages } = await pressed();

    await pages.failed(failure);

    await expectLine(line);
    await expectAccessible(root);
  }
});

/**
 * Fails unless the toast that names GitHub's button says `line`, and the button has focus, and then closes
 * the toast, which stays as its screen is drawn anew.
 */
async function expectToastAndCloseIt(line: string): Promise<void> {
  const toast = await waitFor(() => toastOf("Couldn't continue with GitHub"));
  expect(within(toast).getByText(line)).toBeDefined();
  await waitFor(() => expect(document.activeElement).toBe(continueButton()));
  await userEvent.click(within(toast).getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(screen.queryByText(line)).toBeNull());
}

test('sign_in_081_a_page_that_ended_otherwise_shows_the_toast_that_names_the_provider', async () => {
  for (const failure of ['unusable', 'not_listening', 'not_opened', 'refused'] as const) {
    const { shell, pages } = await pressed();

    await pages.failed(failure);

    await expectToastAndCloseIt('Nothing was changed. Try again.');
    expect(shell.requestsOf(THROUGH)).toEqual([]);
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_081_where_no_provider_is_left_the_line_says_so_under_the_form', async () => {
  const { shell, pages } = await pressed([read(withProviders), read()]);
  await act(async () => shell.send('feature_disabled', null));
  await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2));

  await pages.failed('unanswered');

  const line = await screen.findByText(DID_NOT_ANSWER[0]);
  expect(line.getAttribute('role')).toBe('alert');
  expectInOrder(screen.getByRole('button', { name: 'Sign in' }), line, linkNamed('Create account'));
  expect(screen.queryByRole('button', { name: /^Continue with/ })).toBeNull();
  expect(screen.queryByText('or')).toBeNull();
});

test('sign_in_081_on_create_account_the_line_shows_under_its_own_buttons', async () => {
  const { shell } = await createShown([read(withProviders)]);
  const pages = pagesOn(shell);
  await providerPressed();

  await pages.failed('unanswered');

  await expectLine(DID_NOT_ANSWER);
  expect(screen.getByRole('heading', { name: 'Create account' })).toBeDefined();
});

test('sign_in_082_a_provider_that_doesnt_answer_the_api_or_gives_no_address_has_its_line_under_the_buttons', async () => {
  const none = 'GitHub gave no email address of yours, which an account here needs. Sign in another way.';
  await answeredWith(refusal(503, 'auth.provider_unavailable'));
  await expectLine(DID_NOT_ANSWER);

  await answeredWith(refusal(422, 'auth.provider_address_missing'));
  await expectLine([none, 'alert']);
});

test('sign_in_082_a_provider_that_the_api_doesnt_know_any_more_goes_with_the_capabilities_read_again', async () => {
  const { shell } = await answeredWith(refusal(404, 'auth.provider_not_found'), [
    read(withProviders),
    { kind: 'waits' },
  ]);

  expect(within(toastOf("Couldn't continue with GitHub")).getByText(NOTHING_CHANGED)).toBeDefined();
  expect(screen.getByText('Signing you in')).toBeDefined();
  expect(screen.queryByRole('button', { name: /^Continue with/ })).toBeNull();
  const left = read({ ...withProviders, sign_in_providers: [GOOGLE] });
  await act(async () => shell.answerWaiting('GET /v1/capabilities', left));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Continue with GitHub' })).toBeNull());
  expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeDefined();
  expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2);
  await waitFor(() => expect(document.activeElement).toBe(emailField()));
});

test('sign_in_085_where_the_button_that_has_focus_goes_later_focus_is_on_the_first_empty_field', async () => {
  const signIn = (reads: Reply[]) => signInShown(undefined, reads);
  for (const [shown, fills, field] of [
    [signIn, [], emailField],
    [signIn, [emailField], passwordField],
    [createShown, [], nameField],
    [createShown, [nameField], emailField],
    [createShown, [nameField, emailField], passwordField],
  ] as const) {
    const { shell } = await shown([
      read(withProviders),
      read({ ...withProviders, sign_in_providers: [GOOGLE] }),
    ]);
    const pages = pagesOn(shell);
    shell.replies(THROUGH, { kind: 'answered', code: 'request.feature_disabled' });
    await providerPressed();
    await pages.came();
    await waitFor(() => expect(document.activeElement).toBe(continueButton()));
    for (const filled of fills) {
      await userEvent.type(filled(), 'x');
    }
    act(() => continueButton().focus());

    await act(async () => shell.send('feature_disabled', null));

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Continue with GitHub' })).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(field()));
  }
});

test('sign_in_085_the_line_under_the_buttons_stays_at_a_press_of_sign_in', async () => {
  const { shell, pages } = await pressed();
  await pages.failed('unanswered');
  await expectLine(DID_NOT_ANSWER);
  shell.replies('POST /v1/sessions', { kind: 'waits' });

  await signInAs(userEvent);
  expect(screen.getByText(DID_NOT_ANSWER[0])).toBeDefined();
  await act(async () => shell.answerWaiting('POST /v1/sessions', refusal(401, 'auth.invalid_credentials')));

  await screen.findByText('Wrong email or password. Check both and try again.');
  expect(screen.getByText(DID_NOT_ANSWER[0])).toBeDefined();
});

test('sign_in_085_where_the_provider_that_was_pressed_on_create_account_has_gone_focus_is_on_the_name', async () => {
  const { shell } = await createShown([
    read(withProviders),
    read({ ...withProviders, sign_in_providers: [GOOGLE] }),
  ]);
  const pages = pagesOn(shell);
  shell.replies(THROUGH, refusal(404, 'auth.provider_not_found'));
  await providerPressed();
  await pages.came();

  expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeDefined();
  await waitFor(() => expect(document.activeElement).toBe(nameField()));
});

test('sign_in_082_any_other_failure_shows_the_toast_that_names_the_provider_and_reads_no_capabilities', async () => {
  const gone = 'Nothing was changed. This is no longer available.';
  for (const [reply, line] of [
    [INTERNAL_ERROR, NOTHING_CHANGED],
    [refusal(401, 'auth.provider_code_rejected'), NOTHING_CHANGED],
    [refusal(409, 'auth.identity_in_use'), NOTHING_CHANGED],
    [refusal(429, 'request.rate_limited'), NOTHING_CHANGED],
    [{ kind: 'answered', code: 'request.feature_disabled' }, gone],
  ] as const) {
    const { shell } = await answeredWith(reply);

    await expectToastAndCloseIt(line);
    expectWorking(screen.getByRole('button', { name: 'Sign in' }), false);
    expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(1);
    undrawAndRemoveStandInShell();
  }
  await answeredWith({ kind: 'no_answer' });
  expect(await screen.findByText('No connection')).toBeDefined();
});

/** The line under Sign in's title after an address that an account uses. */
const IN_USE =
  'An account already uses the email address of your GitHub account. Sign in with its password, then connect GitHub under Security.';

test('sign_in_084_an_address_that_an_account_uses_has_sign_in_say_how_to_connect_the_provider', async () => {
  const { shell } = await createShown([read(withProviders)]);
  await userEvent.type(emailField(), EMAIL);
  const pages = pagesOn(shell);
  shell.replies(THROUGH, refusal(409, 'auth.email_in_use'));

  await providerPressed();
  await pages.came();

  const line = await screen.findByText(IN_USE);
  expect(line.getAttribute('role')).toBe('alert');
  expectRightUnder(line, screen.getByRole('heading', { name: 'Sign in' }));
  expect(emailField().value).toBe(EMAIL);
  await waitFor(() => expect(document.activeElement).toBe(passwordField()));
});

test('sign_in_084_the_line_takes_the_place_of_the_one_of_a_session_that_ended', async () => {
  const { shell } = await signInShown({ kind: 'ended' }, [read(withProviders)]);
  const pages = pagesOn(shell);
  shell.replies(THROUGH, refusal(409, 'auth.email_in_use'));
  expect(screen.getByText(SIGNED_OUT)).toBeDefined();

  await providerPressed();
  await pages.came();

  expect(await screen.findByText(IN_USE)).toBeDefined();
  expect(screen.queryByText(SIGNED_OUT)).toBeNull();
});

test('sign_in_084_the_line_stays_where_the_next_page_is_given_up_and_goes_with_another_screen', async () => {
  await answeredWith(refusal(409, 'auth.email_in_use'));
  await screen.findByText(IN_USE);

  await providerPressed();
  await userEvent.click(backLink());
  expect(screen.getByText(IN_USE)).toBeDefined();
  await userEvent.click(linkNamed('Create account'));
  await userEvent.click(linkNamed('Sign in'));

  await screen.findByRole('heading', { name: 'Sign in' });
  expect(screen.queryByText(IN_USE)).toBeNull();
});

/** Has the last page end unanswered, and waits for the line. */
async function lineShown(shell: StandInShell, pages: Pages): Promise<void> {
  await pages.failed('unanswered');
  await screen.findByText(DID_NOT_ANSWER[0]);
  expect(shell.inputsOf('give_up_provider')).toEqual([]);
}

test('sign_in_085_the_line_goes_at_the_next_press_and_as_another_screen_shows_and_so_does_the_focus', async () => {
  const { shell, pages } = await pressed();
  await lineShown(shell, pages);
  await userEvent.click(continueButton('Google'));
  await screen.findByText('Waiting for Google in your browser.');
  await pages.failed('refused');
  expect(screen.queryByText(DID_NOT_ANSWER[0])).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(continueButton('Google')));

  await userEvent.click(continueButton());
  await lineShown(shell, pages);
  await userEvent.click(linkNamed('Create account'));
  expect(await screen.findByRole('heading', { name: 'Create account' })).toBeDefined();
  expect(screen.queryByText(DID_NOT_ANSWER[0])).toBeNull();
  await userEvent.click(linkNamed('Sign in'));

  expect(screen.queryByText(DID_NOT_ANSWER[0])).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(emailField()));
});

test('sign_in_011_back_from_the_code_of_a_sign_in_through_a_provider_the_address_is_empty_with_focus', async () => {
  await answeredWith(challenged);
  await screen.findByRole('heading', { name: 'Two-step verification' });

  await userEvent.click(backLink());

  await screen.findByRole('heading', { name: 'Sign in' });
  expect(emailField().value).toBe('');
  await waitFor(() => expect(document.activeElement).toBe(emailField()));
});
