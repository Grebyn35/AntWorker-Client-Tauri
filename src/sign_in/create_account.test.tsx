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
import { settled } from '../../tests/window/draw';
import {
  createAs,
  createButton,
  createShown,
  expectFieldRefused,
  expectLinesKeptAtTyping,
  expectLinksDisabled,
  expectToWaitTwelveMinutes,
  linkNamed,
  NAME,
  nameField,
  REGISTER,
  readTermsOf,
} from '../../tests/window/new_account';
import { expectAccessible, expectInOrder, expectRightUnder, toastOf } from '../../tests/window/page';
import {
  created,
  EMAIL,
  emailField,
  fieldErrors,
  fieldErrorsOfAnotherCode,
  NOTHING_CHANGED,
  PASSWORD,
  passwordField,
  passwordRow,
  refusal,
  signInShown,
} from '../../tests/window/sign_in';
import { emailOff, newSession, read, TERMS_VERSION, USER, withTerms } from '../../tests/window/start';

/** The line under the form that says that creating the account accepts the terms, and the one once they changed. */
const ACCEPTS = 'By creating an account you accept the Terms of Service.';
const CHANGED =
  'The Terms of Service changed while this form was open. Creating the account accepts the new version.';

/** The paragraph that says `words`, a link's among them. */
const lineOf = (words: string) =>
  screen.getByText((_, element) => element?.tagName === 'P' && element.textContent === words);

/** What the form sends of what {@link createAs} types, with `more`. */
const requestOf = (more = {}) => ({
  operation: REGISTER,
  body: { name: NAME, email: EMAIL, password: PASSWORD, ...more },
});

test('sign_in_061_create_account_shows_its_form_and_focus_starts_on_the_name', async () => {
  const { root } = await createShown();

  expect(nameField().placeholder).toBe('Ada Lovelace');
  expect(emailField().placeholder).toBe('you@example.com');
  expect(passwordField().type).toBe('password');
  expectRightUnder(screen.getByText('At least 8 characters.'), passwordRow());
  expect(screen.getByRole('button', { name: 'Show password' })).toBeDefined();
  expectInOrder(nameField(), emailField(), passwordField(), createButton(), linkNamed('Sign in'));
  expect(lineOf('Already have an account? Sign in')).toBeDefined();
  expect(screen.queryByText(/Terms of Service/)).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(nameField()));
  await expectAccessible(root);
});

test('sign_in_061_the_fields_say_what_they_take_of_the_person', async () => {
  await createShown();

  expect(nameField().autocomplete).toBe('name');
  expect(emailField().autocomplete).toBe('email');
  expect(passwordField().autocomplete).toBe('new-password');
});

test('sign_in_061_while_the_capabilities_name_terms_a_line_under_the_button_says_so_whose_link_opens_them', async () => {
  const { shell, root } = await createShown([read(withTerms)]);
  shell.answer('open_terms', () => null);

  expectInOrder(createButton(), lineOf(ACCEPTS), linkNamed('Sign in'));
  expect(lineOf(ACCEPTS).getAttribute('role')).toBeNull();
  await expectAccessible(root);
  await userEvent.click(linkNamed('Terms of Service'));

  expect(shell.inputsOf('open_terms')).toEqual([{}]);
});

test('sign_in_061_terms_that_dont_open_show_the_toast_that_names_them', async () => {
  const { shell } = await createShown([read(withTerms)]);
  shell.answer('open_terms', () => Promise.reject('not_opened'));

  await userEvent.click(linkNamed('Terms of Service'));

  const toast = await waitFor(() => toastOf("Couldn't open the Terms of Service"));
  expect(within(toast).getByText('Nothing was changed. Try again.')).toBeDefined();
});

test('sign_in_061_sign_in_goes_back_with_the_address_that_the_field_held', async () => {
  await createShown();
  await userEvent.type(emailField(), EMAIL);

  await userEvent.click(linkNamed('Sign in'));

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
  expect(emailField().value).toBe(EMAIL);
  await waitFor(() => expect(document.activeElement).toBe(passwordField()));
});

