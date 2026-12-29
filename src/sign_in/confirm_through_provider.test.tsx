import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import {
  closedFading,
  expectDisabled,
  expectWaiting,
  focusComesBackTo,
  tabTo,
} from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  expectAccessible,
  expectInOrder,
  expectNoBars,
  expectRightUnder,
  expectStillBars,
} from '../../tests/window/page';
import {
  cancelButton,
  codeBoxes,
  continueButton,
  dialog,
  LINE,
  OTHERS,
  PROOF,
  PROVE,
  PROVED,
  PROVED_USER,
  passwordOf,
  proveWith,
  sendOthers,
} from '../../tests/window/proof';
import {
  expectToPassOnceAnswered,
  factorsOf,
  IDENTITIES,
  identitiesOf,
  PROVE_THROUGH,
  pageAsked,
  pageCame,
  SECOND_FACTORS,
  throughAsked,
  throughButton,
} from '../../tests/window/provider_proof';
import { answerOf, GITHUB, providerOf, withProviders } from '../../tests/window/providers';
import { aSession, read, signedIn } from '../../tests/window/start';

/** The names of the buttons that the dialog shows, in their order. */
const buttons = () =>
  within(dialog())
    .getAllByRole('button')
    .map((button) => button.getAttribute('aria-label') ?? button.textContent);

const ofDialog = (words: string | RegExp) => within(dialog()).getByText(words);

test('sign_in_086_while_the_ways_of_the_account_are_read_still_bars_show_and_cancel_alone_takes_a_press', async () => {
  const { shell, root } = await throughAsked({ identities: { kind: 'waits' }, factors: { kind: 'waits' } });

  expect(shell.requestsOf(IDENTITIES)).toEqual([{ operation: IDENTITIES }]);
  expect(shell.requestsOf(SECOND_FACTORS)).toEqual([{ operation: SECOND_FACTORS }]);
  expectStillBars(dialog());
  expect(buttons()).toEqual(['Cancel']);
  expect(within(dialog()).queryByLabelText('Password')).toBeNull();
  await expectAccessible(root, true);

  await act(async () => shell.answerWaiting(IDENTITIES, identitiesOf(true, 'github')));
  expectStillBars(dialog());
  await act(async () => shell.answerWaiting(SECOND_FACTORS, factorsOf(false)));
  expectNoBars(dialog());
  await waitFor(() => expect(document.activeElement).toBe(passwordOf()));
});

test('sign_in_086_the_still_bars_show_until_the_identities_are_read_too', async () => {
  const { shell } = await throughAsked({
    identities: { kind: 'waits' },
    session: { kind: 'signed_in', session: { ...aSession, provider: 'github' } },
  });
  await waitFor(() => expect(shell.requestsOf(SECOND_FACTORS)).toHaveLength(1));
  await settled();

  expectStillBars(dialog());
  expect(buttons()).toEqual(['Cancel']);
  await act(async () => shell.answerWaiting(IDENTITIES, identitiesOf(false, 'github')));
  expect(buttons()).toEqual(['Cancel', 'Continue with GitHub']);
});

