import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { moveClock, personWithClock } from '../../tests/window/clock';
import {
  closedFading,
  expectDisabled,
  expectNoPressTaken,
  expectWaiting,
  expectWorking,
  focusComesBackTo,
} from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectAccessible, toastOf } from '../../tests/window/page';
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
  NEW_EMAIL,
  newEmailField,
  profileShown,
  SEND_CODE,
  section,
  TYPED,
  TYPED_CODE,
  versionOf,
} from '../../tests/window/profile';
import { PROOF, PROVE, PROVED } from '../../tests/window/proof';
import type { StandInShell } from '../../tests/window/shell';
import { labeledInput } from '../../tests/window/sign_in';

const FIRST_LINE = 'A code is sent to the new address. Your address changes once you enter it here.';
const SECOND_LINE = `A code was sent to ${NEW_EMAIL}. It works once, for 10 minutes.`;

/** Presses Esc, which closes no dialog while a request of it is under way, and fails unless it stays. */
async function expectEscClosesNothing(): Promise<void> {
  await userEvent.keyboard('{Escape}');
  await settled();
  expect(dialog()).toBeDefined();
}

test('profile_019_change_opens_the_dialog_at_its_first_step_with_focus_on_its_empty_field', async () => {
  await profileShown();

  await userEvent.click(button('Change'));

  expect(within(dialog()).getByRole('heading', { name: 'Change email address' })).toBeDefined();
  expect(within(dialog()).getByText(FIRST_LINE)).toBeDefined();
  expect(newEmailField().value).toBe('');
  expect(newEmailField().placeholder).toBe('you@example.com');
  await waitFor(() => expect(document.activeElement).toBe(newEmailField()));
  expect(
    within(dialog())
      .getAllByRole('button')
      .map(({ textContent }) => textContent),
  ).toEqual(['Cancel', 'Send code']);
  await expectAccessible(dialog());
});

test('profile_019_cancel_and_esc_close_the_dialog_a_press_outside_it_doesnt_and_focus_comes_back', async () => {
  const shell = await profileShown();
  for (const close of [
    () => userEvent.click(dialogs('button', 'Cancel')),
    () => userEvent.keyboard('{Escape}'),
  ]) {
    await addressTyped();
    await userEvent.click(document.querySelector('.modal__backdrop') as Element);
    // The press took the focus, which React Aria gives back in the next frame.
    await waitFor(() => expect(document.activeElement).toBe(newEmailField()));
    expect(newEmailField().value).toBe(TYPED);

    await close();

    await focusComesBackTo(() => button('Change'));
  }
  expect(shell.requestsOf(SEND_CODE)).toEqual([]);
});

test('profile_019_each_opening_starts_at_the_first_step_with_an_empty_field_also_while_the_last_fades_out', async () => {
  const shell = await profileShown();
  await codeTyped(shell);
  const faded = await closedFading(() => userEvent.keyboard('{Escape}'));

  await act(async () => button('Change').click());

  await waitFor(() => expect(newEmailField().value).toBe(''));
  await faded();
  expect(newEmailField().value).toBe('');
});

test('profile_020_send_code_and_enter_in_the_field_each_send_the_address_as_it_was_typed', async () => {
  for (const press of [
    () => userEvent.click(dialogs('button', 'Send code')),
    () => userEvent.keyboard('{Enter}'),
  ]) {
    const shell = await profileShown();
    shell.replies(SEND_CODE, { kind: 'waits' });
    await addressTyped();

    await press();

    const sent = () => shell.requestsOf(SEND_CODE);
    expect(sent()).toEqual([{ operation: SEND_CODE, body: { email: TYPED } }]);
    expectWorking(dialogs('button', 'Send code'), true);
    expectWaiting(newEmailField(), true);
    expectDisabled(dialogs('button', 'Cancel'), true);
    await expectNoPressTaken(userEvent.setup(), dialogs('button', 'Send code'), () => sent().length, 1);
    await expectEscClosesNothing();
    await act(async () => shell.answerWaiting(SEND_CODE, CODE_SENT));
    expect(codeField()).toBeDefined();
  }
});

test('profile_020_what_is_no_address_is_sent_too', async () => {
  for (const typed of ['', 'not an address']) {
    const shell = await profileShown();
    shell.replies(SEND_CODE, { kind: 'waits' });
    await userEvent.click(button('Change'));
    await waitFor(() => expect(document.activeElement).toBe(newEmailField()));
    if (typed !== '') {
      await userEvent.keyboard(typed);
    }

    await userEvent.click(dialogs('button', 'Send code'));

    expect(shell.requestsOf(SEND_CODE)).toEqual([{ operation: SEND_CODE, body: { email: typed } }]);
    undrawAndRemoveStandInShell();
  }
});