test('sign_in_062_create_account_sends_what_the_fields_hold_by_a_press_and_by_enter_and_checks_nothing_first', async () => {
  const { shell } = await createShown();
  shell.replies(REGISTER, { kind: 'waits' });
  await createAs();
  expect(shell.requestsOf(REGISTER)).toEqual([requestOf()]);

  const second = await createShown();
  second.shell.replies(REGISTER, { kind: 'waits' });
  await userEvent.type(nameField(), ' O ');
  await userEvent.type(emailField(), 'owner');
  await userEvent.type(passwordField(), ' a {Enter}');
  expect(second.shell.requestsOf(REGISTER)).toEqual([
    { operation: REGISTER, body: { name: ' O ', email: 'owner', password: ' a ' } },
  ]);

  const third = await createShown();
  third.shell.replies(REGISTER, { kind: 'waits' });
  await userEvent.click(createButton());
  expect(third.shell.requestsOf(REGISTER)).toEqual([
    { operation: REGISTER, body: { name: '', email: '', password: '' } },
  ]);
});

test('sign_in_062_while_the_capabilities_name_terms_the_request_holds_their_version', async () => {
  const { shell } = await createShown([read(withTerms)]);
  shell.replies(REGISTER, { kind: 'waits' });

  await createAs();

  expect(shell.requestsOf(REGISTER)).toEqual([requestOf({ terms_version: TERMS_VERSION })]);
});

test('sign_in_062_while_the_request_is_under_way_the_button_works_and_nothing_else_takes_a_press_or_a_letter', async () => {
  const { shell } = await createShown([read(withTerms)]);
  shell.replies(REGISTER, { kind: 'waits' });

  await createAs();
  const working = screen.getByRole('button', { name: 'Creating account' });
  await expectNoPressTaken(userEvent.setup(), working, () => shell.requestsOf(REGISTER).length, 1);

  expectWorking(working, true);
  for (const field of [nameField(), emailField(), passwordField()]) {
    expectWaiting(field, true);
  }
  expectDisabled(screen.getByRole('button', { name: 'Show password' }), true);
  expectLinksDisabled(true);
});

test('sign_in_063_the_session_that_the_api_answered_is_the_one_that_the_window_holds', async () => {
  const { shell } = await createShown();
  shell.replies(REGISTER, created);

  await createAs();

  expect(await screen.findByText(`Signed in as ${USER}`)).toBeDefined();
});

/** The answer of 201 that begins a session whose account owes the proof of {@link EMAIL}. */
const owing = {
  ...created,
  body: { ...newSession, email_to_verify: EMAIL, email_verification_required: true },
} as const;

test('sign_in_063_verify_your_email_says_that_the_registration_sent_a_code_and_after_a_sign_in_that_one_is_to_be_sent', async () => {
  const { shell } = await createShown();
  shell.replies(REGISTER, owing);
  await createAs();
  await screen.findByRole('heading', { name: 'Verify your email' });
  expect(screen.getByText(`A 6-digit code was sent to ${EMAIL}. It lasts 10 minutes.`)).toBeDefined();

  const other = { ...owing, body: { ...owing.body, id: '1f2e3d4c-5b6a-4798-8a9b-0c1d2e3f4a5b' } };
  const second = await signInShown();
  second.shell.replies('POST /v1/sessions', other);
  await userEvent.type(emailField(), EMAIL);
  await userEvent.type(passwordField(), `${PASSWORD}{Enter}`);
  await screen.findByRole('heading', { name: 'Verify your email' });
  expect(
    screen.getByText(`Send a 6-digit code to ${EMAIL}, then enter it here. A code lasts 10 minutes.`),
  ).toBeDefined();
});

