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
  tabTo,
  waitLine,
} from '../../tests/window/controls';
import { expectNoCopyAndNoCut } from '../../tests/window/copy';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  createShown,
  expectLinesKeptAtTyping,
  newPasswordField,
  resetShown,
} from '../../tests/window/new_account';
import { expectAccessible, expectRightUnder, toastOf, tooltip } from '../../tests/window/page';
import {
  CODE,
  challenged,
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
  SIGNED_OUT,
  signInAs,
  signInShown,
  twoStepShown,
  typeAndPress,
  UNAVAILABLE,
} from '../../tests/window/sign_in';
import { USER } from '../../tests/window/start';

/** Fails unless the form takes a press again, and holds what the person typed. */
function expectPressedAgain(password: string): void {
  expectWorking(screen.getByRole('button', { name: 'Sign in' }), false);
  expectWaiting(emailField(), false);
  expect(emailField().value).toBe(EMAIL);
  expect(passwordField().value).toBe(password);
}

test('sign_in_001_sign_in_shows_its_form_and_focus_starts_on_the_empty_email_field', async () => {
  await signInShown();

  expect(screen.getByRole('textbox', { name: 'Email' }).getAttribute('placeholder')).toBe('you@example.com');
  expect(passwordField().type).toBe('password');
  expect([emailField().autocomplete, passwordField().autocomplete]).toEqual(['email', 'current-password']);
  expect(screen.getByRole('button', { name: 'Show password' })).toBeDefined();
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeDefined();
  expect(screen.queryByText(SIGNED_OUT)).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(emailField()));
});

