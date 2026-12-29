import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { expectDisabled, expectWaiting, expectWorking } from '../../tests/window/controls';
import {
  ASK_FOR_A_CODE,
  expectFieldRefused,
  expectLinksDisabled,
  IS_RESET,
  linkNamed,
  NEW_PASSWORD,
  newPasswordField,
  RESET,
  RESET_CODE,
  readTermsOf,
  resetAs,
  resetButton,
  resetCodeField,
  resetShown,
} from '../../tests/window/new_account';
import { expectAccessible, expectInOrder } from '../../tests/window/page';
import { CODE, EMAIL, fieldErrors, RECOVERY, refusal } from '../../tests/window/sign_in';
import { read, withTerms } from '../../tests/window/start';
import { labeledInput } from '../../tests/window/typing';

/** The refusals of a reset that needs a second factor, and of one that is not right. */
const MISSING = refusal(401, 'auth.second_factor_missing');
const INVALID = refusal(401, 'auth.invalid_second_factor');

/** The lines of a wrong code of the authenticator app, and of a wrong recovery code. */
const WRONG_APP = 'That code is not right. Enter the one your app shows now.';
const WRONG_RECOVERY = 'That code is not right, or it was used before. Enter another of your recovery codes.';

const appField = () => labeledInput('Authenticator code');
const recoveryField = () => labeledInput('Recovery code');

/** What the screen sends of what it asked for first, with `more`. */
const requestOf = (more = {}) => ({
  operation: RESET,
  body: { email: EMAIL, code: RESET_CODE, password: NEW_PASSWORD, ...more },
});

test('sign_in_073_a_missing_second_factor_shows_its_field_which_takes_focus_and_whose_code_goes_with_the_rest', async () => {
  const { shell, root } = await resetShown();
  shell.replies(RESET, MISSING, IS_RESET);
  expect(screen.queryByLabelText('Authenticator code')).toBeNull();

  await resetAs();

  await waitFor(() => expect(document.activeElement).toBe(appField()));
  expect(appField().placeholder).toBe('6 digits');
  expect(appField().autocomplete).toBe('one-time-code');
  expectInOrder(
    newPasswordField(),
    appField(),
    screen.getByText('This account has two-step verification.'),
    linkNamed('Use a recovery code'),
    resetButton(),
  );
  expect(screen.queryByRole('alert')).toBeNull();
  expect([resetCodeField().value, newPasswordField().value]).toEqual([RESET_CODE, NEW_PASSWORD]);
  await expectAccessible(root);
  await userEvent.keyboard(` ${CODE} {Enter}`);

  expect(shell.requestsOf(RESET)[1]).toEqual(requestOf({ second_factor_code: ` ${CODE} ` }));
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
});

test('sign_in_073_a_recovery_code_goes_in_the_app_s_place_and_each_link_empties_the_field_and_gives_it_focus', async () => {
  const { shell } = await resetShown();
  shell.replies(RESET, MISSING, { kind: 'waits' });
  await resetAs();
  await waitFor(() => expect(document.activeElement).toBe(appField()));
  await userEvent.keyboard('12');

  await userEvent.click(linkNamed('Use a recovery code'));
  await waitFor(() => expect(document.activeElement).toBe(recoveryField()));
  expect([recoveryField().value, screen.queryByLabelText('Authenticator code')]).toEqual(['', null]);
  await userEvent.click(linkNamed('Use the authenticator app'));
  await waitFor(() => expect(document.activeElement).toBe(appField()));
  expect(appField().value).toBe('');

  await userEvent.click(linkNamed('Use a recovery code'));
  await waitFor(() => expect(document.activeElement).toBe(recoveryField()));
  await userEvent.keyboard(` ${RECOVERY} {Enter}`);
  expect(shell.requestsOf(RESET)[1]).toEqual(requestOf({ recovery_code: ` ${RECOVERY} ` }));
  expect(linkNamed('Use the authenticator app').getAttribute('aria-disabled')).toBe('true');
  expectWaiting(recoveryField(), true);
});

test('sign_in_073_the_field_of_the_code_stays_and_keeps_what_was_typed_where_the_api_refuses_another_field', async () => {
  const { shell } = await resetShown();
  shell.replies(RESET, MISSING, refusal(401, 'auth.invalid_reset_code'), { kind: 'waits' });
  await resetAs();
  await waitFor(() => expect(document.activeElement).toBe(appField()));

  await userEvent.keyboard(`${CODE}{Enter}`);
  await expectFieldRefused(resetCodeField, 'This code is wrong or has expired. Check it, or send another.');
  expect(appField().value).toBe(CODE);

  await userEvent.click(resetButton());
  expectWaiting(appField(), true);
});

