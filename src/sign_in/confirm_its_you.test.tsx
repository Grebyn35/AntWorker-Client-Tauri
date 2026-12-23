import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { answeredOf } from '../../tests/window/answers';
import { expectNoCopyAndNoCut } from '../../tests/window/copy';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  deferred,
  expectAccessible,
  expectNoPressTaken,
  expectRightUnder,
  expectWaiting,
  tabTo,
  tooltip,
} from '../../tests/window/page';
import {
  APP_LINE,
  cancelButton,
  codeAsked,
  codeBoxes,
  continueButton,
  dialog,
  dialogShown,
  ENDED,
  focusedControl,
  LINE,
  OTHERS,
  type Outcome,
  PROOF,
  PROVE,
  PROVED,
  PROVED_USER,
  passwordOf,
  proofAsked,
  proveWith,
  RECOVERY_LINE,
  recoveryAsked,
  recoveryField,
  SECOND_FACTOR,
  sendOthers,
  WRONG_CODE,
} from '../../tests/window/proof';
import type { Reply } from '../../tests/window/shell';
import {
  CODE,
  created,
  expectSixBoxes,
  PASSWORD,
  passwordRow,
  RECOVERY,
  refusal,
  START_SETUP,
  signInAs,
  signInShown,
  typeAndPress,
} from '../../tests/window/sign_in';
import { owingTheSetup, read, USER } from '../../tests/window/start';
import { IMPORT_BOUND, shellOfTheWindow, startListens, startTheWindow } from '../../tests/window/window';

afterEach(undrawAndRemoveStandInShell);

/**
 * Has a second request of {@link OTHERS} refused for a fresh proof while the dialog that `drawn`
 * shows, as `proofAsked` gives it, is open, which waits for the same dialog: gives how each of the
 * two requests ends, and the control that `proofAsked` gives. Each that is sent again ends the
 * other sessions.
 */
async function secondWaiting(drawn: Awaited<ReturnType<typeof proofAsked>>) {
  drawn.shell.replies(OTHERS, PROOF, ENDED);
  const second = sendOthers();
  await waitFor(() => expect(drawn.shell.requestsOf(OTHERS)).toHaveLength(2));
  return { ...drawn, outcomes: [drawn.outcome, second] };
}

/**
 * Shows the dialog as `proofAsked` does, whose proof `proofs` answer, and has a second request wait
 * for it, as {@link secondWaiting} does.
 */
async function twoWaiting(proofs: Reply[]) {
  return secondWaiting(await proofAsked(proofs));
}

/**
 * Shows the dialog as `proofAsked` does, whose proofs wait, sends the proof, and ends the session
 * while it is under way, which closes the dialog (SIGN_IN-031). Then signs in again, and has a
 * request of {@link OTHERS} refused for a fresh proof, which opens the dialog again: gives what
 * `proofAsked` gives, with how that request ends as `outcome`, in the place of the first one's.
 */
async function reopenedWithTheProofUnderWay() {
  const drawn = await proofAsked([{ kind: 'waits' }]);
  await proveWith();
  await act(async () => drawn.shell.send('session_ended', null));
  await screen.findByRole('heading', { name: 'Sign in' });
  drawn.shell.replies('POST /v1/sessions', created);
  await signInAs(userEvent);
  await screen.findByText(`Signed in as ${USER}`);
  drawn.shell.replies(OTHERS, PROOF, ENDED);
  const outcome = sendOthers();
  await dialogShown();
  return { ...drawn, outcome };
}

/** Whether each of `outcomes` has ended. */
const allEnded = (outcomes: Outcome[]): boolean => outcomes.every((outcome) => outcome.ended);

/** Fails unless the dialog holds no field of a code, and no link between them. */
function expectNoCodeField(): void {
  expect(within(dialog()).queryByRole('textbox')).toBeNull();
  expect(within(dialog()).queryByRole('link')).toBeNull();
}