test('sign_in_086_cancel_that_has_focus_as_the_reads_end_keeps_it', async () => {
  for (const identities of [
    identitiesOf(true, 'github'),
    identitiesOf(false, 'github'),
    identitiesOf(false, 'github', 'google'),
    identitiesOf(false),
  ]) {
    const { shell, pages } = await throughAsked({ identities: { kind: 'waits' } });
    await tabTo(cancelButton());

    await act(async () => shell.answerWaiting(IDENTITIES, identities));
    await settled();

    expectNoBars(dialog());
    expect(document.activeElement).toBe(cancelButton());
    if (buttons().includes('Continue with GitHub')) {
      // Once alone: after a page that gave nothing, focus is on the provider's button.
      await userEvent.click(await throughButton());
      await pages.failed('refused');
      await waitFor(async () => expect(document.activeElement).toBe(await throughButton()));
    }
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_086_cancel_gives_the_action_up_while_the_ways_are_read', async () => {
  const { outcome } = await throughAsked({ identities: { kind: 'waits' } });

  await userEvent.click(cancelButton());

  await waitFor(() => expect(outcome.ended).toBe(true));
  expect(outcome.failure).toEqual({ kind: 'answered', code: 'request.reauthentication_required' });
});

test('sign_in_086_a_deployment_with_no_provider_that_the_app_can_ask_reads_nothing_and_shows_the_password_at_once', async () => {
  const web = providerOf('github', 'GitHub', ['https://app.example/callback']);

  const { shell } = await throughAsked({ reads: [read({ ...withProviders, sign_in_providers: [web] })] });

  expect(passwordOf()).toBeDefined();
  expect(buttons()).toEqual(['Show password', 'Cancel', 'Continue']);
  expect(shell.requestsOf(IDENTITIES)).toEqual([]);
  expect(shell.requestsOf(SECOND_FACTORS)).toEqual([]);
});

test('sign_in_086_where_the_identities_cant_be_read_the_password_and_the_provider_of_the_session_show', async () => {
  const through = { kind: 'signed_in', session: { ...aSession, provider: 'company' } } as const;
  for (const [session, shown] of [
    [through, ['Show password', 'Continue with Company SSO', 'Cancel', 'Continue']],
    [signedIn, ['Show password', 'Cancel', 'Continue']],
  ] as const) {
    await throughAsked({
      identities: { kind: 'answered', code: 'request.second_factor_setup_required' },
      session,
    });

    await waitFor(() => expect(buttons()).toEqual(shown));
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_086_the_provider_of_the_session_shows_no_button_where_the_identities_that_were_read_lack_it', async () => {
  await throughAsked({
    identities: identitiesOf(true, 'github'),
    session: { kind: 'signed_in', session: { ...aSession, provider: 'company' } },
  });

  await waitFor(() =>
    expect(buttons()).toEqual(['Show password', 'Continue with GitHub', 'Cancel', 'Continue']),
  );
});

test('sign_in_086_where_the_second_factors_cant_be_read_the_account_counts_as_one_with_no_app', async () => {
  const { shell } = await pageCame({ factors: INTERNAL_ERROR });

  expect(shell.requestsOf(PROVE_THROUGH)).toEqual([{ operation: PROVE_THROUGH, body: answerOf('github') }]);
});

test('sign_in_087_an_account_with_a_password_and_providers_shows_those_under_it_that_it_is_connected_to', async () => {
  const { root } = await throughAsked({ identities: identitiesOf(true, 'company', 'gitlab', 'github') });
  await throughButton();

  expectInOrder(
    ofDialog(LINE),
    passwordOf(),
    ofDialog('or'),
    await throughButton('GitHub'),
    await throughButton('Company SSO'),
    cancelButton(),
    continueButton(),
  );
  expect(within(dialog()).queryByRole('button', { name: 'Continue with Google' })).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(passwordOf()));
  await expectAccessible(root, true);
});

test('sign_in_087_a_provider_that_the_account_is_connected_to_and_this_app_cant_ask_shows_no_button', async () => {
  const web = providerOf('google', 'Google', ['https://app.example/callback']);

  await throughAsked({
    identities: identitiesOf(true, 'github', 'google'),
    reads: [read({ ...withProviders, sign_in_providers: [GITHUB, web] })],
  });

  expect(await throughButton()).toBeDefined();
  expect(within(dialog()).queryByRole('button', { name: 'Continue with Google' })).toBeNull();
});

test('sign_in_087_focus_goes_where_it_starts_also_where_a_screen_reader_pressed_what_asks_for_the_proof', async () => {
  for (const [identities, focused] of [
    [identitiesOf(true, 'github'), passwordOf],
    [identitiesOf(false, 'github'), () => within(dialog()).getByRole('button', { name: /^Continue with/ })],
    [identitiesOf(false), cancelButton],
  ] as const) {
    await throughAsked({ identities, byScreenReader: true });
    await waitFor(() => expectNoBars(dialog()));

    await waitFor(() => expect(document.activeElement).toBe(focused()));
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_087_an_account_with_a_password_alone_shows_no_provider', async () => {
  await throughAsked({ identities: identitiesOf(true) });

  await waitFor(() => expect(buttons()).toEqual(['Show password', 'Cancel', 'Continue']));
  expect(within(dialog()).queryByText('or')).toBeNull();
});

test('sign_in_087_an_account_with_no_password_confirms_through_its_provider_whose_button_has_focus', async () => {
  const { root } = await throughAsked({ identities: identitiesOf(false, 'github') });

  const button = await throughButton();
  expect(
    ofDialog('Confirm through GitHub to continue. Your browser opens, then brings you back here.'),
  ).toBeDefined();
  expect(buttons()).toEqual(['Cancel', 'Continue with GitHub']);
  expect(within(dialog()).queryByRole('status')).toBeNull();
  expect(within(dialog()).queryByLabelText('Password')).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(button));
  await expectAccessible(root, true);
});

test('sign_in_087_an_account_with_no_password_and_several_providers_or_none_that_the_app_can_ask_says_so', async () => {
  await throughAsked({ identities: identitiesOf(false, 'github', 'google') });
  const first = await throughButton();
  expect(
    ofDialog('Confirm through a provider to continue. Your browser opens, then brings you back here.'),
  ).toBeDefined();
  expect(buttons()).toEqual(['Continue with GitHub', 'Continue with Google', 'Cancel']);
  expectInOrder(ofDialog(/^Confirm through a provider/), first);
  expect(within(dialog()).queryByText('or')).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(first));
  undrawAndRemoveStandInShell();

  await throughAsked({ identities: identitiesOf(false, 'gitlab') });
  expect(
    await within(dialog()).findByText('Nothing that this account signs in with can be used in this app.'),
  ).toBeDefined();
  expect(buttons()).toEqual(['Cancel']);
  await waitFor(() => expect(document.activeElement).toBe(cancelButton()));
});