test('sign_in_001_where_the_email_address_is_filled_in_focus_starts_on_the_password', async () => {
  for (const press of [
    (link: HTMLElement) => userEvent.click(link),
    // A click that no pointer made, as a screen reader's.
    (link: HTMLElement) => act(async () => link.click()),
  ]) {
    await twoStepShown(userEvent);

    await press(screen.getByRole('link', { name: 'Back to sign in' }));

    expect(emailField().value).toBe(EMAIL);
    await waitFor(() => expect(document.activeElement).toBe(passwordField()));
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_002_show_password_shows_the_password_and_the_next_press_hides_it', async () => {
  const { root } = await signInShown();
  await userEvent.type(passwordField(), PASSWORD);
  const show = screen.getByRole('button', { name: 'Show password' });
  expect(show.getAttribute('aria-pressed')).toBe('false');

  await userEvent.click(show);
  expect(passwordField().type).toBe('text');
  expect(show.getAttribute('aria-pressed')).toBe('true');
  await expectAccessible(root);

  await userEvent.click(show);
  expect(passwordField().type).toBe('password');
  expect(show.getAttribute('aria-pressed')).toBe('false');
  expect(passwordField().value).toBe(PASSWORD);
});

test('sign_in_002_show_password_carries_a_tooltip_of_its_name_when_keyboard_focus_reaches_it', async () => {
  await signInShown();
  expect(tooltip()).toBeNull();

  await tabTo(screen.getByRole('button', { name: 'Show password' }));

  expect(tooltip()).toBe('Show password');
});

test('sign_in_002_the_password_field_gives_no_copy_and_no_cut_whether_it_shows_the_password_or_not', async () => {
  await signInShown();
  await userEvent.type(passwordField(), PASSWORD);

  for (const shows of [false, true]) {
    expectNoCopyAndNoCut(passwordField(), `shows ${shows}`);
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
  }
});

test('sign_in_002_a_password_that_the_person_chooses_gives_no_copy_and_no_cut_either', async () => {
  for (const [shown, field] of [
    [createShown, passwordField],
    [resetShown, newPasswordField],
  ] as const) {
    await shown();
    await userEvent.type(field(), PASSWORD);

    expectNoCopyAndNoCut(field(), shown.name);
  }
});

test('sign_in_003_sign_in_sends_the_email_as_its_field_holds_it_and_the_password_as_typed_by_a_press_and_by_enter', async () => {
  const { shell } = await signInShown();
  shell.replies('POST /v1/sessions', { kind: 'waits' });

  await signInAs(userEvent, ' a ');
  expect(shell.requestsOf('POST /v1/sessions')).toEqual([
    { operation: 'POST /v1/sessions', body: { email: EMAIL, password: ' a ' } },
  ]);

  const second = await signInShown();
  second.shell.replies('POST /v1/sessions', { kind: 'waits' });
  await userEvent.type(passwordField(), PASSWORD);
  await userEvent.type(emailField(), `${EMAIL}{Enter}`);
  expect(second.shell.requestsOf('POST /v1/sessions')).toEqual([
    { operation: 'POST /v1/sessions', body: { email: EMAIL, password: PASSWORD } },
  ]);

  const third = await signInShown();
  third.shell.replies('POST /v1/sessions', { kind: 'waits' });
  await userEvent.type(emailField(), `  ${EMAIL} `);
  await userEvent.type(passwordField(), `${PASSWORD}{Enter}`);
  expect(third.shell.requestsOf('POST /v1/sessions')).toEqual([
    { operation: 'POST /v1/sessions', body: { email: EMAIL, password: PASSWORD } },
  ]);
});

test('sign_in_003_the_screen_checks_nothing_first_and_sends_an_address_that_is_no_address_and_empty_fields', async () => {
  const { shell } = await signInShown();
  shell.replies('POST /v1/sessions', { kind: 'waits' });

  await userEvent.type(emailField(), 'owner');
  await typeAndPress(passwordField(), PASSWORD, () => screen.getByRole('button', { name: 'Sign in' }));
  expect(shell.requestsOf('POST /v1/sessions')).toEqual([
    { operation: 'POST /v1/sessions', body: { email: 'owner', password: PASSWORD } },
  ]);

  const second = await signInShown();
  second.shell.replies('POST /v1/sessions', { kind: 'waits' });
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(second.shell.requestsOf('POST /v1/sessions')).toEqual([
    { operation: 'POST /v1/sessions', body: { email: '', password: '' } },
  ]);
});

test('sign_in_003_while_the_sign_in_is_under_way_the_button_works_the_fields_wait_and_nothing_more_is_sent', async () => {
  const { shell } = await signInShown();
  shell.replies('POST /v1/sessions', { kind: 'waits' });

  await signInAs(userEvent);
  const working = screen.getByRole('button', { name: 'Signing in' });
  await expectNoPressTaken(userEvent.setup(), working, () => shell.requestsOf('POST /v1/sessions').length, 1);

  expectWorking(working, true);
  expectWaiting(emailField(), true);
  expectWaiting(passwordField(), true);
  expectDisabled(screen.getByRole('button', { name: 'Show password' }), true);
  expect(shell.requestsOf('POST /v1/sessions')).toHaveLength(1);
});

test('sign_in_004_the_session_that_the_api_answered_is_the_one_that_the_window_holds', async () => {
  const { shell } = await signInShown();
  shell.replies('POST /v1/sessions', created);

  await signInAs(userEvent);

  expect(await screen.findByText(`Signed in as ${USER}`)).toBeDefined();
  expect(screen.queryByRole('heading', { name: 'Sign in' })).toBeNull();
});

test('sign_in_004_a_challenge_shows_the_two_step_code_and_an_answer_of_200_with_none_shows_that_the_sign_in_failed', async () => {
  const { shell } = await signInShown();
  shell.replies('POST /v1/sessions', {
    kind: 'success',
    status: 200,
    body: { expires_at: '2026-12-11T10:05:00Z' },
  });

  await signInAs(userEvent);
  expect(within(toastOf("Couldn't sign in")).getByText('Nothing was changed. Try again.')).toBeDefined();
  expectPressedAgain(PASSWORD);

  shell.replies('POST /v1/sessions', challenged);
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('heading', { name: 'Two-step verification' })).toBeDefined();
});

test('sign_in_005_a_wrong_email_or_password_marks_both_fields_says_so_under_the_password_and_moves_focus_to_the_email', async () => {
  const { shell } = await signInShown();
  shell.replies('POST /v1/sessions', refusal(401, 'auth.invalid_credentials'));

  await signInAs(userEvent);

  expect((await screen.findByRole('alert')).textContent).toBe(
    'Wrong email or password. Check both and try again.',
  );
  expectRightUnder(screen.getByRole('alert'), passwordRow());
  expect(emailField().getAttribute('aria-invalid')).toBe('true');
  expect(passwordField().getAttribute('aria-invalid')).toBe('true');
  expect(emailField().value).toBe(EMAIL);
  expect(passwordField().value).toBe('');
  await waitFor(() => expect(document.activeElement).toBe(emailField()));
});