test('sign_in_023_a_request_refused_for_a_fresh_proof_opens_confirm_its_you_with_its_line_its_field_and_its_buttons_and_focus_on_the_password', async () => {
  const { outcome } = await proofAsked([{ kind: 'waits' }]);

  const shown = dialog();
  expect(within(shown).getByRole('heading', { name: "Confirm it's you" })).toBeDefined();
  expect(within(shown).getByText(LINE)).toBeDefined();
  expect(passwordOf().type).toBe('password');
  expectNoCodeField();
  expect(within(shown).getByRole('button', { name: 'Show password' })).toBeDefined();
  expect(cancelButton()).toBeDefined();
  expect(continueButton()).toBeDefined();
  await waitFor(() => expect(document.activeElement).toBe(passwordOf()));
  expect(outcome.ended).toBe(false);
  await expectAccessible(shown);
});

test('sign_in_023_a_further_request_refused_so_while_it_is_open_waits_for_the_same_dialog', async () => {
  // The code boxes show, with focus, and the fields hold what was typed: a dialog that opened anew
  // would show neither.
  const drawn = await codeAsked([PROVED]);
  await userEvent.keyboard(CODE);
  const { shell, outcomes } = await secondWaiting(drawn);

  await new Promise((turned) => setTimeout(turned));
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  expect(passwordOf().value).toBe(PASSWORD);
  expect(codeBoxes().value).toBe(CODE);
  expect(document.activeElement).toBe(codeBoxes());
  await userEvent.keyboard('{Enter}');

  await waitFor(() => expect(allEnded(outcomes)).toBe(true));
  expect(outcomes.map((outcome) => outcome.answer)).toEqual([
    { operation: OTHERS, status: 204, body: null },
    { operation: OTHERS, status: 204, body: null },
  ]);
  expect(shell.requestsOf(PROVE)).toEqual([
    { operation: PROVE, body: { password: PASSWORD } },
    { operation: PROVE, body: { password: PASSWORD, code: CODE } },
  ]);
  expect(shell.requestsOf(OTHERS)).toHaveLength(4);
});

test('sign_in_023_a_dialog_opened_after_one_closed_with_its_proof_under_way_opens_with_its_field_and_its_buttons_and_focus_on_the_password', async () => {
  await reopenedWithTheProofUnderWay();

  await waitFor(() => expect(document.activeElement).toBe(passwordOf()));
  expectNoCodeField();
  expectWaiting(passwordOf(), false);
  expect(continueButton().getAttribute('aria-disabled')).not.toBe('true');
  expect(cancelButton().hasAttribute('disabled')).toBe(false);
});