test('sign_in_088_the_dialog_waits_for_the_page_with_the_link_that_opens_it_again_and_cancel', async () => {
  const { shell, root } = await pageAsked();

  expect(shell.inputsOf('continue_with')).toMatchObject([{ provider: 'github' }]);
  const status = ofDialog('Waiting for GitHub in your browser.');
  const again = within(dialog()).getByRole('link', { name: 'Open the browser again' });
  expectInOrder(status, again, cancelButton());
  expect(buttons()).toEqual(['Cancel']);
  expect(within(dialog()).queryByLabelText('Password')).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(again));
  await expectAccessible(root, true);

  expect(within(dialog()).queryByRole('alert')).toBeNull();
  await userEvent.click(again);
  expect(shell.inputsOf('open_provider_again')).toHaveLength(1);
  expect(within(dialog()).queryByRole('alert')).toBeNull();
});

test('sign_in_088_of_several_providers_the_one_that_was_pressed_opens_and_says_how_it_ended', async () => {
  const { shell, pages } = await throughAsked({ identities: identitiesOf(false, 'github', 'google') });

  for (const [at, name] of ['Google', 'GitHub'].entries()) {
    await userEvent.click(await throughButton(name));
    expect(shell.inputsOf('continue_with')[at]).toMatchObject({ provider: name.toLowerCase() });
    expect(ofDialog(`Waiting for ${name} in your browser.`)).toBeDefined();
    await pages.failed('cancelled');

    const says = await within(dialog()).findByText(`Confirming through ${name} was cancelled.`);
    expectRightUnder(says, await throughButton('Google'));
    await waitFor(async () => expect(document.activeElement).toBe(await throughButton(name)));
  }
});