test('profile_020_after_the_answer_the_second_step_names_its_address_with_focus_on_the_field_of_the_code', async () => {
  const shell = await profileShown();
  shell.replies(SEND_CODE, CODE_SENT);
  await addressTyped();

  await userEvent.keyboard('{Enter}');

  await waitFor(() => expect(within(dialog()).getByText(SECOND_LINE)).toBeDefined());
  expect(within(dialog()).queryByText(FIRST_LINE)).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(codeField()));
  expect(codeField().value).toBe('');
  expect(codeField().placeholder).toBe('XXXX XXXX XXXX XXXX');
  expect(
    within(dialog())
      .getAllByRole('button')
      .map(({ textContent }) => textContent),
  ).toEqual(['Cancel', 'Change email']);
  expect(
    within(dialog())
      .getAllByRole('link')
      .map(({ textContent }) => textContent),
  ).toEqual(['Send another code', 'Use a different address']);
  expect(screen.queryByRole('alertdialog')).toBeNull();
  await expectAccessible(dialog());
});

/** Shows the dialog whose request for a code the API refused for a fresh proof, with Confirm it's you over it, on a stand-in that then sends the code. */
async function askedForTheProof(): Promise<StandInShell> {
  const shell = await profileShown();
  shell.replies(SEND_CODE, PROOF, CODE_SENT);
  shell.replies(PROVE, PROVED);
  await addressTyped();
  await userEvent.keyboard('{Enter}');
  await screen.findByRole('dialog', { name: "Confirm it's you" });
  return shell;
}

test('profile_020_confirm_its_you_opens_over_the_dialog_which_goes_on_once_the_proof_passed', async () => {
  const shell = await askedForTheProof();
  const proof = screen.getByRole('dialog', { name: "Confirm it's you" });
  await waitFor(() => expect(document.activeElement).toBe(labeledInput('Password', proof)));
  // A screen reader hears nothing of the dialog under it, which still works on its request.
  expectWorking(screen.getByRole('button', { name: 'Send code', hidden: true }), true);
  expectWaiting(screen.getByLabelText('New email address'), true);
  const [cancel] = screen.getAllByRole('button', { name: 'Cancel', hidden: true });
  expect(proof.contains(cancel as Element)).toBe(false);
  expectDisabled(cancel as HTMLElement, true);

  await userEvent.keyboard('correct horse{Enter}');

  await waitFor(() => expect(document.activeElement).toBe(codeField()));
  expect(shell.requestsOf(SEND_CODE)).toHaveLength(2);
  expect(screen.queryByRole('dialog', { name: "Confirm it's you" })).toBeNull();
});

test('profile_020_where_the_person_gives_the_proof_up_the_dialog_stays_with_the_address_and_says_nothing', async () => {
  for (const givesUp of [
    () =>
      userEvent.click(
        within(screen.getByRole('dialog', { name: "Confirm it's you" })).getByRole('button', {
          name: 'Cancel',
        }),
      ),
    () => userEvent.keyboard('{Escape}'),
  ]) {
    const shell = await askedForTheProof();

    await givesUp();

    await waitFor(() => expectWorking(dialogs('button', 'Send code'), false));
    expect(newEmailField().value).toBe(TYPED);
    expect(within(dialog()).queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(shell.requestsOf(SEND_CODE)).toHaveLength(1);
    undrawAndRemoveStandInShell();
  }
});

test('profile_021_send_another_code_sends_one_to_the_same_address_and_empties_the_field', async () => {
  const shell = await profileShown();
  await codeTyped(shell, { kind: 'waits' });

  await userEvent.click(dialogs('link', 'Send another code'));

  const sent = () => shell.requestsOf(SEND_CODE);
  expect(sent()[1]).toEqual({ operation: SEND_CODE, body: { email: NEW_EMAIL } });
  expectWaiting(dialogs('link', 'Send another code'), true);
  expectWaiting(codeField(), true);
  expectDisabled(dialogs('link', 'Use a different address'), true);
  expectDisabled(dialogs('button', 'Change email'), true);
  expectDisabled(dialogs('button', 'Cancel'), true);
  await expectNoPressTaken(userEvent.setup(), dialogs('link', 'Send another code'), () => sent().length, 2);
  await expectEscClosesNothing();
  expect(codeField().value).toBe(TYPED_CODE);
  await act(async () => shell.answerWaiting(SEND_CODE, CODE_SENT));
  expect(codeField().value).toBe('');
  const toast = toastOf('A new code is on its way');
  expect(within(toast).getByText('Use the newest email. Earlier codes no longer work.')).toBeDefined();
  expect(within(dialog()).getByText(SECOND_LINE)).toBeDefined();
});

test('profile_021_use_a_different_address_shows_the_first_step_with_the_address_as_it_was_typed', async () => {
  const shell = await profileShown();
  await codeTyped(shell);

  await userEvent.click(dialogs('link', 'Use a different address'));

  await waitFor(() => expect(document.activeElement).toBe(newEmailField()));
  expect(newEmailField().value).toBe(TYPED);
  expect(within(dialog()).getByText(FIRST_LINE)).toBeDefined();
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(codeField().value).toBe(''));
  // Not the address in the form in which the API answered it.
  expect(shell.requestsOf(SEND_CODE)[1]).toEqual({ operation: SEND_CODE, body: { email: TYPED } });
});

