import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { failuresOfEachKind, INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { confirms, line, sends, sendsAnother } from '../../tests/window/change_email';
import { expectDisabled, focusComesBackTo } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectRightUnder, toastOf } from '../../tests/window/page';
import {
  addressTyped,
  button,
  CODE_SENT,
  CONFIRM_CHANGE,
  codeField,
  codeTyped,
  dialog,
  dialogs,
  EMAIL_CHANGED,
  emailTurnedOff,
  NO_EMAIL,
  newEmailField,
  profileShown,
  SEND_CODE,
  TYPED,
  TYPED_CODE,
  versionOf,
  WITH_BOTH,
} from '../../tests/window/profile';
import { REFERENCE } from '../../tests/window/reference';
import { fieldErrors, fieldErrorsOfAnotherCode, NOTHING_CHANGED, refusal } from '../../tests/window/sign_in';
import { capabilitiesReadAgain } from '../../tests/window/start';
import { expectToastOf } from '../../tests/window/toasts';

const IN_USE = refusal(409, 'auth.email_in_use');
const WRONG_CODE = refusal(422, 'auth.wrong_code');
const EXPIRED = refusal(422, 'auth.code_expired');
const OFF = { kind: 'answered', code: 'request.feature_disabled' } as const;

const COULDNT_SEND = "Couldn't send the code";
const COULDNT_CHANGE = "Couldn't change the email address";
const USED = 'An account already uses this address.';

/**
 * The three requests of the dialog, each with what brings it about, the title of its failure, the control
 * that sent it, its operation, a refusal of what the person gave, the field of that in the request, and the
 * field of the step, with what the person typed in it.
 */
const REQUESTS = [
  [
    sends,
    COULDNT_SEND,
    () => dialogs('button', 'Send code'),
    SEND_CODE,
    IN_USE,
    '/email',
    newEmailField,
    TYPED,
  ],
  [
    sendsAnother,
    COULDNT_SEND,
    () => dialogs('link', 'Send another code'),
    SEND_CODE,
    IN_USE,
    '/email',
    codeField,
    TYPED_CODE,
  ],
  [
    confirms,
    COULDNT_CHANGE,
    () => dialogs('button', 'Change email'),
    CONFIRM_CHANGE,
    WRONG_CODE,
    '/code',
    codeField,
    TYPED_CODE,
  ],
] as const;

/** The line of a field that the API refused, which stands right under `field`, or `null` where none shows. */
const lineUnder = (field: HTMLInputElement): string | null => {
  const shown = within(dialog()).queryByRole('alert');
  if (shown !== null) {
    expectRightUnder(shown, field);
  }
  return shown?.textContent ?? null;
};

const invalid = (field: HTMLInputElement): boolean => field.getAttribute('aria-invalid') === 'true';

/** Waits until the first step shows the address as it was typed, marked, with `why` under it, and focus on it. */
async function expectAddressRefused(why: string): Promise<void> {
  await waitFor(() => expect(lineUnder(newEmailField())).toBe(why));
  expect(newEmailField().value).toBe(TYPED);
  expect(invalid(newEmailField())).toBe(true);
  await waitFor(() => expect(document.activeElement).toBe(newEmailField()));
  expect(screen.queryByRole('alertdialog')).toBeNull();
}

test('profile_023_an_address_that_the_api_refuses_is_marked_with_its_line_until_the_next_press', async () => {
  for (const [reply, why] of [
    [IN_USE, USED],
    [fieldErrors('/email'), 'Enter a valid email address.'],
  ] as const) {
    const shell = await sends(reply, { kind: 'waits' });

    await expectAddressRefused(why);
    await userEvent.keyboard('s');
    expect(lineUnder(newEmailField())).toBe(why);
    expect(invalid(newEmailField())).toBe(true);
    await userEvent.keyboard('{Enter}');

    await waitFor(() => expect(shell.requestsOf(SEND_CODE)).toHaveLength(2));
    expect(line()).toBeNull();
    expect(invalid(newEmailField())).toBe(false);
    undrawAndRemoveStandInShell();
  }
});

