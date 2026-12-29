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
  waitLine,
} from '../../tests/window/controls';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectInOrder, expectRightUnder } from '../../tests/window/page';
import {
  cancelButton,
  codeBoxes,
  continueButton,
  dialog,
  PROVE,
  PROVED,
  passwordOf,
  proveWith,
  recoveryField,
  WRONG_CODE,
  WRONG_RECOVERY,
} from '../../tests/window/proof';
import {
  factorsOf,
  identitiesOf,
  PROVE_THROUGH,
  pageAsked,
  pageCame,
  throughAsked,
  throughButton,
} from '../../tests/window/provider_proof';
import { answerOf, GOOGLE, withProviders } from '../../tests/window/providers';
import type { Reply } from '../../tests/window/shell';
import { CODE, expectCodeRefused, fieldErrors, RECOVERY, refusal } from '../../tests/window/sign_in';
import { read } from '../../tests/window/start';

/** The refusal of a proof that needs the code of the account's authenticator app. */
const NEEDS_CODE = refusal(403, 'auth.second_factor_required');
const WRONG = refusal(403, 'auth.wrong_second_factor');

/** The request of the proof with what GitHub's page gave, and `more`. */
const requestOf = (more = {}) => ({ operation: PROVE_THROUGH, body: { ...answerOf('github'), ...more } });

const ofDialog = (words: string | RegExp) => within(dialog()).getByText(words);
const linkOf = (name: string) => within(dialog()).getByRole('link', { name });

/** Shows the code boxes of an account that has an authenticator app, once GitHub's page has answered, whose proofs answer `proofs`. */
async function codeAsked(...proofs: Reply[]) {
  const drawn = await pageCame({ factors: factorsOf(true), proofs });
  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
  return drawn;
}

test('sign_in_090_the_code_goes_with_what_the_page_gave_in_one_request', async () => {
  const { shell, outcome } = await codeAsked({ kind: 'waits' });

  await userEvent.keyboard(`${CODE}{Enter}`);
  const sent = () => shell.requestsOf(PROVE_THROUGH);
  await expectNoPressTaken(userEvent.setup(), continueButton(), () => sent().length, 1);
  expect(sent()).toEqual([requestOf({ second_factor_code: CODE })]);
  expectWorking(continueButton(), true);
  expectDisabled(cancelButton(), true);
  expectDisabled(linkOf('Use a recovery code'), true);
  expectWaiting(codeBoxes(), true);

  await act(async () => shell.answerWaiting(PROVE_THROUGH, PROVED));
  await waitFor(() => expect(outcome.ended).toBe(true));
  expect(outcome.answer).toMatchObject({ status: 204 });
});