test('sign_in_030_cancel_in_a_dialog_opened_after_one_closed_with_its_proof_under_way_ends_the_request_that_waited_for_it', async () => {
  const { outcome } = await reopenedWithTheProofUnderWay();

  await userEvent.click(cancelButton());

  await waitFor(() => expect(outcome.ended).toBe(true));
  expect(outcome.failure).toEqual(answeredOf(PROOF));
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('sign_in_024_continue_sends_the_password_as_it_was_typed', async () => {
  const { shell } = await proofAsked([{ kind: 'waits' }]);

  await typeAndPress(passwordOf(), ' a ', continueButton);

  expect(shell.requestsOf(PROVE)).toEqual([{ operation: PROVE, body: { password: ' a ' } }]);
});

test('sign_in_024_enter_sends_the_password_with_the_code_or_the_recovery_code_as_typed_where_its_field_shows', async () => {
  const { shell } = await codeAsked([refusal(403, 'auth.wrong_second_factor'), { kind: 'waits' }]);

  await userEvent.keyboard('42{Enter}');
  await waitFor(() => expect(within(dialog()).getByText(WRONG_CODE)).toBeDefined());
  await userEvent.click(within(dialog()).getByRole('link', { name: 'Use a recovery code' }));
  await userEvent.type(recoveryField(), ' k7qm 3xdt{Enter}');

  expect(shell.requestsOf(PROVE)).toEqual([
    { operation: PROVE, body: { password: PASSWORD } },
    { operation: PROVE, body: { password: PASSWORD, code: '42' } },
    { operation: PROVE, body: { password: PASSWORD, recovery_code: ' k7qm 3xdt' } },
  ]);
});

test('sign_in_024_while_continue_is_under_way_it_works_and_the_fields_the_link_and_cancel_wait_and_esc_closes_nothing', async () => {
  // Each field of a code, the link that shows it where the boxes show first, and the link beside it.
  for (const [field, typed, shownBy, link] of [
    [codeBoxes, CODE, null, 'Use a recovery code'],
    [recoveryField, RECOVERY, 'Use a recovery code', 'Use the authenticator app'],
  ] as const) {
    const { shell } = await codeAsked([{ kind: 'waits' }]);
    if (shownBy !== null) {
      await userEvent.click(within(dialog()).getByRole('link', { name: shownBy }));
    }

    await userEvent.type(field(), `${typed}{Enter}`);
    await expectNoPressTaken(userEvent.setup(), continueButton(), () => shell.requestsOf(PROVE).length, 2);
    await userEvent.keyboard('{Escape}');

    expect(dialog()).toBeDefined();
    expect(continueButton().getAttribute('aria-disabled')).toBe('true');
    expectWaiting(passwordOf(), true);
    expect(within(dialog()).getByRole('button', { name: 'Show password' }).hasAttribute('disabled')).toBe(
      true,
    );
    expectWaiting(field(), true);
    expect(within(dialog()).getByRole('link', { name: link }).getAttribute('aria-disabled')).toBe('true');
    expect(cancelButton().hasAttribute('disabled')).toBe(true);
    expect(shell.requestsOf(PROVE)).toHaveLength(2);
    await expectAccessible(dialog());
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_024_the_answer_of_a_proof_whose_dialog_closed_leaves_the_next_dialog_s_proof_under_way', async () => {
  const { shell, outcome } = await reopenedWithTheProofUnderWay();
  await proveWith();
  expect(shell.requestsOf(PROVE)).toHaveLength(2);

  // The oldest proof that waits is the one of the dialog that closed.
  await act(async () => shell.answerWaiting(PROVE, PROVED));

  expect(continueButton().getAttribute('aria-disabled')).toBe('true');
  expectWaiting(passwordOf(), true);
  expect(cancelButton().hasAttribute('disabled')).toBe(true);
  expect(outcome.ended).toBe(false);
  await act(async () => shell.answerWaiting(PROVE, PROVED));
  await waitFor(() => expect(outcome.ended).toBe(true));
  expect(outcome.answer).toEqual({ operation: OTHERS, status: 204, body: null });
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('sign_in_025_a_proof_that_passed_holds_its_session_closes_the_dialog_and_sends_each_request_that_waited_again', async () => {
  const { shell, outcomes } = await twoWaiting([PROVED]);

  await proveWith();

  await waitFor(() => expect(allEnded(outcomes)).toBe(true));
  expect(outcomes.map((outcome) => outcome.answer)).toEqual([
    { operation: OTHERS, status: 204, body: null },
    { operation: OTHERS, status: 204, body: null },
  ]);
  expect(shell.requestsOf(OTHERS)).toHaveLength(4);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByText(`Signed in as ${PROVED_USER}`)).toBeDefined();
});

test('sign_in_025_focus_goes_back_to_what_held_it_when_the_dialog_opened', async () => {
  const { outcome, control } = await proofAsked([PROVED]);

  await proveWith();

  await waitFor(() => expect(outcome.ended).toBe(true));
  await waitFor(() => expect(document.activeElement).toBe(control));
});

/**
 * Fails unless the line `line` stands right under the dialog's heading, as `expectRightUnder` reads
 * it: the place of the dialog's line, which the line of a code's field takes (SIGN_IN-026).
 */
function expectLineInPlace(line: string): void {
  expectRightUnder(
    within(dialog()).getByText(line),
    within(dialog()).getByRole('heading', { name: "Confirm it's you" }),
  );
}

test('sign_in_026_a_refusal_for_the_second_factor_shows_the_code_boxes_under_the_password_which_keeps_what_was_typed', async () => {
  await codeAsked([{ kind: 'waits' }]);

  expect(within(dialog()).queryByText(LINE)).toBeNull();
  expectLineInPlace(APP_LINE);
  expect(passwordOf().value).toBe(PASSWORD);
  expectRightUnder(within(dialog()).getByText('Code from your authenticator app'), passwordRow(dialog()));
  expectRightUnder(within(dialog()).getByRole('link', { name: 'Use a recovery code' }), codeBoxes());
  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
  await expectAccessible(dialog());
});

test('sign_in_026_the_six_boxes_take_six_characters_and_no_seventh', async () => {
  await codeAsked([{ kind: 'waits' }]);

  await expectSixBoxes(codeBoxes);
});

test('sign_in_026_the_links_show_the_field_of_a_recovery_code_and_the_boxes_again_and_focus_goes_to_the_field_that_shows', async () => {
  await codeAsked([{ kind: 'waits' }]);

  await userEvent.click(within(dialog()).getByRole('link', { name: 'Use a recovery code' }));
  expectLineInPlace(RECOVERY_LINE);
  expect(within(dialog()).queryByText(APP_LINE)).toBeNull();
  expect(recoveryField().placeholder).toBe('XXXX-XXXX-XXXX-XXXX-XXXX-XXXX');
  expect(within(dialog()).queryByLabelText('Code from your authenticator app')).toBeNull();
  expectRightUnder(within(dialog()).getByText('Recovery code'), passwordRow(dialog()));
  expectRightUnder(
    within(dialog()).getByRole('link', { name: 'Use the authenticator app' }),
    recoveryField(),
  );
  expect(within(dialog()).queryByRole('link', { name: 'Use a recovery code' })).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(recoveryField()));
  await expectAccessible(dialog());

  await userEvent.click(within(dialog()).getByRole('link', { name: 'Use the authenticator app' }));
  expectLineInPlace(APP_LINE);
  expect(within(dialog()).queryByText(RECOVERY_LINE)).toBeNull();
  expect(within(dialog()).queryByLabelText('Recovery code')).toBeNull();
  expect(within(dialog()).getByRole('link', { name: 'Use a recovery code' })).toBeDefined();
  expect(within(dialog()).queryByRole('link', { name: 'Use the authenticator app' })).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
});

test('sign_in_026_the_field_of_a_recovery_code_gives_no_copy_and_no_cut_of_what_it_holds', async () => {
  await recoveryAsked([{ kind: 'waits' }]);
  await userEvent.type(recoveryField(), RECOVERY);

  expectNoCopyAndNoCut(recoveryField());
  expect(recoveryField().value).toBe(RECOVERY);
});

test('sign_in_026_where_the_field_of_a_recovery_code_shows_the_refusal_leaves_it_and_focus_goes_to_it', async () => {
  await recoveryAsked([SECOND_FACTOR, { kind: 'waits' }]);
  await userEvent.click(continueButton());

  await waitFor(() => expect(document.activeElement).toBe(recoveryField()));
  expect(within(dialog()).getByText(RECOVERY_LINE)).toBeDefined();
});

test('sign_in_030_cancel_closes_the_dialog_each_request_that_waited_ends_as_answered_and_focus_goes_back', async () => {
  const { shell, outcomes, control } = await twoWaiting([PROVED]);

  await userEvent.click(cancelButton());

  await waitFor(() => expect(allEnded(outcomes)).toBe(true));
  const given = answeredOf(PROOF);
  expect(outcomes.map((outcome) => outcome.failure)).toEqual([given, given]);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(shell.requestsOf(PROVE)).toEqual([]);
  expect(shell.requestsOf(OTHERS)).toHaveLength(2);
  await waitFor(() => expect(document.activeElement).toBe(control));
});

test('sign_in_030_a_press_outside_the_dialog_closes_nothing', async () => {
  const { outcome } = await proofAsked([{ kind: 'waits' }]);

  await userEvent.click(document.body);

  expect(dialog()).toBeDefined();
  await new Promise((turned) => setTimeout(turned));
  expect(outcome.ended).toBe(false);
  // The test leaves no dialog open, which React Aria's scopes of focus would hold for the next.
  await userEvent.click(cancelButton());
  await waitFor(() => expect(outcome.ended).toBe(true));
});

test('sign_in_030_esc_closes_the_dialog_and_focus_goes_back_to_what_held_it', async () => {
  const { outcome, control } = await proofAsked([{ kind: 'waits' }]);

  await userEvent.keyboard('{Escape}');

  await waitFor(() => expect(outcome.ended).toBe(true));
  expect(outcome.failure).toEqual(answeredOf(PROOF));
  expect(screen.queryByRole('dialog')).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(control));
});

test('sign_in_030_focus_goes_back_to_what_held_it_as_the_dialog_opened_also_where_the_one_before_still_fades_out', async () => {
  const { shell } = await proofAsked([]);
  shell.replies(OTHERS, PROOF, ENDED);
  const fade = deferred<void>();
  const animations = vi
    .spyOn(Element.prototype, 'getAnimations')
    .mockReturnValue([{ playState: 'running', finished: fade.promise } as never]);
  await userEvent.keyboard('{Escape}');
  animations.mockRestore();
  act(() => passwordOf().blur());

  const control = focusedControl();
  sendOthers();
  await waitFor(() => expect(document.activeElement).toBe(passwordOf()));
  await act(async () => fade.resolve());
  await userEvent.click(cancelButton());

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(control));
});

test('sign_in_031_a_session_that_ends_while_the_dialog_is_open_closes_it_and_each_request_that_waited_ends_as_answered', async () => {
  const { shell, outcomes } = await twoWaiting([{ kind: 'waits' }]);

  await act(async () => shell.send('session_ended', null));

  await waitFor(() => expect(allEnded(outcomes)).toBe(true));
  const given = answeredOf(PROOF);
  expect(outcomes.map((outcome) => outcome.failure)).toEqual([given, given]);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
});

test('sign_in_031_a_proof_whose_session_ended_on_its_way_closes_the_dialog_and_holds_nothing', async () => {
  const { shell, outcome } = await proofAsked([{ kind: 'waits' }]);
  await proveWith();

  await act(async () => shell.send('session_ended', null));
  await act(async () => shell.answerWaiting(PROVE, PROVED));

  await waitFor(() => expect(outcome.ended).toBe(true));
  expect(outcome.failure).toEqual(answeredOf(PROOF));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.queryByText(`Signed in as ${PROVED_USER}`)).toBeNull();
  expect(shell.requestsOf(OTHERS)).toHaveLength(1);
});