test('profile_023_focus_goes_to_the_field_of_a_refused_address_after_a_press_of_the_button_too', async () => {
  const shell = await profileShown();
  shell.replies(SEND_CODE, IN_USE);
  await addressTyped();

  await userEvent.click(dialogs('button', 'Send code'));

  await expectAddressRefused(USED);
});

test('profile_023_an_address_that_a_request_of_the_second_step_refuses_brings_the_first_step_back', async () => {
  for (const shows of [sendsAnother, confirms]) {
    for (const [reply, why] of [
      [IN_USE, USED],
      [fieldErrors('/email'), 'Enter a valid email address.'],
    ] as const) {
      await shows(reply);

      await expectAddressRefused(why);
      undrawAndRemoveStandInShell();
    }
  }
});

test('profile_024_a_code_that_the_api_refuses_stays_marked_with_its_line_until_the_next_press', async () => {
  for (const [reply, why] of [
    [WRONG_CODE, 'That code is not right. Check it and try again.'],
    [fieldErrors('/device', '/code'), 'That code is not right. Check it and try again.'],
    [EXPIRED, 'That code has run out. Send another one.'],
  ] as const) {
    const shell = await confirms(reply, { kind: 'waits' });

    await waitFor(() => expect(lineUnder(codeField())).toBe(why));
    expect(codeField().value).toBe(TYPED_CODE);
    expect(invalid(codeField())).toBe(true);
    expect(document.activeElement).toBe(codeField());
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await userEvent.keyboard('x');
    expect(lineUnder(codeField())).toBe(why);
    expect(invalid(codeField())).toBe(true);
    await userEvent.click(dialogs('button', 'Change email'));
    await waitFor(() => expect(shell.requestsOf(CONFIRM_CHANGE)).toHaveLength(2));
    expect(line()).toBeNull();
    expect(invalid(codeField())).toBe(false);
    undrawAndRemoveStandInShell();
  }
});

test('profile_024_focus_goes_to_the_field_of_a_refused_code_after_a_press_of_the_button_too', async () => {
  const shell = await profileShown();
  await codeTyped(shell);
  shell.replies(CONFIRM_CHANGE, WRONG_CODE);

  await userEvent.click(dialogs('button', 'Change email'));

  await waitFor(() => expect(document.activeElement).toBe(codeField()));
});

test('profile_024_a_code_that_the_first_step_sent_takes_the_mark_and_the_line_away_too', async () => {
  const shell = await confirms(WRONG_CODE);
  await waitFor(() => expect(invalid(codeField())).toBe(true));
  shell.replies(SEND_CODE, CODE_SENT);
  await userEvent.click(dialogs('link', 'Use a different address'));
  await waitFor(() => expect(document.activeElement).toBe(newEmailField()));

  await userEvent.keyboard('{Enter}');

  await waitFor(() => expect(codeField()).toBeDefined());
  expect(line()).toBeNull();
  expect(invalid(codeField())).toBe(false);
});

test('profile_024_another_code_takes_the_mark_and_the_line_away', async () => {
  const shell = await confirms(EXPIRED);
  await waitFor(() => expect(line()).toContain('has run out'));
  await userEvent.click(dialogs('link', 'Send another code'));
  expect(line()).toContain('has run out');

  await act(async () => shell.answerWaiting(SEND_CODE, CODE_SENT));

  expect(line()).toBeNull();
  expect(invalid(codeField())).toBe(false);
});

test('profile_026_where_the_deployment_turned_email_off_the_dialog_closes_and_a_toast_says_so', async () => {
  for (const [shows, title] of REQUESTS) {
    await shows(OFF);

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(
      within(toastOf(title)).getByText('Nothing was changed. This is no longer available.'),
    ).toBeDefined();
    await focusComesBackTo(() => button('Change'));
    await userEvent.click(button('Close'));
    undrawAndRemoveStandInShell();
  }
});

