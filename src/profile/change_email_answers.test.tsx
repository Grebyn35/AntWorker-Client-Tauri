import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { failuresOfEachKind, INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { moveClock, personWithClock } from '../../tests/window/clock';
import {
  expectNoPressTaken,
  expectNoWaitLine,
  expectWaiting,
  expectWorking,
  focusComesBackTo,
  waitLine,
} from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectInOrder, expectRightUnder, toastOf } from '../../tests/window/page';
import {
  addressTyped,
  button,
  CODE_SENT,
  CONFIRM_CHANGE,
  codeField,
  codeTyped,
  dialog,
  dialogs,
  emailTurnedOff,
  expectToastOf,
  NO_EMAIL,
  newEmailField,
  profileShown,
  SEND_CODE,
  TYPED,
  TYPED_CODE,
  WITH_BOTH,
} from '../../tests/window/profile';
import { REFERENCE } from '../../tests/window/reference';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { fieldErrors, fieldErrorsOfAnotherCode, NOTHING_CHANGED, refusal } from '../../tests/window/sign_in';

const IN_USE = refusal(409, 'auth.email_in_use');
const WRONG_CODE = refusal(422, 'auth.wrong_code');
const EXPIRED = refusal(422, 'auth.code_expired');
const OFF = { kind: 'answered', code: 'request.feature_disabled' } as const;

const COULDNT_SEND = "Couldn't send the code";
const COULDNT_CHANGE = "Couldn't change the email address";
const USED = 'An account already uses this address.';

/** The line of the dialog that a screen reader hears as an alert, over its buttons, or `null` where none shows. */
const line = (): string | null => {
  const shown = within(dialog()).queryByRole('alert');
  if (shown !== null) {
    expectInOrder(shown, dialogs('button', 'Cancel'));
  }
  return shown?.textContent ?? null;
};

/** The line of a field that the API refused, which stands right under `field`, or `null` where none shows. */
const lineUnder = (field: HTMLInputElement): string | null => {
  const shown = within(dialog()).queryByRole('alert');
  if (shown !== null) {
    expectRightUnder(shown, field);
  }
  return shown?.textContent ?? null;
};

const invalid = (field: HTMLInputElement): boolean => field.getAttribute('aria-invalid') === 'true';

/** Shows the dialog, types {@link TYPED}, and presses Enter, whose requests for a code get `replies`, in turn. */
async function sends(...replies: Reply[]): Promise<StandInShell> {
  const shell = await profileShown(undefined, WITH_BOTH, NO_EMAIL);
  shell.replies(SEND_CODE, ...replies);
  await addressTyped();
  await userEvent.keyboard('{Enter}');
  return shell;
}

/** Shows the dialog at its second step, types {@link TYPED_CODE}, and presses Enter, whose requests of the change get `replies`, in turn. */
async function confirms(...replies: Reply[]): Promise<StandInShell> {
  const shell = await profileShown(undefined, WITH_BOTH, NO_EMAIL);
  await codeTyped(shell, { kind: 'waits' });
  shell.replies(CONFIRM_CHANGE, ...replies);
  await userEvent.keyboard('{Enter}');
  return shell;
}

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

test('profile_023_an_address_that_the_change_with_a_code_refuses_brings_the_first_step_back', async () => {
  for (const [reply, why] of [
    [IN_USE, USED],
    [fieldErrors('/email'), 'Enter a valid email address.'],
  ] as const) {
    await confirms(reply);

    await expectAddressRefused(why);
    undrawAndRemoveStandInShell();
  }
});