test('profile_022_each_request_of_the_second_step_names_the_address_that_the_last_code_went_to', async () => {
  const other = 'olivia@other.example';
  const shell = await profileShown([versionOf(1), versionOf(2, { email: other })]);
  await codeTyped(shell, { kind: 'success', status: 202, body: { email: other } });
  shell.replies(CONFIRM_CHANGE, EMAIL_CHANGED);
  await userEvent.click(dialogs('link', 'Use a different address'));
  await waitFor(() => expect(document.activeElement).toBe(newEmailField()));
  await userEvent.clear(newEmailField());
  await userEvent.keyboard('Olivia@Other.example{Enter}');

  await waitFor(() => expect(document.activeElement).toBe(codeField()));
  expect(
    within(dialog()).getByText(`A code was sent to ${other}. It works once, for 10 minutes.`),
  ).toBeDefined();
  await userEvent.click(dialogs('link', 'Send another code'));
  await waitFor(() => expect(shell.requestsOf(SEND_CODE)).toHaveLength(3));
  expect(shell.requestsOf(SEND_CODE)[2]).toEqual({ operation: SEND_CODE, body: { email: other } });
  await waitFor(() => expect(toastOf('A new code is on its way')).toBeDefined());
  await userEvent.type(codeField(), `${TYPED_CODE}{Enter}`);
  await waitFor(() => expect(shell.requestsOf(CONFIRM_CHANGE)).toHaveLength(1));
  expect(shell.requestsOf(CONFIRM_CHANGE)).toEqual([
    { operation: CONFIRM_CHANGE, body: { email: other, code: TYPED_CODE } },
  ]);
  await waitFor(() => expect(screen.getByText(`You now sign in with ${other}.`)).toBeDefined());
});

test('profile_021_the_toast_of_another_code_leaves_by_itself_as_that_of_the_new_address_does', async () => {
  const person = personWithClock();
  const shell = await profileShown([versionOf(1), versionOf(2, { email: NEW_EMAIL })]);
  shell.replies(SEND_CODE, CODE_SENT);
  shell.replies(CONFIRM_CHANGE, EMAIL_CHANGED);
  await person.click(button('Change'));
  await person.click(newEmailField());
  await person.keyboard(`${TYPED}{Enter}`);
  await waitFor(() => expect(codeField()).toBeDefined());

  for (const [press, title] of [
    [() => person.click(dialogs('link', 'Send another code')), 'A new code is on its way'],
    [() => person.click(dialogs('button', 'Change email')), 'Email address changed'],
  ] as const) {
    await press();
    await waitFor(() => expect(toastOf(title)).toBeDefined());

    moveClock(5_000);

    expect(screen.queryByText(title)).toBeNull();
  }
});

test('profile_022_change_email_and_enter_each_send_the_code_as_it_was_typed_with_its_address', async () => {
  for (const press of [
    () => userEvent.click(dialogs('button', 'Change email')),
    () => userEvent.keyboard('{Enter}'),
  ]) {
    const shell = await profileShown();
    await codeTyped(shell);
    shell.replies(CONFIRM_CHANGE, { kind: 'waits' });

    await press();

    const sent = () => shell.requestsOf(CONFIRM_CHANGE);
    expect(sent()).toEqual([{ operation: CONFIRM_CHANGE, body: { email: NEW_EMAIL, code: TYPED_CODE } }]);
    expectWorking(dialogs('button', 'Change email'), true);
    expectWaiting(codeField(), true);
    expectDisabled(dialogs('link', 'Send another code'), true);
    expectDisabled(dialogs('link', 'Use a different address'), true);
    expectDisabled(dialogs('button', 'Cancel'), true);
    await expectNoPressTaken(userEvent.setup(), dialogs('button', 'Change email'), () => sent().length, 1);
    await expectEscClosesNothing();
  }
});

test('profile_022_once_the_address_has_changed_the_dialog_closes_and_a_toast_says_what_the_person_signs_in_with', async () => {
  const shell = await profileShown([versionOf(1), versionOf(2, { email: NEW_EMAIL })]);
  await codeTyped(shell);
  shell.replies(CONFIRM_CHANGE, EMAIL_CHANGED);

  await userEvent.keyboard('{Enter}');

  await focusComesBackTo(() => button('Change'));
  expect(section('Email').textContent).toContain(NEW_EMAIL);
  const toast = toastOf('Email address changed');
  expect(within(toast).getByText(`You now sign in with ${NEW_EMAIL}.`)).toBeDefined();
});