test('sign_in_073_a_wrong_code_of_either_kind_is_emptied_marked_and_said_and_the_next_press_takes_that_away', async () => {
  const { shell } = await resetShown();
  shell.replies(RESET, MISSING, INVALID, fieldErrors('/second_factor_code'), { kind: 'waits' });
  await resetAs();
  await waitFor(() => expect(document.activeElement).toBe(appField()));

  for (const press of [1, 2]) {
    await userEvent.keyboard(`${CODE}{Enter}`);
    await waitFor(() => expect(shell.requestsOf(RESET)).toHaveLength(press + 1));
    await expectFieldRefused(appField, WRONG_APP);
    expect(appField().value).toBe('');
    expect(screen.queryByText('This account has two-step verification.')).toBeNull();
  }
  await userEvent.click(linkNamed('Use a recovery code'));
  expect(screen.queryByRole('alert')).toBeNull();

  shell.replies(RESET, INVALID, fieldErrors('/recovery_code'), { kind: 'waits' });
  for (const _ of [1, 2]) {
    await waitFor(() => expect(document.activeElement).toBe(recoveryField()));
    await userEvent.keyboard(`${RECOVERY}{Enter}`);
    await expectFieldRefused(recoveryField, WRONG_RECOVERY);
    expect(recoveryField().value).toBe('');
  }
  await userEvent.keyboard('{Enter}');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.queryByLabelText('Authenticator code')).toBeNull();
});

test('sign_in_073_a_code_that_is_refused_with_another_field_is_marked_too_and_focus_goes_to_the_first', async () => {
  for (const [refused, field, line] of [
    ['/password', newPasswordField, 'This password is too easy to guess. Choose another.'],
    ['/code', resetCodeField, 'This code is wrong or has expired. Check it, or send another.'],
  ] as const) {
    const { shell } = await resetShown();
    shell.replies(RESET, MISSING, fieldErrors('/second_factor_code', refused));
    await resetAs();
    await waitFor(() => expect(document.activeElement).toBe(appField()));

    await userEvent.keyboard(`${CODE}{Enter}`);

    await expectFieldRefused(field, line);
    expect(screen.getByText(WRONG_APP).getAttribute('role')).toBe('alert');
    expect(appField().value).toBe('');
  }
});

test('sign_in_073_a_wrong_second_factor_where_no_field_showed_shows_the_app_s_field_so', async () => {
  const { shell } = await resetShown();
  shell.replies(RESET, INVALID);

  await resetAs();

  await expectFieldRefused(appField, WRONG_APP);
});

test('sign_in_073_field_errors_of_the_code_that_doesnt_show_are_a_failure_with_nothing_to_fix', async () => {
  const { shell } = await resetShown();
  shell.replies(RESET, fieldErrors('/second_factor_code'), MISSING, fieldErrors('/recovery_code'));

  await resetAs();
  await userEvent.click(resetButton());
  await waitFor(() => expect(document.activeElement).toBe(appField()));
  await userEvent.keyboard(`${CODE}{Enter}`);

  const region = await screen.findByRole('region');
  await waitFor(() => expect(within(region).getAllByText("Couldn't reset the password")).toHaveLength(2));
  expect(appField().getAttribute('aria-invalid')).toBeNull();
  expect(appField().value).toBe(CODE);
});

test('sign_in_074_the_terms_are_accepted_once_the_api_asks_for_them_by_the_line_that_then_shows', async () => {
  const { shell, root } = await resetShown([read(withTerms), { kind: 'waits' }]);
  shell.answer('open_terms', () => null);
  shell.replies(RESET, refusal(409, 'auth.terms_version_not_current'), { kind: 'waits' });

  await resetAs();
  expect(shell.requestsOf(RESET)).toEqual([requestOf()]);
  await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2));
  expectWorking(resetButton(), true);
  expect(screen.queryByText(/Terms of Service/)).toBeNull();
  await act(async () => shell.answerWaiting('GET /v1/capabilities', readTermsOf('2027-01-15')));

  expectWorking(resetButton(), false);
  const line = screen.getByText(/^By setting this password you accept the/);
  expect(line.textContent).toBe('By setting this password you accept the Terms of Service.');
  expect(line.getAttribute('role')).toBe('status');
  expectInOrder(newPasswordField(), line, resetButton());
  await expectAccessible(root);
  await userEvent.click(linkNamed('Terms of Service'));
  expect(shell.inputsOf('open_terms')).toEqual([{}]);

  await userEvent.click(resetButton());
  expect(shell.requestsOf(RESET)[1]).toEqual(requestOf({ terms_version: '2027-01-15' }));
  expectLinksDisabled(true);
});

test('sign_in_074_where_the_capabilities_name_no_terms_any_more_no_line_shows_and_none_is_accepted', async () => {
  const { shell } = await resetShown([read(withTerms), read()]);
  shell.replies(RESET, refusal(409, 'auth.terms_version_not_current'), { kind: 'waits' });

  await resetAs();
  await waitFor(() => expectWorking(resetButton(), false));
  await userEvent.click(resetButton());

  expect(screen.queryByText(/Terms of Service/)).toBeNull();
  expect(shell.requestsOf(RESET)[1]).toEqual(requestOf());
});

test('sign_in_075_while_another_code_is_sent_the_field_of_the_second_factor_waits_and_every_other_link_is_disabled', async () => {
  const { shell } = await resetShown([read(withTerms), read(withTerms)]);
  shell.replies(RESET, MISSING, refusal(409, 'auth.terms_version_not_current'));
  await resetAs();
  await waitFor(() => expect(document.activeElement).toBe(appField()));
  await userEvent.keyboard(`${CODE}{Enter}`);
  await screen.findByRole('link', { name: 'Terms of Service' });
  shell.replies(ASK_FOR_A_CODE, { kind: 'waits' });

  await userEvent.click(linkNamed('Send another code'));

  expectWaiting(appField(), true);
  for (const name of ['Use a recovery code', 'Terms of Service', 'Back to sign in']) {
    expectDisabled(linkNamed(name), true);
  }
});