test('sign_in_088_an_answer_of_the_page_that_comes_while_the_dialog_fades_out_sends_nothing', async () => {
  const { shell, pages } = await pageAsked();
  const endTheFade = await closedFading(() => userEvent.keyboard('{Escape}'));

  await pages.came();

  expect(shell.requestsOf(PROVE_THROUGH)).toEqual([]);
  await endTheFade();
});

test('sign_in_088_cancel_and_esc_give_the_page_and_the_action_up_and_focus_goes_back', async () => {
  for (const close of [() => userEvent.click(cancelButton()), () => userEvent.keyboard('{Escape}')]) {
    const { shell, pages, outcome, control } = await pageAsked();

    await close();

    await waitFor(() => expect(outcome.ended).toBe(true));
    expect(outcome.failure).toEqual({ kind: 'answered', code: 'request.reauthentication_required' });
    await focusComesBackTo(() => control);
    expect(shell.inputsOf('give_up_provider')).toHaveLength(1);
    await pages.came();
    expect(shell.requestsOf(PROVE_THROUGH)).toEqual([]);
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_089_what_the_page_gave_proves_who_the_person_is_and_the_action_is_sent_again', async () => {
  const { shell, outcome } = await pageCame({ identities: identitiesOf(false, 'github') });

  expect(shell.requestsOf(PROVE_THROUGH)).toEqual([{ operation: PROVE_THROUGH, body: answerOf('github') }]);
  expect(ofDialog("Confirming it's you").getAttribute('role')).toBe('status');
  expectWaiting(within(dialog()).getByRole('link', { name: 'Open the browser again' }), true);

  await expectToPassOnceAnswered(shell, outcome);
  expect(await screen.findByText(`Signed in as ${PROVED_USER}`)).toBeDefined();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

test('sign_in_089_an_answer_that_comes_once_the_dialog_has_closed_changes_nothing', async () => {
  const { shell } = await pageCame();

  await act(() => shell.send('session_ended', null));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await act(async () => shell.answerWaiting(PROVE_THROUGH, PROVED));

  expect(screen.queryByText(`Signed in as ${PROVED_USER}`)).toBeNull();
  expect(screen.getByRole('heading', { name: 'Sign in' })).toBeDefined();
});

test('sign_in_087_the_password_proves_it_too_where_the_account_has_a_provider', async () => {
  const { shell, outcome } = await throughAsked();
  shell.replies(PROVE, PROVED);
  await throughButton();

  await proveWith();

  await waitFor(() => expect(outcome.ended).toBe(true));
  expect(shell.inputsOf('continue_with')).toEqual([]);
});

test('sign_in_087_while_the_proof_of_the_password_is_under_way_the_providers_buttons_are_disabled', async () => {
  const { shell } = await throughAsked();
  shell.replies(PROVE, { kind: 'waits' });
  await throughButton();

  await proveWith();

  expectDisabled(await throughButton(), true);
});

test('sign_in_086_the_ways_are_read_anew_each_time_that_the_dialog_opens', async () => {
  const { shell } = await throughAsked();
  await throughButton();
  await userEvent.click(cancelButton());
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(shell.requestsOf(IDENTITIES)).toHaveLength(1);

  shell.replies(OTHERS, PROOF);
  shell.replies(IDENTITIES, identitiesOf(false, 'google'));
  sendOthers();

  expect(await throughButton('Google')).toBeDefined();
  expect(buttons()).toEqual(['Cancel', 'Continue with Google']);
  expect(shell.requestsOf(IDENTITIES)).toHaveLength(2);
});

test('sign_in_090_an_account_with_an_app_is_asked_for_its_code_before_anything_is_sent', async () => {
  const { shell, root } = await pageCame({ factors: factorsOf(true) });

  expect(
    ofDialog("GitHub confirmed it's you. Enter the 6-digit code from your authenticator app to finish."),
  ).toBeDefined();
  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
  expect(within(dialog()).queryByRole('alert')).toBeNull();
  expect(buttons()).toEqual(['Cancel', 'Continue']);
  expect(shell.requestsOf(PROVE_THROUGH)).toEqual([]);
  await expectAccessible(root, true);
});
