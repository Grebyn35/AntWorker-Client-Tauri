import { waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { expectWaiting, expectWorking, waitLine } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { deferred, expectInOrder, expectRightUnder } from '../../tests/window/page';
import {
  askedAnew,
  cancelButton,
  codeBoxes,
  continueButton,
  dialog,
  PROVE,
  PROVED,
  passwordOf,
  proveWith,
  recoveryField,
} from '../../tests/window/proof';
import {
  expectToPassOnceAnswered,
  factorsOf,
  identitiesOf,
  PROVE_THROUGH,
  pageAsked,
  pageCame,
  throughAsked,
  throughButton,
} from '../../tests/window/provider_proof';
import { COMPANY, GITHUB, GOOGLE, type Pages, providerOf, withProviders } from '../../tests/window/providers';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { CODE, fieldErrors, RECOVERY, refusal } from '../../tests/window/sign_in';
import { read } from '../../tests/window/start';
import type { SignInProvider } from '../contract';

const linkOf = (name: string) => within(dialog()).getByRole('link', { name });
const againLink = () => linkOf('Open the browser again');

/** The line of a link that opened nothing, and those of a proof that failed with nothing to fix. */
const NOT_OPENED = "Couldn't open the browser again. Try again.";
const REFUSED = /^Couldn't confirm it's you\. Try again, or quote reference /;

/** Shows the code boxes of an account that has an authenticator app, whose proofs answer `proofs`, and gives them focus. */
async function codeAsked(...proofs: Reply[]) {
  const drawn = await pageCame({ factors: factorsOf(true), proofs });
  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
  return drawn;
}

/** Sends a code, and fails unless the dialog says that the proof failed, and the code boxes keep the code, unmarked. */
async function expectFailureWithTheCodeKept(): Promise<void> {
  await userEvent.keyboard(`${CODE}{Enter}`);
  expect(await within(dialog()).findByText(REFUSED)).toBeDefined();
  expect(codeBoxes().value).toBe(CODE);
  expect(codeBoxes().getAttribute('aria-invalid')).not.toBe('true');
}

test('sign_in_088_a_link_that_opened_nothing_says_so_above_the_buttons_until_the_next_press', async () => {
  const { shell } = await pageAsked();
  shell.answer('open_provider_again', () => Promise.reject('not_opened'));

  await userEvent.click(againLink());
  const says = await within(dialog()).findByText(NOT_OPENED);
  expect(says.closest('[role="alert"]')).not.toBeNull();
  expectInOrder(againLink(), says, cancelButton());

  shell.answer('open_provider_again', () => null);
  await userEvent.click(againLink());
  expect(within(dialog()).queryByText(NOT_OPENED)).toBeNull();
});

test('sign_in_088_the_line_of_a_link_that_opened_nothing_goes_once_the_page_has_ended', async () => {
  for (const ends of ['came', 'came for an app', 'cancelled'] as const) {
    const { shell, pages } = await pageAsked({ factors: factorsOf(ends === 'came for an app') });
    shell.answer('open_provider_again', () => Promise.reject('not_opened'));
    await userEvent.click(againLink());
    await within(dialog()).findByText(NOT_OPENED);

    await (ends === 'cancelled' ? pages.failed(ends) : pages.came());

    expect(within(dialog()).queryByText(NOT_OPENED), ends).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_088_a_link_whose_failure_comes_once_the_page_has_answered_says_nothing', async () => {
  for (const app of [false, true]) {
    const { shell, pages } = await pageAsked({ factors: factorsOf(app) });
    const opening = deferred<null>();
    shell.answer('open_provider_again', () => opening.promise);
    await userEvent.click(againLink());
    await pages.came();

    await act(async () => opening.reject('not_opened'));

    expect(within(dialog()).queryByText(NOT_OPENED)).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_088_the_failure_of_a_press_that_comes_after_the_next_press_says_nothing', async () => {
  const { shell } = await pageAsked();
  const first = deferred<null>();
  shell.answer('open_provider_again', () => first.promise);
  await userEvent.click(againLink());
  shell.answer('open_provider_again', () => null);
  await userEvent.click(againLink());

  await act(async () => first.reject('not_opened'));

  expect(within(dialog()).queryByText(NOT_OPENED)).toBeNull();
});

test('sign_in_092_the_next_press_takes_away_the_line_of_a_failure_with_nothing_to_fix', async () => {
  const { pages } = await pageAsked();
  await pages.failed('refused');
  const failed = "Couldn't confirm it's you. Try again.";
  await within(dialog()).findByText(failed);

  await userEvent.click(await throughButton());
  await pages.failed('cancelled');

  await within(dialog()).findByText('Confirming through GitHub was cancelled.');
  expect(within(dialog()).queryByText(failed)).toBeNull();
});

/** Has the capabilities, which listed the three providers, be read again on `shell`, and list GitHub no more. */
async function goneOn(shell: StandInShell): Promise<void> {
  await act(async () => shell.send('feature_disabled', null));
  await waitFor(() => expect(within(dialog()).queryByRole('button', { name: /GitHub/ })).toBeNull());
}

/** The answers of the capabilities that list the three providers, and then `left`. */
const readsLeaving = (...left: SignInProvider[]) => [
  read(withProviders),
  read({ ...withProviders, sign_in_providers: left }),
];

/**
 * Has the API refuse the proof of GitHub's page for a feature that is off, and the capabilities read again then
 * list `left`, while the control that `focused` gives has focus, GitHub's button where none is given.
 */
async function providersLeft(
  password: boolean,
  left: SignInProvider[],
  focused?: () => HTMLElement,
): Promise<void> {
  const { shell } = await pageCame({
    identities: identitiesOf(password, 'github', 'google', 'company'),
    proofs: [{ kind: 'answered', code: 'request.feature_disabled' }],
    reads: readsLeaving(...left),
  });
  await waitFor(async () => expect(document.activeElement).toBe(await throughButton()));
  act(() => focused?.().focus());
  await goneOn(shell);
}

const ofProvider = (name: string) => within(dialog()).getByRole('button', { name: `Continue with ${name}` });

test('sign_in_087_where_the_provider_whose_button_has_focus_goes_focus_is_where_it_starts', async () => {
  for (const [password, left, starts] of [
    [false, [], cancelButton],
    [false, [GOOGLE], () => ofProvider('Google')],
    [false, [COMPANY, GOOGLE], () => ofProvider('Company SSO')],
    [true, [GOOGLE], passwordOf],
  ] as const) {
    await providersLeft(password, [...left]);

    await waitFor(() => expect(document.activeElement).toBe(starts()));
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_087_where_the_one_provider_goes_whose_button_has_focus_focus_is_where_it_starts', async () => {
  for (const [left, starts] of [
    [[], cancelButton],
    [[GOOGLE], () => ofProvider('Google')],
    [[GOOGLE, COMPANY], () => ofProvider('Google')],
  ] as const) {
    const { shell } = await throughAsked({
      identities: identitiesOf(false, 'github', 'google', 'company'),
      reads: [
        read({ ...withProviders, sign_in_providers: [GITHUB] }),
        read({ ...withProviders, sign_in_providers: [...left] }),
      ],
    });
    await waitFor(async () => expect(document.activeElement).toBe(await throughButton()));

    await goneOn(shell);

    await waitFor(() => expect(document.activeElement).toBe(starts()));
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_087_where_a_provider_goes_whose_button_has_no_focus_focus_stays', async () => {
  for (const [password, left, focused] of [
    [false, [], cancelButton],
    [false, [GOOGLE], cancelButton],
    [false, [GOOGLE, COMPANY], cancelButton],
    [false, [GOOGLE, COMPANY], () => ofProvider('Company SSO')],
    [true, [GOOGLE, COMPANY], () => ofProvider('Company SSO')],
    [true, [], cancelButton],
  ] as const) {
    await providersLeft(password, [...left], focused);

    await settled();
    expect(document.activeElement).toBe(focused());
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_087_where_providers_come_focus_stays_where_it_is_and_goes_on_from_the_one_that_was_alone', async () => {
  for (const [listed, focused, then] of [
    [[GOOGLE], cancelButton, cancelButton],
    [[GOOGLE], () => ofProvider('Google'), () => ofProvider('GitHub')],
    [[], cancelButton, cancelButton],
    [[COMPANY, GOOGLE], () => ofProvider('Google'), () => ofProvider('Google')],
  ] as const) {
    const { shell } = await throughAsked({
      identities: identitiesOf(false, 'github', 'google', 'company'),
      // One that the account isn't connected to has the dialog read what it is.
      reads: [
        read({ ...withProviders, sign_in_providers: [providerOf('gitlab', 'GitLab'), ...listed] }),
        read(withProviders),
      ],
    });
    await waitFor(() => expect(cancelButton()).toBeDefined());
    await waitFor(() =>
      expect(within(dialog()).queryByText(/^Confirm through|^Nothing that/)).not.toBeNull(),
    );
    await settled();
    act(() => focused().focus());

    await act(async () => shell.send('feature_disabled', null));
    await throughButton();
    await settled();

    expect(document.activeElement).toBe(then());
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_087_of_several_providers_focus_is_on_the_first_where_the_one_that_was_pressed_before_isnt_it', async () => {
  const { shell, pages } = await throughAsked({
    identities: identitiesOf(false, 'github', 'google', 'company'),
    reads: readsLeaving(COMPANY, GOOGLE),
  });
  await userEvent.click(await throughButton('Google'));
  await pages.failed('refused');
  await waitFor(() => expect(document.activeElement).toBe(ofProvider('Google')));
  act(() => ofProvider('GitHub').focus());

  await goneOn(shell);

  await waitFor(() => expect(document.activeElement).toBe(ofProvider('Company SSO')));
});

test('sign_in_092_where_no_provider_is_left_the_line_says_why_all_the_same', async () => {
  for (const password of [true, false]) {
    const { shell, pages } = await pageAsked({
      identities: identitiesOf(password, 'github'),
      reads: readsLeaving(),
    });
    await act(async () => shell.send('feature_disabled', null));
    await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2));

    await pages.failed('cancelled');

    const says = await within(dialog()).findByText('Confirming through GitHub was cancelled.');
    expect(says.getAttribute('role')).toBe('status');
    expectInOrder(says, cancelButton());
    expect(within(dialog()).queryByRole('button', { name: /^Continue with/ })).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_089_the_answer_of_a_proof_whose_dialog_closed_leaves_the_next_dialog_s_proof_under_way', async () => {
  const { shell, pages } = await pageCame();
  const outcome = await askedAnew(shell);
  shell.replies(PROVE_THROUGH, { kind: 'waits' });
  await userEvent.click(await throughButton());
  await pages.came();
  expect(shell.requestsOf(PROVE_THROUGH)).toHaveLength(2);

  // The oldest proof that waits is the one of the dialog that closed.
  await act(async () => shell.answerWaiting(PROVE_THROUGH, PROVED));

  await expectToPassOnceAnswered(shell, outcome);
});

test('sign_in_091_field_errors_of_the_code_that_doesnt_show_are_a_failure_with_nothing_to_fix', async () => {
  await codeAsked(fieldErrors('/recovery_code'), fieldErrors('/second_factor_code'));
  await expectFailureWithTheCodeKept();

  await userEvent.click(linkOf('Use a recovery code'));
  await waitFor(() => expect(document.activeElement).toBe(recoveryField()));
  await userEvent.keyboard(`${RECOVERY}{Enter}`);

  await waitFor(() => expectWorking(continueButton(), false));
  expect(within(dialog()).getByText(REFUSED)).toBeDefined();
  expect(recoveryField().value).toBe(RECOVERY);
  expect(recoveryField().getAttribute('aria-invalid')).toBeNull();
  undrawAndRemoveStandInShell();

  // Nor does a proof that held no code show the boxes for one that names their field.
  await pageCame({ proofs: [fieldErrors('/second_factor_code')] });
  expect(await within(dialog()).findByText(REFUSED)).toBeDefined();
  expect(within(dialog()).queryByLabelText('Code from your authenticator app')).toBeNull();
});

test('sign_in_092_the_line_of_a_provider_that_the_api_doesnt_know_shows_once_the_capabilities_are_read_again', async () => {
  for (const app of [false, true]) {
    const { shell } = await pageCame({
      factors: factorsOf(app),
      proofs: [refusal(404, 'auth.provider_not_found')],
      reads: [read(withProviders), { kind: 'waits' }],
    });
    if (app) {
      await userEvent.keyboard(`${CODE}{Enter}`);
    }
    await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2));

    expect(within(dialog()).queryByText("Confirming it's you") === null).toBe(app);
    expect(within(dialog()).queryByRole('alert')).toBeNull();
    const left = read({ ...withProviders, sign_in_providers: [GOOGLE] });
    await act(async () => shell.answerWaiting('GET /v1/capabilities', left));

    expectInOrder(passwordOf(), await within(dialog()).findByText(REFUSED), cancelButton());
    undrawAndRemoveStandInShell();
  }
});

/** Has the password's proof get `reply` beside GitHub's button, and gives the dialog as {@link throughAsked} does. */
async function passwordAnswered(...replies: Reply[]) {
  const drawn = await throughAsked();
  drawn.shell.replies(PROVE, ...replies);
  await throughButton();
  await proveWith();
  return drawn;
}

/** Presses GitHub's button, whose page the person then cancels, and waits for the line that says so. */
async function pageCancelled({ pages }: { readonly pages: Pages }): Promise<void> {
  await userEvent.click(await throughButton());
  await pages.failed('cancelled');
  await within(dialog()).findByText('Confirming through GitHub was cancelled.');
}

test('sign_in_027_the_mark_of_the_password_is_there_again_after_a_page_that_gave_nothing', async () => {
  const drawn = await passwordAnswered(refusal(403, 'auth.wrong_password'));
  await within(dialog()).findByText('That password is not right.');

  await pageCancelled(drawn);

  expect(within(dialog()).getByText('That password is not right.')).toBeDefined();
  expect(passwordOf().getAttribute('aria-invalid')).toBe('true');
});

test('sign_in_028_the_password_and_continue_wait_on_after_a_page_that_gave_nothing', async () => {
  const drawn = await passwordAnswered(TOO_MANY);
  await waitFor(() => expectWaiting(continueButton(), true));

  await pageCancelled(drawn);

  expect(waitLine().textContent).toMatch(/^Too many tries\. You can try again in \d+ minutes\.$/);
  expectWaiting(continueButton(), true);
  expectWaiting(passwordOf(), true);
});

test('sign_in_029_the_next_press_of_either_proof_takes_the_line_of_a_failure_away', async () => {
  const drawn = await passwordAnswered(INTERNAL_ERROR, { kind: 'waits' });
  await within(dialog()).findByText(REFUSED);

  await pageCancelled(drawn);
  expect(within(dialog()).queryByText(REFUSED)).toBeNull();

  await userEvent.click(await throughButton());
  await drawn.pages.failed('refused');
  await within(dialog()).findByText("Couldn't confirm it's you. Try again.");
  await userEvent.click(continueButton());
  expectWorking(continueButton(), true);
  expect(within(dialog()).queryByRole('alert')).toBeNull();
});

test('sign_in_028_the_providers_buttons_take_a_press_while_continue_waits_after_too_many_passwords', async () => {
  const { shell } = await passwordAnswered(TOO_MANY);
  await waitFor(() => expectWaiting(continueButton(), true));

  expectWaiting(await throughButton(), false);
  await userEvent.click(await throughButton());

  expect(shell.inputsOf('continue_with')).toMatchObject([{ provider: 'github' }]);
});

test('sign_in_093_an_account_with_no_password_reads_a_failure_above_the_buttons', async () => {
  for (const providers of [['github'], ['github', 'google']]) {
    const { pages } = await pageCame({
      identities: identitiesOf(false, ...providers),
      proofs: [INTERNAL_ERROR],
    });
    expectInOrder(await within(dialog()).findByText(REFUSED), cancelButton());

    await userEvent.click(await throughButton());
    await pages.failed('refused');
    const says = await within(dialog()).findByText("Couldn't confirm it's you. Try again.");
    expectInOrder(says, cancelButton());
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_093_too_many_tries_have_each_of_several_providers_of_an_account_with_no_password_wait', async () => {
  await pageCame({ identities: identitiesOf(false, 'github', 'google'), proofs: [TOO_MANY] });

  expectWaiting(await throughButton('GitHub'), true);
  expectWaiting(await throughButton('Google'), true);
  expect(waitLine().textContent).toMatch(/^Too many tries\. Try again in \d+ minutes\.$/);
  expectRightUnder(waitLine(), await throughButton('Google'));
});

test('sign_in_093_a_code_stays_where_the_api_asks_for_one_beside_the_one_that_it_got', async () => {
  await codeAsked(refusal(403, 'auth.second_factor_required'));

  await expectFailureWithTheCodeKept();
});
