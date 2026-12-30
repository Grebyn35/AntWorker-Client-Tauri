import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { failuresOfEachKind, TOO_MANY } from '../../tests/window/answers';
import {
  aFrameDrawn,
  closedFading,
  expectDisabled,
  expectNoPressTaken,
  expectWaiting,
  expectWorking,
  focusComesBackTo,
} from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { deferred, expectInOrder, toastOf } from '../../tests/window/page';
import { expectToastOf } from '../../tests/window/profile';
import { PROOF, PROVE, PROVED } from '../../tests/window/proof';
import { answerOf, GOOGLE, type Pages, pagesOn, withProviders } from '../../tests/window/providers';
import {
  BY_BOTH,
  BY_GITHUB,
  BY_PASSWORD,
  button,
  CONNECT,
  GITHUB_WAY,
  GITLAB_WAY,
  GOOGLE_WAY,
  hasButton,
  isGone,
  leaves,
  PASSWORD_WAY,
  presses,
  requestsSent,
  rowsOf,
  section,
  securityShown,
  WAYS,
  wayFrame,
  waysRead,
} from '../../tests/window/security';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { refusal } from '../../tests/window/sign_in';

/** The ways into an account with a password and Google, whose rows each have a button that removes it. */
const BY_GOOGLE_TOO = { password: PASSWORD_WAY, providers: [GOOGLE_WAY] };

/** The links that stand under the rows while the page of a provider is open. */
const link = (name: 'Open the browser again' | 'Cancel') => screen.getByRole('link', { name });

/**
 * Shows the page, whose ways are read once, and presses `Connect` of GitHub, for whose page the stand-in then
 * waits, and whose answer it gives `replies`.
 */
async function connecting(...replies: Reply[]): Promise<{ shell: StandInShell; pages: Pages }> {
  const shell = await securityShown({ ways: [waysRead(BY_GOOGLE_TOO), { kind: 'waits' }] });
  const pages = pagesOn(shell);
  shell.replies(CONNECT, ...replies);
  await presses('Connect GitHub');
  await screen.findByText('Waiting for GitHub in your browser.');
  return { shell, pages };
}

test('security_009_connect_asks_for_the_providers_page_and_says_that_it_waits_with_the_focus_kept', async () => {
  const { shell } = await connecting();

  expect(shell.inputsOf('continue_with')).toHaveLength(1);
  expect(shell.inputsOf('continue_with')[0]).toMatchObject({ provider: 'github' });
  const waits = screen.getByText('Waiting for GitHub in your browser.');
  expect(waits.closest('[role=status]')).not.toBeNull();
  expectInOrder(
    within(section('Sign-in methods')).getByRole('list'),
    waits,
    link('Open the browser again'),
    link('Cancel'),
  );
  expectWorking(button('Connect GitHub'), true);
  expect(document.activeElement).toBe(button('Connect GitHub'));
  for (const name of ['Change password', 'Remove password', 'Disconnect Google', 'Connect Company SSO']) {
    expectDisabled(button(name), true);
  }
  expectDisabled(button('Set up'), false);
});

test('security_009_open_the_browser_again_opens_the_page_once_more_and_says_where_it_didnt', async () => {
  const { shell } = await connecting();

  await userEvent.click(link('Open the browser again'));

  expect(shell.inputsOf('open_provider_again')).toHaveLength(1);
  await settled();
  expect(screen.queryByRole('alertdialog')).toBeNull();
  shell.answer('open_provider_again', () => Promise.reject('not_opened'));
  await userEvent.click(link('Open the browser again'));
  const toast = await waitFor(() => toastOf("Couldn't open the browser again"));
  expect(within(toast).getByText('Nothing was changed. Try again.')).toBeDefined();
});