test('sign_in_063_the_line_says_so_also_where_the_session_was_read_again_before_the_screen_showed', async () => {
  const { shell } = await createShown([read(emailOff), { kind: 'waits' }]);
  shell.replies(REGISTER, owing);
  await createAs();
  // The capabilities have `email` off, so they are read again (STARTUP-028) before Verify your email shows.
  await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2));
  shell.sessions({ kind: 'signed_in', session: structuredClone(owing.body) });
  await act(async () => shell.send('step_owed', null));
  await settled();
  expect(screen.queryByRole('heading', { name: 'Verify your email' })).toBeNull();

  await act(async () => shell.answerWaiting('GET /v1/capabilities', read()));

  await screen.findByRole('heading', { name: 'Verify your email' });
  expect(screen.getByText(`A 6-digit code was sent to ${EMAIL}. It lasts 10 minutes.`)).toBeDefined();
});

test('sign_in_063_a_registration_that_owed_no_proof_sent_no_code_also_where_the_session_owes_one_later', async () => {
  const { shell } = await createShown([read(emailOff), read()]);
  shell.replies(REGISTER, created);
  await createAs();
  await screen.findByText(`Signed in as ${USER}`);
  shell.sessions({ kind: 'signed_in', session: owing.body });

  await act(async () => shell.send('step_owed', null));

  await screen.findByRole('heading', { name: 'Verify your email' });
  expect(
    screen.getByText(`Send a 6-digit code to ${EMAIL}, then enter it here. A code lasts 10 minutes.`),
  ).toBeDefined();
});

/** The line of each field that the API refused, and the field. */
const IN_USE = 'An account already uses this address. Sign in instead.';
const GUESSED = 'This password is too easy to guess. Choose another.';

test('sign_in_064_an_address_in_use_says_so_under_its_field_and_the_next_press_takes_that_away', async () => {
  const { shell, root } = await createShown();
  shell.replies(REGISTER, refusal(409, 'auth.email_in_use'), { kind: 'waits' });

  await createAs();

  await expectFieldRefused(emailField, IN_USE);
  expect(screen.getAllByRole('alert')).toHaveLength(1);
  expect([nameField().value, emailField().value, passwordField().value]).toEqual([NAME, EMAIL, PASSWORD]);
  await expectAccessible(root);

  await expectLinesKeptAtTyping(nameField(), emailField(), passwordField());
  await userEvent.click(createButton());
  expect(screen.queryByRole('alert')).toBeNull();
  expect(emailField().getAttribute('aria-invalid')).toBeNull();
});

test('sign_in_064_each_field_that_the_field_errors_name_says_so_and_focus_goes_to_the_first', async () => {
  const { shell } = await createShown();
  const lines = {
    '/name': ['Enter a name of 1 to 100 characters.', nameField],
    '/email': ['Enter a valid email address.', emailField],
    '/password': [GUESSED, passwordField],
  } as const;
  const cases = [
    ['/password'],
    ['/email'],
    ['/name'],
    ['/password', '/email'],
    ['/password', '/name'],
    ['/email', '/name'],
  ] as const;
  shell.replies(REGISTER, ...cases.map((fields) => fieldErrors(...fields)));
  await createAs();

  for (const [at, fields] of cases.entries()) {
    await waitFor(() => expect(shell.requestsOf(REGISTER)).toHaveLength(at + 1));
    const [line, first] = lines[fields[fields.length - 1] as keyof typeof lines];
    await expectFieldRefused(first, line);
    expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual(
      Object.entries(lines)
        .filter(([field]) => (fields as readonly string[]).includes(field))
        .map(([, [words]]) => words),
    );
    await userEvent.click(createButton());
  }
});

test('sign_in_064_a_refused_password_says_what_is_wrong_by_how_long_it_is_in_the_place_of_its_line', async () => {
  for (const [password, line] of [
    ['1234567', 'At least 8 characters.'],
    ['12345678', GUESSED],
    ['🙂'.repeat(7), 'At least 8 characters.'],
    ['x'.repeat(128), GUESSED],
    ['x'.repeat(129), 'At most 128 characters.'],
  ] as const) {
    const { shell } = await createShown();
    shell.replies(REGISTER, fieldErrors('/password'));

    await createAs(userEvent, password);

    await expectFieldRefused(passwordField, line);
    expect(screen.queryAllByText('At least 8 characters.'), line).toHaveLength(
      line.startsWith('At l') ? 1 : 0,
    );
    expect(passwordField().value).toBe(password);
  }
});

