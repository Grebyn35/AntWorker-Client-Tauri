import { waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { TOO_MANY } from '../../tests/window/answers';
import { confirms, line, sends, sendsWithClock } from '../../tests/window/change_email';
import { moveClock } from '../../tests/window/clock';
import {
  expectNoPressTaken,
  expectNoWaitLine,
  expectWaiting,
  focusComesBackTo,
  waitLine,
} from '../../tests/window/controls';
import { expectInOrder } from '../../tests/window/page';
import {
  addressTyped,
  button,
  CODE_SENT,
  CONFIRM_CHANGE,
  codeField,
  codeTyped,
  dialogs,
  newEmailField,
  profileShown,
  SEND_CODE,
  TYPED,
} from '../../tests/window/profile';
import type { StandInShell } from '../../tests/window/shell';

const TOO_MANY_CODES = 'Too many codes were sent to this address. Try again in 12 minutes.';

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

test('profile_025_the_wait_of_change_email_goes_with_the_dialog', async () => {
  const shell = await profileShown();
  await codeTyped(shell, CODE_SENT);
  shell.replies(CONFIRM_CHANGE, TOO_MANY);
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expectWaiting(dialogs('button', 'Change email'), true));

  await userEvent.click(dialogs('button', 'Cancel'));
  await focusComesBackTo(() => button('Change'));
  await addressTyped();
  await userEvent.keyboard('{Enter}');

  await waitFor(() => expect(codeField()).toBeDefined());
  expectWaiting(dialogs('button', 'Change email'), false);
  expectNoWaitLine();
});

test('profile_025_send_another_code_takes_a_press_again_once_its_wait_has_ended', async () => {
  const { person, shell } = await sendsWithClock(CODE_SENT);
  await waitFor(() => expect(codeField()).toBeDefined());
  shell.replies(SEND_CODE, { kind: 'waits' });
  const another = () => dialogs('link', 'Send another code');
  await person.click(another());
  await act(async () => shell.answerWaiting(SEND_CODE, TOO_MANY));
  expect(waitLine().textContent).toBe(TOO_MANY_CODES);

  moveClock(719_000);
  expectWaiting(another(), true);
  moveClock(1_000);
  expectWaiting(another(), false);
  expectNoWaitLine();

  await person.click(another());
  expect(shell.requestsOf(SEND_CODE)).toHaveLength(3);
});