test('sign_in_090_the_lines_of_both_kinds_of_code_name_the_provider_whose_page_answered', async () => {
  const { pages } = await throughAsked({
    identities: identitiesOf(true, 'github', 'google'),
    factors: factorsOf(true),
  });
  await userEvent.click(await throughButton('Google'));

  await pages.came(answerOf('google'));

  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
  expect(ofDialog(/^Google confirmed it's you\. Enter the 6-digit code/)).toBeDefined();
  await userEvent.click(linkOf('Use a recovery code'));
  expect(ofDialog(/^Google confirmed it's you\. Enter one of your recovery codes/)).toBeDefined();
});

test('sign_in_090_a_recovery_code_goes_in_the_place_of_the_app_s_and_the_link_leads_back', async () => {
  const { shell } = await codeAsked({ kind: 'waits' });
  await userEvent.keyboard('12');

  await userEvent.click(linkOf('Use a recovery code'));
  await waitFor(() => expect(document.activeElement).toBe(recoveryField()));
  expect(ofDialog("GitHub confirmed it's you. Enter one of your recovery codes to finish.")).toBeDefined();
  expect(within(dialog()).queryByRole('alert')).toBeNull();
  await userEvent.click(linkOf('Use the authenticator app'));
  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
  expect(codeBoxes().value).toBe('');
  await userEvent.click(linkOf('Use a recovery code'));
  await userEvent.type(recoveryField(), ` ${RECOVERY} {Enter}`);

  expect(shell.requestsOf(PROVE_THROUGH)).toEqual([requestOf({ recovery_code: ` ${RECOVERY} ` })]);
});

test('sign_in_090_cancel_gives_the_action_up_at_the_step_of_the_code', async () => {
  const { shell, outcome } = await codeAsked();

  await userEvent.click(cancelButton());

  await waitFor(() => expect(outcome.ended).toBe(true));
  expect(outcome.failure).toEqual({ kind: 'answered', code: 'request.reauthentication_required' });
  expect(shell.requestsOf(PROVE_THROUGH)).toEqual([]);
});

test('sign_in_090_where_the_api_asks_for_a_code_that_the_dialog_didnt_know_of_the_same_answer_goes_with_it', async () => {
  const { shell } = await pageCame({ proofs: [NEEDS_CODE, { kind: 'waits' }] });

  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
  expect(within(dialog()).queryByRole('alert')).toBeNull();
  await userEvent.keyboard(`${CODE}{Enter}`);

  expect(shell.requestsOf(PROVE_THROUGH)).toEqual([requestOf(), requestOf({ second_factor_code: CODE })]);
  expect(shell.inputsOf('continue_with')).toHaveLength(1);
});

test('sign_in_091_a_wrong_code_is_emptied_and_said_and_the_next_goes_with_the_same_answer', async () => {
  const { shell } = await codeAsked(WRONG, fieldErrors('/second_factor_code'), { kind: 'waits' });

  // By Enter in the boxes, which keep the focus, and by a press of the button, which takes it.
  for (const [at, sends] of [
    () => userEvent.keyboard('{Enter}'),
    () => userEvent.click(continueButton()),
  ].entries()) {
    await userEvent.keyboard(CODE);
    await sends();
    await waitFor(() => expect(shell.requestsOf(PROVE_THROUGH)).toHaveLength(at + 1));
    await expectCodeRefused(codeBoxes, WRONG_CODE);
  }
  await userEvent.keyboard(CODE);
  expect(ofDialog(WRONG_CODE)).toBeDefined();
  await userEvent.keyboard('{Enter}');
  expect(within(dialog()).queryByRole('alert')).toBeNull();
  const request = requestOf({ second_factor_code: CODE });
  expect(shell.requestsOf(PROVE_THROUGH)).toEqual([request, request, request]);
});

test('sign_in_091_the_field_that_the_link_shows_after_a_wrong_code_is_empty_and_unmarked', async () => {
  await codeAsked(WRONG);
  await userEvent.keyboard(`${CODE}{Enter}`);
  await expectCodeRefused(codeBoxes, WRONG_CODE);
  await userEvent.keyboard('12');

  await userEvent.click(linkOf('Use a recovery code'));

  await waitFor(() => expect(document.activeElement).toBe(recoveryField()));
  expect(recoveryField().value).toBe('');
  expect(recoveryField().getAttribute('aria-invalid')).toBeNull();
  expect(within(dialog()).queryByRole('alert')).toBeNull();
});

test('sign_in_091_a_wrong_recovery_code_says_so_and_a_wrong_code_where_none_showed_shows_the_boxes_so', async () => {
  await codeAsked(WRONG, fieldErrors('/recovery_code'));
  await userEvent.click(linkOf('Use a recovery code'));
  for (const _ of [1, 2]) {
    await waitFor(() => expect(document.activeElement).toBe(recoveryField()));
    await userEvent.keyboard(RECOVERY);
    await userEvent.click(continueButton());
    expect((await within(dialog()).findByRole('alert')).textContent).toBe(WRONG_RECOVERY);
    expect(recoveryField().value).toBe('');
  }
  await waitFor(() => expect(document.activeElement).toBe(recoveryField()));
  undrawAndRemoveStandInShell();

  await pageCame({ proofs: [WRONG] });
  await expectCodeRefused(codeBoxes, WRONG_CODE);
});

/** Fails unless the dialog offers the provider again, with `line` right under its button in `role`, and focus on it. */
async function expectOfferedAgain(line: string, role: string): Promise<void> {
  const says = await within(dialog()).findByText(line);
  expect(says.getAttribute('role')).toBe(role);
  expectRightUnder(says, await throughButton());
  expect(passwordOf()).toBeDefined();
  await waitFor(async () => expect(document.activeElement).toBe(await throughButton()));
}

/** The lines of a page or of a proof that gave nothing. */
const CANCELLED = 'Confirming through GitHub was cancelled.';
const NO_ANSWER = 'GitHub did not answer. Try again.';
const ANOTHER =
  'That is another GitHub account than the one connected here. Continue with the connected one.';
const FAILED = "Couldn't confirm it's you. Try again.";
const REFUSED = /^Couldn't confirm it's you\. Try again, or quote reference /;

test('sign_in_092_a_page_that_gave_nothing_offers_the_provider_again_and_says_why', async () => {
  const cancelled = await pageAsked();
  await cancelled.pages.failed('cancelled');
  await expectOfferedAgain(CANCELLED, 'status');

  await userEvent.click(await throughButton());
  await cancelled.pages.failed('unanswered');
  await expectOfferedAgain(NO_ANSWER, 'alert');
  expect(within(dialog()).queryByText(CANCELLED)).toBeNull();

  await userEvent.click(await throughButton());
  expect(within(dialog()).queryByText(NO_ANSWER)).toBeNull();
  await cancelled.pages.failed('refused');
  expect(within(dialog()).queryByText(NO_ANSWER)).toBeNull();
  expectInOrder(await throughButton(), ofDialog(FAILED), cancelButton());
  await userEvent.click(await throughButton());
  expect(within(dialog()).queryByText(FAILED)).toBeNull();
  expect(cancelled.outcome.ended).toBe(false);
});

test('sign_in_092_beside_a_password_which_stays_as_typed_the_one_of_two_providers_that_was_pressed_has_focus_again', async () => {
  const { pages } = await throughAsked({ identities: identitiesOf(true, 'github', 'google') });
  await throughButton('Google');
  await userEvent.type(passwordOf(), 'half a pass');
  await userEvent.click(await throughButton('Google'));

  await pages.failed('cancelled');

  await waitFor(async () => expect(document.activeElement).toBe(await throughButton('Google')));
  expect(passwordOf().value).toBe('half a pass');
});

test('sign_in_092_the_line_of_a_page_that_gave_nothing_stays_at_a_letter_and_at_a_press_of_continue', async () => {
  const { shell, pages } = await pageAsked();
  shell.replies(PROVE, { kind: 'waits' });
  await pages.failed('cancelled');

  await proveWith();

  expectWorking(continueButton(), true);
  expect(ofDialog(CANCELLED)).toBeDefined();
});

test('sign_in_092_an_account_with_no_password_reads_the_line_above_the_buttons', async () => {
  const { pages } = await pageAsked({ identities: identitiesOf(false, 'github') });

  await pages.failed('unanswered');

  const says = await within(dialog()).findByText(NO_ANSWER);
  expect(says.getAttribute('role')).toBe('alert');
  expectInOrder(says, cancelButton(), await throughButton());
  await waitFor(async () => expect(document.activeElement).toBe(await throughButton()));
});

test('sign_in_092_an_answer_of_the_page_that_proves_nothing_offers_the_provider_again_with_or_without_a_code', async () => {
  for (const [reply, line] of [
    [refusal(403, 'auth.wrong_identity'), ANOTHER],
    [refusal(503, 'auth.provider_unavailable'), NO_ANSWER],
  ] as const) {
    await pageCame({ proofs: [reply] });
    await expectOfferedAgain(line, 'alert');
    undrawAndRemoveStandInShell();

    await codeAsked(reply);
    await userEvent.keyboard(`${CODE}{Enter}`);
    await expectOfferedAgain(line, 'alert');
    undrawAndRemoveStandInShell();
  }
  await codeAsked(refusal(403, 'auth.provider_proof_rejected'));
  await userEvent.keyboard(`${CODE}{Enter}`);
  expect(await within(dialog()).findByText(REFUSED)).toBeDefined();
  expect(await throughButton()).toBeDefined();
  expect(within(dialog()).queryByLabelText('Code from your authenticator app')).toBeNull();
});

test('sign_in_090_the_code_boxes_show_for_the_next_page_too_where_a_recovery_code_went_with_the_last', async () => {
  const { pages } = await codeAsked(refusal(403, 'auth.provider_proof_rejected'));
  await userEvent.click(linkOf('Use a recovery code'));
  await userEvent.type(recoveryField(), `${RECOVERY}{Enter}`);

  await userEvent.click(await throughButton());
  await pages.came();

  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
});

test('sign_in_092_while_the_capabilities_are_read_again_after_a_code_the_dialog_takes_no_press_and_no_esc', async () => {
  const { shell, outcome } = await pageCame({
    factors: factorsOf(true),
    proofs: [refusal(404, 'auth.provider_not_found')],
    reads: [read(withProviders), { kind: 'waits' }],
  });
  await userEvent.keyboard(`${CODE}{Enter}`);

  await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2));
  expectWorking(continueButton(), true);
  expectDisabled(cancelButton(), true);
  await userEvent.keyboard('{Escape}');
  expect(outcome.ended).toBe(false);
});

test('sign_in_092_a_provider_that_the_api_doesnt_know_any_more_has_the_capabilities_read_again', async () => {
  for (const [password, focused] of [
    [true, passwordOf],
    [false, cancelButton],
  ] as const) {
    const { shell } = await pageCame({
      identities: identitiesOf(password, 'github'),
      proofs: [refusal(404, 'auth.provider_not_found')],
      reads: [read(withProviders), { kind: 'waits' }],
    });
    expectDisabled(cancelButton(), true);
    const left = read({ ...withProviders, sign_in_providers: [GOOGLE] });
    await act(async () => shell.answerWaiting('GET /v1/capabilities', left));

    expect(await within(dialog()).findByText(REFUSED)).toBeDefined();
    expect(within(dialog()).queryByRole('button', { name: /^Continue with/ })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(focused()));
    expectDisabled(cancelButton(), false);
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_092_where_another_provider_is_left_focus_starts_on_the_password', async () => {
  await pageCame({
    identities: identitiesOf(true, 'github', 'google'),
    proofs: [refusal(404, 'auth.provider_not_found')],
    reads: [read(withProviders), read({ ...withProviders, sign_in_providers: [GOOGLE] })],
  });

  expect(await throughButton('Google')).toBeDefined();
  await waitFor(() => expect(document.activeElement).toBe(passwordOf()));
});

test('sign_in_093_too_many_tries_without_a_code_have_the_provider_s_button_wait_and_the_password_goes_on', async () => {
  const { shell } = await pageCame();
  const person = personWithClock();
  await act(async () => shell.answerWaiting(PROVE_THROUGH, TOO_MANY));

  const button = await throughButton();
  expect(waitLine().textContent).toBe('Too many tries. Try again in 12 minutes.');
  expectRightUnder(waitLine(), button);
  expectWaiting(button, true);
  await person.click(button);
  expect(shell.inputsOf('continue_with')).toHaveLength(1);
  expectWaiting(continueButton(), false);
  expectWaiting(passwordOf(), false);
  shell.replies(PROVE, { kind: 'waits' });
  await person.type(passwordOf(), 'x{Enter}');
  expect(waitLine().textContent).toBe('Too many tries. Try again in 12 minutes.');
  await act(async () => shell.answerWaiting(PROVE, refusal(403, 'auth.wrong_password')));
  expect(ofDialog('That password is not right.')).toBeDefined();
  expect(waitLine().textContent).toBe('Too many tries. Try again in 12 minutes.');
  expectWaiting(button, true);

  moveClock(720_000);
  expectNoWaitLine();
  expectWaiting(await throughButton(), false);
});

test('sign_in_093_too_many_tries_of_an_account_with_no_password_have_the_button_beside_cancel_wait', async () => {
  await pageCame({ identities: identitiesOf(false, 'github'), proofs: [TOO_MANY] });

  const button = await throughButton();
  expect(waitLine().textContent).toMatch(/^Too many tries\. You can try again in \d+ minutes\.$/);
  expectInOrder(waitLine(), cancelButton(), button);
  expectWaiting(button, true);
});

test('sign_in_093_too_many_tries_with_a_code_have_continue_and_the_code_wait', async () => {
  const { shell } = await codeAsked({ kind: 'waits' });
  const person = personWithClock();
  await person.keyboard(`${CODE}{Enter}`);
  await act(async () => shell.answerWaiting(PROVE_THROUGH, TOO_MANY));

  expect(waitLine().textContent).toBe('Too many tries. You can try again in 12 minutes.');
  expectInOrder(codeBoxes(), waitLine(), continueButton());
  expectWaiting(continueButton(), true);
  expectWaiting(codeBoxes(), true);
  expectDisabled(linkOf('Use a recovery code'), true);
  expect(codeBoxes().value).toBe(CODE);
  await expectNoPressTaken(person, continueButton(), () => shell.requestsOf(PROVE_THROUGH).length, 1);

  moveClock(720_000);
  expectNoWaitLine();
  await person.click(continueButton());
  expect(shell.requestsOf(PROVE_THROUGH)).toHaveLength(2);
});

test('sign_in_093_any_other_failure_says_so_above_the_buttons_and_a_code_that_shows_stays', async () => {
  const gone = "Couldn't confirm it's you. This is no longer available.";
  const { shell } = await codeAsked(INTERNAL_ERROR, { kind: 'answered', code: 'request.feature_disabled' });
  await userEvent.keyboard(`${CODE}{Enter}`);
  const says = await within(dialog()).findByText(REFUSED);
  expectInOrder(codeBoxes(), says, cancelButton());
  expect(codeBoxes().value).toBe(CODE);
  await userEvent.type(codeBoxes(), '{Backspace}');
  expect(ofDialog(REFUSED)).toBeDefined();
  await userEvent.keyboard('7');

  await userEvent.click(continueButton());
  expect(await within(dialog()).findByText(gone)).toBeDefined();
  expect(within(dialog()).queryByText(REFUSED)).toBeNull();
  shell.replies(PROVE_THROUGH, { kind: 'no_answer' });
  await userEvent.click(continueButton());
  expect(await screen.findByText('No connection')).toBeDefined();
  expect(within(dialog()).queryByText(gone)).toBeNull();
  expect(codeBoxes()).toBeDefined();
  undrawAndRemoveStandInShell();

  await pageCame({ proofs: [INTERNAL_ERROR] });
  expect(await within(dialog()).findByText(REFUSED)).toBeDefined();
  await waitFor(async () => expect(document.activeElement).toBe(await throughButton()));
});