test('sign_in_065_terms_that_changed_are_read_again_said_in_their_line_and_accepted_by_the_next_press', async () => {
  const { shell, root } = await createShown([read(withTerms), { kind: 'waits' }]);
  shell.replies(REGISTER, refusal(409, 'auth.terms_version_not_current'), { kind: 'waits' });

  await createAs();
  await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2));
  expectWorking(screen.getByRole('button', { name: 'Creating account' }), true);
  expect(lineOf(ACCEPTS)).toBeDefined();
  await act(async () => shell.answerWaiting('GET /v1/capabilities', readTermsOf('2027-01-15')));

  expectWorking(createButton(), false);
  expect(lineOf(CHANGED).getAttribute('role')).toBe('status');
  expect(screen.queryByRole('region')).toBeNull();
  await expectAccessible(root);
  await userEvent.click(createButton());
  expect(shell.requestsOf(REGISTER)[1]).toEqual(requestOf({ terms_version: '2027-01-15' }));
});

test('sign_in_065_where_the_capabilities_cant_be_read_again_the_button_takes_a_press_all_the_same', async () => {
  const { shell } = await createShown([read(withTerms), { kind: 'no_answer' }]);
  shell.replies(REGISTER, refusal(409, 'auth.terms_version_not_current'), { kind: 'waits' });

  await createAs();
  await screen.findByRole('button', { name: 'Create account' });
  await userEvent.click(createButton());

  expect(shell.requestsOf(REGISTER)).toHaveLength(2);
});

test('sign_in_066_too_many_tries_has_the_button_wait_for_that_address_alone_also_after_another_screen', async () => {
  const { shell } = await createShown();
  const person = personWithClock();
  shell.replies(REGISTER, { kind: 'waits' });
  await createAs(person);
  await act(async () => shell.answerWaiting(REGISTER, TOO_MANY));

  expectToWaitTwelveMinutes(createButton());
  expect(passwordField().value).toBe(PASSWORD);
  await expectNoPressTaken(person, createButton(), () => shell.requestsOf(REGISTER).length, 1);

  await person.type(emailField(), 'x');
  expectNoWaitLine();
  expectWaiting(createButton(), false);
  await person.type(emailField(), '{Backspace}');
  expectToWaitTwelveMinutes(createButton());

  await person.click(linkNamed('Sign in'));
  expectNoWaitLine();
  await person.click(linkNamed('Create account'));
  expectToWaitTwelveMinutes(createButton());

  moveClock(720_000);
  expectNoWaitLine();
  expectWaiting(createButton(), false);
});

test('sign_in_066_any_other_failure_shows_the_toast_that_names_the_account_and_the_form_keeps_what_was_typed', async () => {
  const { shell } = await createShown();
  shell.replies(
    REGISTER,
    INTERNAL_ERROR,
    refusal(429, 'request.rate_limited'),
    fieldErrors('/device_name'),
    // TEST-04's exception: field errors of a refusal of another code than `request.invalid_fields`.
    fieldErrorsOfAnotherCode('/name', '/email', '/password'),
  );
  await createAs();
  expect(within(toastOf("Couldn't create the account")).getByText(NOTHING_CHANGED)).toBeDefined();

  for (const count of [2, 3, 4]) {
    await userEvent.click(createButton());
    expect(within(screen.getByRole('region')).getAllByText("Couldn't create the account")).toHaveLength(
      count,
    );
    expect(screen.queryByRole('alert', { hidden: false })?.textContent ?? '').not.toContain('Enter');
  }
  expect([nameField().value, emailField().value, passwordField().value]).toEqual([NAME, EMAIL, PASSWORD]);
  expectWorking(createButton(), false);

  shell.replies(REGISTER, { kind: 'no_answer' });
  await userEvent.click(createButton());
  expect(within(screen.getByRole('region')).getByText('No connection')).toBeDefined();
});