/** The line of a field that the API refused, by the field's pointer, and the row of the field, which it stands under. */
const UNDER = {
  '/email': ['Enter a valid email address.', emailField],
  '/password': ['Enter your password.', () => passwordRow()],
} as const;

/** A field of the form, by its pointer. */
type Field = keyof typeof UNDER;

test('sign_in_005_each_field_that_the_api_refused_says_so_beside_it_the_password_is_emptied_and_focus_goes_to_the_first', async () => {
  const { shell, root } = await signInShown();
  const refused: { fields: Field[]; lines: string[]; first: () => HTMLInputElement }[] = [
    { fields: ['/password'], lines: ['Enter your password.'], first: passwordField },
    { fields: ['/email'], lines: ['Enter a valid email address.'], first: emailField },
    {
      fields: ['/password', '/email'],
      lines: ['Enter a valid email address.', 'Enter your password.'],
      first: emailField,
    },
  ];
  shell.replies('POST /v1/sessions', ...refused.map(({ fields }) => fieldErrors(...fields)), {
    kind: 'waits',
  });

  await signInAs(userEvent);
  for (const { fields, lines, first } of refused) {
    const alerts = (await screen.findAllByRole('alert')).map((alert) => alert.textContent);
    expect(alerts, fields.join()).toEqual(lines);
    for (const field of fields) {
      const [line, row] = UNDER[field];
      expectRightUnder(screen.getByText(line), row());
    }
    const marked = (name: Field) => (fields.includes(name) ? 'true' : null);
    expect(emailField().getAttribute('aria-invalid')).toBe(marked('/email'));
    expect(passwordField().getAttribute('aria-invalid')).toBe(marked('/password'));
    expect(emailField().value).toBe(EMAIL);
    expect(passwordField().value).toBe('');
    await waitFor(() => expect(document.activeElement).toBe(first()));
    await expectAccessible(root);

    await typeAndPress(passwordField(), PASSWORD, () => screen.getByRole('button', { name: 'Sign in' }));
  }
});