test('profile_023_an_address_that_the_request_of_another_code_refuses_brings_the_first_step_back', async () => {
  const shell = await profileShown();
  await codeTyped(shell, IN_USE);

  await userEvent.click(dialogs('link', 'Send another code'));

  await expectAddressRefused(USED);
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

test('profile_024_another_code_takes_the_mark_and_the_line_away', async () => {
  const shell = await confirms(EXPIRED);
  await waitFor(() => expect(line()).toContain('has run out'));
  await userEvent.click(dialogs('link', 'Send another code'));
  expect(line()).toContain('has run out');

  await act(async () => shell.answerWaiting(SEND_CODE, CODE_SENT));

  expect(line()).toBeNull();
  expect(invalid(codeField())).toBe(false);
});

const TOO_MANY_CODES = 'Too many codes were sent to this address. Try again in 12 minutes.';

/** As {@link sends} of the one `reply`, by a person whose clock the test moves, whom it gives with the stand-in. */
async function sendsWithClock(reply: Reply) {
  const person = personWithClock();
  const shell = await profileShown();
  shell.replies(SEND_CODE, reply);
  await person.click(button('Change'));
  await person.click(newEmailField());
  await person.keyboard(`${TYPED}{Enter}`);
  return { person, shell };
}

/** Fails unless the first step waits with {@link TYPED} in its field, so that Enter has `shell` get no third request for a code. */
async function expectWaitOfTyped(shell: StandInShell): Promise<void> {
  expect(newEmailField().value).toBe(TYPED);
  expect(waitLine().textContent).toBe(TOO_MANY_CODES);
  expectWaiting(dialogs('button', 'Send code'), true);
  await userEvent.keyboard('{Enter}');
  expect(shell.requestsOf(SEND_CODE)).toHaveLength(2);
}

test('profile_025_after_too_many_codes_a_line_says_when_and_send_code_waits_while_the_field_holds_that_address', async () => {
  const { person, shell } = await sendsWithClock(TOO_MANY);
  const send = () => dialogs('button', 'Send code');

  await waitFor(() => expect(waitLine().textContent).toBe(TOO_MANY_CODES));
  expect(line()).toBeNull();
  expectInOrder(newEmailField(), waitLine(), dialogs('button', 'Cancel'));
  expectWaiting(send(), true);
  await expectNoPressTaken(person, send(), () => shell.requestsOf(SEND_CODE).length, 1);
  await person.click(newEmailField());
  await person.keyboard('{Enter}s');
  expect(shell.requestsOf(SEND_CODE)).toHaveLength(1);
  expectNoWaitLine();
  expectWaiting(send(), false);
  await person.keyboard('{Backspace}');
  expectWaiting(send(), true);
  moveClock(719_000);
  expectWaiting(send(), true);
  moveClock(1_000);
  expectWaiting(send(), false);
  expectNoWaitLine();
});

test('profile_025_after_too_many_codes_send_another_code_waits_and_a_different_address_takes_one', async () => {
  const shell = await profileShown();
  await codeTyped(shell, TOO_MANY, CODE_SENT);

  await userEvent.click(dialogs('link', 'Send another code'));

  await waitFor(() => expect(waitLine().textContent).toBe(TOO_MANY_CODES));
  expectWaiting(dialogs('link', 'Send another code'), true);
  await expectNoPressTaken(
    userEvent.setup(),
    dialogs('link', 'Send another code'),
    () => shell.requestsOf(SEND_CODE).length,
    2,
  );
  expectWaiting(dialogs('button', 'Change email'), false);
  expectWaiting(codeField(), false);
  await userEvent.click(dialogs('link', 'Use a different address'));
  await waitFor(() => expect(document.activeElement).toBe(newEmailField()));
  await userEvent.clear(newEmailField());
  await userEvent.type(newEmailField(), 'o@example.com{Enter}');
  await waitFor(() => expect(shell.requestsOf(SEND_CODE)).toHaveLength(3));
});

test('profile_025_the_wait_of_another_code_stays_with_the_address_as_it_was_typed', async () => {
  const shell = await profileShown();
  await codeTyped(shell, TOO_MANY);
  await userEvent.click(dialogs('link', 'Send another code'));
  await waitFor(() => expect(waitLine().textContent).toBe(TOO_MANY_CODES));

  await userEvent.click(dialogs('link', 'Use a different address'));

  await waitFor(() => expect(document.activeElement).toBe(newEmailField()));
  await expectWaitOfTyped(shell);
});

test('profile_025_after_too_many_tries_of_a_code_change_email_waits_with_its_line_until_then', async () => {
  const { person, shell } = await sendsWithClock(CODE_SENT);
  shell.replies(CONFIRM_CHANGE, TOO_MANY);
  await waitFor(() => expect(codeField()).toBeDefined());
  const change = () => dialogs('button', 'Change email');

  await person.click(change());

  await waitFor(() => expect(waitLine().textContent).toBe('Too many tries. Try again in 12 minutes.'));
  expect(line()).toBeNull();
  expectInOrder(codeField(), waitLine(), dialogs('button', 'Cancel'));
  expectWaiting(change(), true);
  await expectNoPressTaken(person, change(), () => shell.requestsOf(CONFIRM_CHANGE).length, 1);
  await person.click(codeField());
  await person.keyboard('{Enter}');
  expect(shell.requestsOf(CONFIRM_CHANGE)).toHaveLength(1);
  moveClock(719_000);
  expectWaiting(change(), true);
  moveClock(1_000);
  expectWaiting(change(), false);
  expectNoWaitLine();
});

test('profile_025_each_address_that_takes_no_more_codes_has_a_wait_of_its_own_which_goes_with_the_dialog', async () => {
  const shell = await sends(TOO_MANY);
  await waitFor(() => expectWaiting(dialogs('button', 'Send code'), true));
  await userEvent.type(newEmailField(), 's{Enter}');
  await waitFor(() => expect(shell.requestsOf(SEND_CODE)).toHaveLength(2));
  await waitFor(() => expectWaiting(dialogs('button', 'Send code'), true));

  await userEvent.type(newEmailField(), '{Backspace}');

  await expectWaitOfTyped(shell);
  await userEvent.click(dialogs('button', 'Cancel'));
  await focusComesBackTo(() => button('Change'));
  await addressTyped();
  expectWaiting(dialogs('button', 'Send code'), false);
  expectNoWaitLine();
});

test('profile_025_the_end_of_the_wait_of_one_address_leaves_that_of_another', async () => {
  const { person, shell } = await sendsWithClock(TOO_MANY);
  await waitFor(() => expectWaiting(dialogs('button', 'Send code'), true));
  moveClock(60_000);
  await person.click(newEmailField());
  await person.keyboard('s{Enter}');
  await waitFor(() => expect(shell.requestsOf(SEND_CODE)).toHaveLength(2));
  await waitFor(() => expectWaiting(dialogs('button', 'Send code'), true));
  await person.click(newEmailField());
  await person.keyboard('{Backspace}');

  moveClock(660_000);
  expectWaiting(dialogs('button', 'Send code'), false);

  await person.keyboard('s');
  expectWaiting(dialogs('button', 'Send code'), true);
});

test('profile_025_while_change_email_waits_the_links_take_a_press', async () => {
  const shell = await confirms(TOO_MANY);
  await waitFor(() => expectWaiting(dialogs('button', 'Change email'), true));

  await userEvent.click(dialogs('link', 'Send another code'));
  expect(shell.requestsOf(SEND_CODE)).toHaveLength(2);
  await act(async () => shell.answerWaiting(SEND_CODE, CODE_SENT));
  expectWaiting(dialogs('button', 'Change email'), true);
  await userEvent.click(dialogs('link', 'Use a different address'));

  await waitFor(() => expect(newEmailField()).toBeDefined());
});

test('profile_026_where_the_deployment_turned_email_off_the_dialog_closes_and_a_toast_says_so', async () => {
  for (const [shows, title] of [
    [() => sends(OFF), COULDNT_SEND],
    [() => confirms(OFF), COULDNT_CHANGE],
  ] as const) {
    await shows();

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(
      within(toastOf(title)).getByText('Nothing was changed. This is no longer available.'),
    ).toBeDefined();
    await focusComesBackTo(() => button('Change'));
    await userEvent.click(button('Close'));
    undrawAndRemoveStandInShell();
  }
});

/** The two steps, each with what brings the dialog to its request, the title of a failure, the button that sent it, and its operation, with a refusal of what was typed, and the field of that in its request. */
const STEPS = [
  [sends, COULDNT_SEND, 'Send code', SEND_CODE, IN_USE, '/email'],
  [confirms, COULDNT_CHANGE, 'Change email', CONFIRM_CHANGE, WRONG_CODE, '/code'],
] as const;

test('profile_027_any_other_failure_shows_above_the_buttons_and_the_dialog_stays_with_what_was_typed', async () => {
  for (const [shows, title, name] of STEPS) {
    for (const failure of failuresOfEachKind('request.unauthenticated')) {
      await shows(failure, { kind: 'waits' });

      if (failure.kind === 'no_answer') {
        await expectToastOf(failure, title);
      } else {
        await waitFor(() => expectWorking(dialogs('button', name), false));
        await settled();
      }

      const said = {
        refusal: `${title}. Try again, or quote reference ${REFERENCE}.`,
        undocumented: `${title}. Try again.`,
      };
      expect(line()).toBe(said[failure.kind as keyof typeof said] ?? null);
      expect(name === 'Send code' ? newEmailField().value : codeField().value).toBe(
        name === 'Send code' ? TYPED : TYPED_CODE,
      );
      await userEvent.click(dialogs('button', name));
      expect(line()).toBeNull();
      undrawAndRemoveStandInShell();
    }
  }
});

test('profile_027_the_field_errors_of_another_field_or_of_another_code_show_so_too', async () => {
  for (const [shows, title, , , , field] of STEPS) {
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

test('profile_027_use_a_different_address_takes_the_line_of_a_failure_away', async () => {
  await confirms(INTERNAL_ERROR);
  await waitFor(() => expect(line()).toContain(COULDNT_CHANGE));

  await userEvent.click(dialogs('link', 'Use a different address'));

  await waitFor(() => expect(newEmailField()).toBeDefined());
  expect(line()).toBeNull();
});

test('profile_027_where_the_dialog_has_gone_a_toast_says_each_failure', async () => {
  for (const [shows, title, , operation, refused] of STEPS) {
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