test('sign_in_031_where_the_window_holds_no_session_the_request_ends_as_answered_and_no_dialog_opens', async () => {
  const { shell } = await signInShown();
  shell.replies(OTHERS, PROOF, ENDED);

  const outcome = sendOthers();

  await waitFor(() => expect(outcome.ended).toBe(true));
  expect(outcome.failure).toEqual(answeredOf(PROOF));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(shell.requestsOf(OTHERS)).toHaveLength(1);
});

test('sign_in_002_confirm_its_you_shows_and_hides_its_password_with_show_password_which_has_its_tooltip', async () => {
  await proofAsked([{ kind: 'waits' }]);
  await userEvent.type(passwordOf(), PASSWORD);
  const show = within(dialog()).getByRole('button', { name: 'Show password' });
  expect(tooltip()).toBeNull();
  await tabTo(show);
  expect(tooltip()).toBe('Show password');
  expect(show.getAttribute('aria-pressed')).toBe('false');

  await userEvent.click(show);
  expect(passwordOf().type).toBe('text');
  expect(show.getAttribute('aria-pressed')).toBe('true');
  await expectAccessible(dialog());
  await userEvent.click(show);
  expect(passwordOf().type).toBe('password');
  expect(show.getAttribute('aria-pressed')).toBe('false');
  expect(passwordOf().value).toBe(PASSWORD);
});