test('security_009_cancel_gives_the_page_up_with_nothing_said_or_sent_and_the_focus_on_connect', async () => {
  const { shell, pages } = await connecting();

  await userEvent.click(link('Cancel'));

  expect(shell.inputsOf('give_up_provider')).toHaveLength(1);
  await focusComesBackTo(() => button('Connect GitHub'));
  expectWorking(button('Connect GitHub'), false);
  expectDisabled(button('Change password'), false);
  expect(screen.queryByText('Waiting for GitHub in your browser.')).toBeNull();
  await pages.came();
  await settled();
  expect(shell.requestsOf(CONNECT)).toEqual([]);
  const methods = within(section('Sign-in methods'));
  expect([methods.queryByRole('alert'), methods.queryByRole('status')]).toEqual([null, null]);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('security_009_a_press_that_opened_nothing_says_nothing_once_the_page_was_given_up', async () => {
  const { shell } = await connecting();
  const opens = deferred<null>();
  shell.answer('open_provider_again', () => opens.promise);
  await userEvent.click(link('Open the browser again'));
  await userEvent.click(link('Cancel'));

  await act(async () => opens.reject('not_opened'));

  await settled();
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('security_010_what_the_page_gave_connects_the_provider_whose_button_then_disconnects_it', async () => {
  const { shell, pages } = await connecting({ kind: 'waits' });

  await pages.came();

  expect(shell.requestsOf(CONNECT)).toEqual([{ operation: CONNECT, body: answerOf('github') }]);
  expect(screen.getByText('Connecting GitHub').closest('[role=status]')).not.toBeNull();
  for (const name of ['Open the browser again', 'Cancel'] as const) {
    expectWaiting(link(name), true);
  }
  expectWorking(button('Connect GitHub'), true);
  expectDisabled(button('Disconnect Google'), true);
  await act(async () =>
    shell.answerWaiting(CONNECT, waysRead({ ...BY_BOTH, providers: [...BY_BOTH.providers, GOOGLE_WAY] })),
  );
  await waitFor(() => expect(toastOf('GitHub connected')).toBeDefined());
  expect(rowsOf('Sign-in methods')[1]).toEqual(['GitHub', 'Connected on Apr 2, 2026', 'Disconnect']);
  expect(document.activeElement).toBe(button('Disconnect GitHub'));
  expect(screen.queryByText('Connecting GitHub')).toBeNull();
  expectDisabled(button('Disconnect Google'), false);
  // The answer has them read again (SECURITY-005).
  await requestsSent(shell, WAYS, 2);
});

test('security_010_a_provider_that_is_the_only_way_in_once_connected_gives_the_focus_to_the_first_button', async () => {
  const shell = await securityShown({
    ways: [waysRead({ password: null, providers: [GITLAB_WAY] }), { kind: 'waits' }],
  });
  const pages = pagesOn(shell);
  shell.replies(CONNECT, waysRead({ password: null, providers: [GITHUB_WAY, GITLAB_WAY] }));
  await presses('Connect GitHub');

  await pages.came();

  await waitFor(() => expect(toastOf('GitHub connected')).toBeDefined());
  expect(rowsOf('Sign-in methods')[1]).toEqual(['GitHub', 'Connected on Apr 2, 2026', 'Your only way in']);
  await focusComesBackTo(() => button('Add password'));
});

test('security_010_the_request_waits_for_the_proof_that_the_api_asks_for_and_goes_again', async () => {
  const { shell, pages } = await connecting(PROOF, waysRead(BY_BOTH));
  shell.replies(PROVE, PROVED);
  // Confirm it's you reads the account's ways too.
  shell.replies(WAYS, waysRead(BY_PASSWORD));
  const links = [link('Open the browser again'), link('Cancel')];

  await pages.came();

  const proof = await screen.findByRole('dialog', { name: "Confirm it's you" });
  expect(screen.getByText('Connecting GitHub')).toBeDefined();
  for (const each of links) {
    expectWaiting(each, true);
  }
  await userEvent.type(await within(proof).findByLabelText('Password'), 'a password{Enter}');
  await waitFor(() => expect(toastOf('GitHub connected')).toBeDefined());
  expect(shell.requestsOf(CONNECT)).toHaveLength(2);
});

test('security_010_the_focus_goes_from_a_link_to_the_button_of_the_row_also_under_the_proof', async () => {
  for (const [isProved, fades, name] of [
    [false, false, 'Connect GitHub'],
    [false, true, 'Connect GitHub'],
    [true, false, 'Disconnect GitHub'],
    [true, true, 'Disconnect GitHub'],
  ] as const) {
    const { shell, pages } = await connecting(PROOF, waysRead(BY_BOTH));
    shell.replies(PROVE, PROVED);
    shell.replies(WAYS, waysRead(BY_PASSWORD), waysRead(BY_BOTH));
    act(() => link('Open the browser again').focus());
    await aFrameDrawn();
    await pages.came();
    const proof = await screen.findByRole('dialog', { name: "Confirm it's you" });
    const field = await within(proof).findByLabelText('Password');
    const ends = () => userEvent.type(field, isProved ? 'a password{Enter}' : '{Escape}');

    if (fades) {
      const endTheFade = await closedFading(ends);
      await waitFor(() => expect(hasButton(name)).toBe(true));
      await endTheFade();
    } else {
      await ends();
    }

    await waitFor(() => expect(screen.queryByRole('dialog', { name: "Confirm it's you" })).toBeNull());
    await focusComesBackTo(() => button(name));
    undrawAndRemoveStandInShell();
  }
});

test('security_010_a_provider_that_is_connected_once_the_person_left_the_page_is_said_all_the_same', async () => {
  const { shell, pages } = await connecting({ kind: 'waits' });
  await pages.came();
  await leaves();

  await act(async () => shell.answerWaiting(CONNECT, waysRead(BY_BOTH)));

  await waitFor(() => expect(toastOf('GitHub connected')).toBeDefined());
});

test('security_011_where_the_page_gave_no_answer_a_line_says_why_until_the_next_press_of_a_connect', async () => {
  for (const [failure, line, role] of [
    ['unanswered', 'GitHub did not answer. Try again.', 'alert'],
    ['cancelled', 'Connecting GitHub was cancelled.', 'status'],
  ] as const) {
    const { shell, pages } = await connecting();

    await pages.failed(failure);

    const said = await screen.findByText(line);
    expect(said.getAttribute('role')).toBe(role);
    expectInOrder(within(section('Sign-in methods')).getByRole('list'), said);
    expect(hasButton('Connect GitHub')).toBe(true);
    expectWorking(button('Connect GitHub'), false);
    // Another button of the section leaves the line.
    await presses('Change password');
    await userEvent.keyboard('{Escape}');
    await isGone('Change password');
    expect(screen.getByText(line)).toBeDefined();
    await presses('Connect Company SSO');
    expect(screen.queryByText(line)).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(shell.requestsOf(CONNECT)).toEqual([]);
    undrawAndRemoveStandInShell();
  }
});

test('security_011_after_any_other_end_of_the_page_a_toast_says_that_it_couldnt_connect', async () => {
  for (const failure of ['unusable', 'not_listening', 'not_opened', 'refused'] as const) {
    const { pages } = await connecting();

    await pages.failed(failure);

    const toast = await waitFor(() => toastOf("Couldn't connect GitHub"));
    expect(within(toast).getByText('Nothing was changed. Try again.')).toBeDefined();
    expect(within(section('Sign-in methods')).queryByRole('alert')).toBeNull();
    await userEvent.click(within(toast).getByRole('button', { name: 'Close' }));
    undrawAndRemoveStandInShell();
  }
});

test('security_011_a_page_that_another_part_of_the_window_took_the_place_of_ends_with_nothing_said', async () => {
  const { shell, pages } = await connecting();

  await pages.failed('given_up');

  await settled();
  expectWorking(button('Connect GitHub'), false);
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(within(section('Sign-in methods')).queryByRole('alert')).toBeNull();
  expect(screen.queryByText(/GitHub did not answer|was cancelled/)).toBeNull();
  expect(shell.requestsOf(CONNECT)).toEqual([]);
});

test('security_012_a_refusal_that_the_person_can_mend_is_said_under_the_rows', async () => {
  for (const [failure, line, reads] of [
    [
      refusal(409, 'auth.identity_in_use'),
      'That GitHub account is connected to another account here. Use another one, or disconnect it there first.',
      1,
    ],
    [
      refusal(409, 'auth.provider_already_linked'),
      'Your account is connected to a GitHub account already.',
      2,
    ],
    [refusal(503, 'auth.provider_unavailable'), 'GitHub did not answer. Try again.', 1],
  ] as const) {
    const { shell, pages } = await connecting(failure);

    await pages.came();

    const said = await screen.findByText(line);
    expect(said.getAttribute('role')).toBe('alert');
    await requestsSent(shell, WAYS, reads);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('security_012_after_too_many_tries_each_connect_waits_with_a_line_that_says_when', async () => {
  const { pages } = await connecting(TOO_MANY);

  await pages.came();

  const line = await screen.findByText('Too many tries. Try again in 12 minutes.');
  expect(line.getAttribute('role')).toBe('status');
  expectInOrder(within(section('Sign-in methods')).getByRole('list'), line);
  for (const name of ['Connect GitHub', 'Connect Company SSO']) {
    expectWaiting(button(name), true);
  }
  expectWaiting(button('Disconnect Google'), false);
  await expectNoPressTaken(
    userEvent.setup(),
    button('Connect Company SSO'),
    () => screen.queryByText(/Waiting for/),
    null,
  );
  expectWaiting(button('Change password'), false);
});

test('security_012_any_other_failure_is_a_toast_and_a_provider_that_is_gone_has_the_capabilities_read_again', async () => {
  for (const failure of [
    ...failuresOfEachKind('request.reauthentication_required'),
    refusal(403, 'auth.provider_proof_rejected'),
  ]) {
    const { shell, pages } = await connecting(failure);
    const read = shell.requestsOf('GET /v1/capabilities').length;

    await pages.came();

    await expectToastOf(failure, "Couldn't connect GitHub");
    expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(read);
    expect(within(section('Sign-in methods')).queryByRole('alert')).toBeNull();
    undrawAndRemoveStandInShell();
  }
  const shell = await securityShown({
    offered: [withProviders, { ...withProviders, sign_in_providers: [GOOGLE] }],
  });
  const pages = pagesOn(shell);
  shell.replies(CONNECT, refusal(404, 'auth.provider_not_found'));
  await presses('Connect GitHub');
  await pages.came();
  await waitFor(() => expect(toastOf("Couldn't connect GitHub")).toBeDefined());
  await waitFor(() => expect(hasButton('Connect GitHub')).toBe(false));
  expect(hasButton('Connect Google')).toBe(true);
});

test('security_012_a_failure_that_comes_once_the_person_left_the_page_is_a_toast', async () => {
  for (const failure of [refusal(409, 'auth.identity_in_use'), TOO_MANY]) {
    const { shell, pages } = await connecting({ kind: 'waits' });
    await pages.came();
    await leaves();

    await act(async () => shell.answerWaiting(CONNECT, failure));

    const toast = await waitFor(() => toastOf("Couldn't connect GitHub"));
    await userEvent.click(within(toast).getByRole('button', { name: 'Close' }));
    undrawAndRemoveStandInShell();
  }
});

test('security_009_cancel_gives_the_focus_to_the_provider_that_was_asked_for_last', async () => {
  const { pages } = await connecting();
  await pages.failed('cancelled');

  await presses('Connect Company SSO');
  await screen.findByText('Waiting for Company SSO in your browser.');
  await userEvent.click(link('Cancel'));

  await focusComesBackTo(() => button('Connect Company SSO'));
});

test('security_009_where_the_provider_was_connected_meanwhile_cancel_gives_the_focus_to_the_button_of_its_row_or_the_first', async () => {
  for (const [ways, name] of [
    [BY_BOTH, 'Disconnect GitHub'],
    [BY_GITHUB, 'Add password'],
  ] as const) {
    const shell = await securityShown({ ways: [waysRead(BY_PASSWORD), waysRead(ways)] });
    pagesOn(shell);
    await presses('Connect GitHub');
    act(() => link('Cancel').focus());
    await act(async () => shell.frame(wayFrame('identity.added', GITHUB_WAY.id)));
    await waitFor(() => expect(hasButton('Connect GitHub')).toBe(false));

    await userEvent.click(link('Cancel'));

    await focusComesBackTo(() => button(name));
    undrawAndRemoveStandInShell();
  }
});

test('security_009_where_the_providers_row_has_gone_cancel_gives_the_focus_to_the_first_button', async () => {
  const shell = await securityShown({
    offered: [withProviders, { ...withProviders, sign_in_providers: [GOOGLE] }],
  });
  pagesOn(shell);
  await presses('Connect GitHub');
  await screen.findByText('Waiting for GitHub in your browser.');
  link('Cancel').focus();
  await act(async () => shell.send('feature_disabled', null));
  await waitFor(() => expect(hasButton('Connect GitHub')).toBe(false));

  await userEvent.click(link('Cancel'));

  await focusComesBackTo(() => button('Change password'));
});

test('security_045_a_link_that_goes_as_the_wait_ends_gives_its_focus_to_the_button_of_the_row', async () => {
  for (const ends of [
    (pages: Pages) => pages.failed('unanswered'),
    (pages: Pages) => pages.failed('cancelled'),
    (pages: Pages) => pages.failed('refused'),
    (pages: Pages) => pages.failed('given_up'),
    (pages: Pages) => pages.came(),
  ]) {
    for (const name of ['Open the browser again', 'Cancel'] as const) {
      const { pages } = await connecting(refusal(409, 'auth.identity_in_use'));
      act(() => link(name).focus());

      await ends(pages);

      await waitFor(() => expect(screen.queryByRole('link', { name })).toBeNull());
      await waitFor(() => expect(document.activeElement).toBe(button('Connect GitHub')));
      undrawAndRemoveStandInShell();
    }
  }
});

test('security_045_where_the_button_that_works_goes_during_the_wait_the_link_takes_the_focus', async () => {
  const shell = await securityShown({
    ways: [waysRead(BY_PASSWORD), waysRead(BY_GITHUB)],
    offered: [withProviders, { ...withProviders, sign_in_providers: [GOOGLE] }],
  });
  pagesOn(shell);
  await presses('Connect GitHub');
  await act(async () => shell.send('feature_disabled', null));
  await waitFor(() => expect(hasButton('Connect GitHub')).toBe(false));
  expect(document.activeElement).toBe(link('Open the browser again'));
  await userEvent.click(link('Cancel'));
  await focusComesBackTo(() => button('Change password'));

  await presses('Connect Google');
  await act(async () => shell.frame(wayFrame('identity.removed', PASSWORD_WAY.id)));

  await requestsSent(shell, WAYS, 2);
  expect(document.activeElement).toBe(button('Connect Google'));
});

test('security_045_where_the_provider_became_the_only_way_in_during_the_wait_the_link_takes_the_focus', async () => {
  const shell = await securityShown({ ways: [waysRead(BY_PASSWORD), waysRead(BY_GITHUB)] });
  pagesOn(shell);
  await presses('Connect GitHub');

  await act(async () => shell.frame(wayFrame('identity.added', GITHUB_WAY.id)));

  await screen.findByText('Your only way in');
  expect(document.activeElement).toBe(link('Open the browser again'));
});

test('security_010_the_focus_goes_from_a_link_under_the_rows_to_the_button_of_the_row', async () => {
  const { pages } = await connecting(waysRead(BY_BOTH));
  await userEvent.click(link('Open the browser again'));

  await pages.came();

  await waitFor(() => expect(toastOf('GitHub connected')).toBeDefined());
  await focusComesBackTo(() => button('Disconnect GitHub'));
});

test('security_009_leaving_the_page_gives_the_providers_page_up', async () => {
  const { shell } = await connecting();

  await leaves();

  expect(shell.inputsOf('give_up_provider')).toHaveLength(1);
});