test('profile_027_any_other_failure_shows_above_the_buttons_and_the_dialog_stays_with_what_was_typed', async () => {
  for (const [shows, title, control, , , , field, typed] of REQUESTS) {
    for (const failure of failuresOfEachKind('request.unauthenticated')) {
      await shows(failure, { kind: 'waits' });

      if (failure.kind === 'no_answer') {
        await expectToastOf(failure, title);
      } else {
        await waitFor(() => expectDisabled(dialogs('button', 'Cancel'), false));
        await settled();
      }

      const said = {
        refusal: `${title}. Try again, or quote reference ${REFERENCE}.`,
        undocumented: `${title}. Try again.`,
      };
      const words = said[failure.kind as keyof typeof said] ?? null;
      expect(line()).toBe(words);
      expect(field().value).toBe(typed);
      await userEvent.type(field(), 'x');
      expect(line()).toBe(words);
      await userEvent.click(control());
      expectDisabled(dialogs('button', 'Cancel'), true);
      expect(line()).toBeNull();
      undrawAndRemoveStandInShell();
    }
  }
});

test('profile_027_the_field_errors_of_another_field_or_of_another_code_show_so_too', async () => {
  for (const [shows, title, , , , field] of REQUESTS) {
    for (const refused of [fieldErrors('/device'), fieldErrorsOfAnotherCode(field)]) {
      await shows(refused);

      await waitFor(() => expect(line()).toBe(`${title}. Try again, or quote reference ${REFERENCE}.`));
      undrawAndRemoveStandInShell();
    }
  }
});

test('profile_027_the_button_that_was_pressed_keeps_the_focus_after_such_a_failure', async () => {
  const shell = await profileShown();
  await codeTyped(shell);
  shell.replies(CONFIRM_CHANGE, INTERNAL_ERROR);

  await userEvent.click(dialogs('button', 'Change email'));

  await waitFor(() => expect(line()).toContain(COULDNT_CHANGE));
  expect(document.activeElement).toBe(dialogs('button', 'Change email'));
});

test('profile_027_a_press_of_send_another_code_takes_the_line_of_a_failed_change_away', async () => {
  await confirms(INTERNAL_ERROR);
  await waitFor(() => expect(line()).toContain(COULDNT_CHANGE));

  await userEvent.click(dialogs('link', 'Send another code'));

  expectDisabled(dialogs('button', 'Cancel'), true);
  expect(line()).toBeNull();
});

test('profile_027_use_a_different_address_takes_the_line_of_a_failure_away', async () => {
  await confirms(INTERNAL_ERROR);
  await waitFor(() => expect(line()).toContain(COULDNT_CHANGE));

  await userEvent.click(dialogs('link', 'Use a different address'));

  await waitFor(() => expect(newEmailField()).toBeDefined());
  expect(line()).toBeNull();
});

test('profile_027_where_the_dialog_has_gone_a_toast_says_each_failure', async () => {
  for (const [shows, title, , operation, refused] of REQUESTS) {
    for (const [failure, words] of [
      [refused, NOTHING_CHANGED],
      [TOO_MANY, 'Too many tries. You can try again in 12 minutes.'],
      [INTERNAL_ERROR, NOTHING_CHANGED],
    ] as const) {
      const shell = await shows({ kind: 'waits' });
      await emailTurnedOff(shell);
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

      await act(async () => shell.answerWaiting(operation, failure));

      expect(within(toastOf(title)).getByText(words)).toBeDefined();
      await userEvent.click(button('Close'));
      undrawAndRemoveStandInShell();
    }
  }
});

test('profile_022_the_answer_of_a_dialog_that_went_closes_none_that_opened_since', async () => {
  const shell = await profileShown([versionOf(1), versionOf(2)], WITH_BOTH, NO_EMAIL, WITH_BOTH);
  await codeTyped(shell);
  shell.replies(CONFIRM_CHANGE, { kind: 'waits' });
  await userEvent.keyboard('{Enter}');
  await emailTurnedOff(shell);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await capabilitiesReadAgain(shell);
  await addressTyped();

  await act(async () => shell.answerWaiting(CONFIRM_CHANGE, EMAIL_CHANGED));

  expect(toastOf('Email address changed')).toBeDefined();
  expect(newEmailField().value).toBe(TYPED);
});