test('sign_in_002_the_password_of_confirm_its_you_gives_no_copy_and_no_cut_whether_it_shows_or_not', async () => {
  await proofAsked([{ kind: 'waits' }]);
  await userEvent.type(passwordOf(), PASSWORD);

  for (const shows of [false, true]) {
    expectNoCopyAndNoCut(passwordOf(), `shows ${shows}`);
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Show password' }));
  }
});

test(
  'sign_in_032_the_window_gives_the_bridge_confirm_its_you_and_draws_it_once_over_the_screen_that_it_shows',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), owingTheSetup);
    shell.replies(START_SETUP, { kind: 'waits' });
    shell.replies(OTHERS, PROOF, ENDED);

    await startTheWindow();
    await startListens(shell);
    const areaOfTheWindow = await import('../shell');
    await waitFor(() => expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull());
    sendOthers(areaOfTheWindow.send);

    expect(await screen.findAllByRole('dialog', { name: "Confirm it's you" })).toHaveLength(1);
    // The screen stands outside the dialog, where React Aria hides it from a screen reader while the
    // dialog is open.
    expect(screen.getByRole('heading', { name: 'Set up two-step verification', hidden: true })).toBeDefined();
    await waitFor(() => expect(shell.requestsOf(START_SETUP)).toHaveLength(1));
  },
);