test('sign_in_005_the_next_sign_in_clears_what_the_api_refused', async () => {
  for (const refused of [refusal(401, 'auth.invalid_credentials'), fieldErrors('/password', '/email')]) {
    const { shell } = await signInShown();
    shell.replies('POST /v1/sessions', refused, { kind: 'waits' });
    await signInAs(userEvent);
    await screen.findAllByRole('alert');
    await expectLinesKeptAtTyping(emailField(), passwordField());

    await typeAndPress(passwordField(), PASSWORD, () => screen.getByRole('button', { name: 'Sign in' }));

    expect(screen.queryByRole('alert')).toBeNull();
    expect(emailField().getAttribute('aria-invalid')).toBeNull();
    expect(passwordField().getAttribute('aria-invalid')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_006_too_many_tries_says_when_under_the_button_which_waits_until_then', async () => {
  const person = personWithClock();
  const { shell, root } = await signInShown();
  shell.replies('POST /v1/sessions', { kind: 'waits' });

  await signInAs(person);
  await act(async () => shell.answerWaiting('POST /v1/sessions', TOO_MANY));
  const button = screen.getByRole('button', { name: 'Sign in' });
  expect(waitLine().textContent).toBe('Too many tries. Try again in 12 minutes.');
  expectRightUnder(waitLine(), button);
  expectWaiting(button, true);
  expect(passwordField().value).toBe('');
  await expectAccessible(root);
  const signIns = () => shell.requestsOf('POST /v1/sessions').length;
  await expectNoPressTaken(person, button, signIns, 1);

  await person.type(passwordField(), PASSWORD);
  moveClock(719_999);
  expect(waitLine().textContent).toBe('Too many tries. Try again in 1 minute.');
  expectWaiting(button, true);
  await person.keyboard('{Enter}');
  expect(shell.requestsOf('POST /v1/sessions')).toHaveLength(1);
  await expectNoPressTaken(person, button, signIns, 1);

  moveClock(1);
  expectNoWaitLine();
  await person.click(button);
  expect(shell.requestsOf('POST /v1/sessions')).toHaveLength(2);

  await act(async () => shell.answerWaiting('POST /v1/sessions', UNAVAILABLE));
  expectNoWaitLine();
  expectWaiting(button, false);
  expect(passwordField().value).toBe(PASSWORD);
});

test('sign_in_007_another_refusal_shows_the_toast_that_names_the_sign_in_with_its_trace_reference', async () => {
  const { shell } = await signInShown();
  shell.replies('POST /v1/sessions', INTERNAL_ERROR);

  await signInAs(userEvent);

  expect(within(toastOf("Couldn't sign in")).getByText(NOTHING_CHANGED)).toBeDefined();
  expectPressedAgain(PASSWORD);
});

test('sign_in_007_too_many_tries_with_no_time_fields_that_the_form_doesnt_hold_and_field_errors_of_another_code_show_the_toast', async () => {
  const { shell } = await signInShown();
  shell.replies(
    'POST /v1/sessions',
    refusal(429, 'request.rate_limited'),
    fieldErrors('/device_name'),
    // TEST-04's exception: field errors of a refusal of another code than `request.invalid_fields`.
    fieldErrorsOfAnotherCode('/email', '/password'),
  );

  await signInAs(userEvent);
  expect(within(screen.getByRole('region')).getAllByText("Couldn't sign in")).toHaveLength(1);
  expectNoWaitLine();
  expectPressedAgain(PASSWORD);

  for (const count of [2, 3]) {
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(within(screen.getByRole('region')).getAllByText("Couldn't sign in")).toHaveLength(count);
    expect(emailField().getAttribute('aria-invalid')).toBeNull();
    expect(passwordField().getAttribute('aria-invalid')).toBeNull();
  }
});

test('sign_in_007_a_sign_in_that_got_no_answer_shows_the_toast_that_says_there_is_no_connection', async () => {
  const { shell } = await signInShown();
  shell.replies('POST /v1/sessions', { kind: 'no_answer' });

  await signInAs(userEvent);

  expect(within(screen.getByRole('region')).getByText('No connection')).toBeDefined();
  expectPressedAgain(PASSWORD);
});

test('sign_in_014_a_session_that_ended_has_sign_in_say_so_under_its_title_until_the_person_signs_in', async () => {
  const { shell, root } = await signInShown({ kind: 'ended' });
  expect(screen.getByRole('alert').textContent).toBe(SIGNED_OUT);
  expectRightUnder(screen.getByRole('alert'), screen.getByRole('heading', { name: 'Sign in' }));
  await expectAccessible(root);
  shell.replies('POST /v1/sessions', refusal(401, 'auth.invalid_credentials'), created);

  await signInAs(userEvent);
  await screen.findByText('Wrong email or password. Check both and try again.');
  expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual([
    SIGNED_OUT,
    'Wrong email or password. Check both and try again.',
  ]);

  await typeAndPress(passwordField(), PASSWORD, () => screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByText(`Signed in as ${USER}`)).toBeDefined();
  expect(screen.queryByText(SIGNED_OUT)).toBeNull();
});

test('sign_in_014_the_line_of_a_session_that_ended_stands_there_again_after_another_screen', async () => {
  await signInShown({ kind: 'ended' });

  await userEvent.click(screen.getByRole('link', { name: 'Create account' }));
  await screen.findByRole('heading', { name: 'Create account' });
  expect(screen.queryByText(SIGNED_OUT)).toBeNull();
  await userEvent.click(screen.getByRole('link', { name: 'Sign in' }));

  expect((await screen.findByRole('alert')).textContent).toBe(SIGNED_OUT);
});

test('sign_in_014_the_line_of_a_challenge_that_ran_out_takes_the_place_of_the_one_of_a_session_that_ended', async () => {
  const { shell } = await twoStepShown(userEvent, { kind: 'ended' });
  shell.replies('POST /v1/sessions/second-factor', refusal(401, 'auth.invalid_challenge'));

  await userEvent.keyboard(`${CODE}{Enter}`);

  expect((await screen.findByRole('alert')).textContent).toBe(
    'The code took too long. Sign in again to carry on.',
  );
  expectRightUnder(screen.getByRole('alert'), screen.getByRole('heading', { name: 'Sign in' }));
  expect(screen.queryByText(SIGNED_OUT)).toBeNull();

  await userEvent.click(screen.getByRole('link', { name: 'Create account' }));
  await userEvent.click(screen.getByRole('link', { name: 'Sign in' }));
  expect((await screen.findByRole('alert')).textContent).toBe(SIGNED_OUT);
});
