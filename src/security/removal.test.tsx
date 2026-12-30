import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { focusComesBackTo } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { toastOf } from '../../tests/window/page';
import { WITHOUT_GOOGLE, withProviders } from '../../tests/window/providers';
import {
  BY_BOTH,
  BY_PASSWORD,
  button,
  COMPANY_WAY,
  dialog,
  dialogs,
  expectSaidIn,
  GITHUB_WAY,
  GITLAB_WAY,
  GOOGLE_WAY,
  isGone,
  LAST_WAY,
  leaves,
  NOTHING,
  PASSWORD_WAY,
  presses,
  REMOVE_WAY,
  requestsSent,
  rowsOf,
  securityShown,
  WAYS,
  wayFrame,
  waysRead,
} from '../../tests/window/security';
import type { StandInShell } from '../../tests/window/shell';
import { refusal } from '../../tests/window/sign_in';
import type { Capabilities } from '../contract';

/** The ways into an account with a password, GitHub, Google, and a provider that is offered no more. */
const BY_ALL = { password: PASSWORD_WAY, providers: [GITHUB_WAY, GOOGLE_WAY, GITLAB_WAY] };

const OF_PASSWORD = 'Remove your password?';
const OF_GITHUB = 'Disconnect GitHub?';

/** What the confirmation of the password says of the devices. */
const SIGNED_OUT = 'Other devices that signed in with the password are signed out.';

/** Shows the page of `ways`, which are read once, in a deployment that offers `offered`, and presses the button `name`. */
async function asked(
  name: string,
  ways: Parameters<typeof waysRead>[0] = BY_BOTH,
  offered: Capabilities = withProviders,
): Promise<StandInShell> {
  const shell = await securityShown({ ways: [waysRead(ways), { kind: 'waits' }], offered: [offered] });
  await presses(name);
  return shell;
}

test('security_013_remove_asks_first_and_names_the_providers_that_the_person_then_signs_in_through', async () => {
  for (const [ways, through] of [
    [BY_BOTH, 'GitHub'],
    [BY_ALL, 'GitHub or Google'],
    [{ ...BY_ALL, providers: [COMPANY_WAY, ...BY_ALL.providers] }, 'GitHub, Google, or Company SSO'],
  ] as const) {
    const shell = await asked('Remove password', { ...ways, providers: [...ways.providers] });

    expect(
      within(dialog(OF_PASSWORD)).getByText(`You'll sign in through ${through} only. ${SIGNED_OUT}`),
    ).toBeDefined();
    await userEvent.click(dialogs(OF_PASSWORD, 'Cancel'));
    await isGone(OF_PASSWORD);
    await focusComesBackTo(() => button('Remove password'));
    expect(shell.requestsOf(REMOVE_WAY)).toEqual([]);
    undrawAndRemoveStandInShell();
  }
});

test('security_013_the_line_names_no_provider_that_this_app_cant_ask', async () => {
  await asked(
    'Remove password',
    { password: PASSWORD_WAY, providers: [GITHUB_WAY, GOOGLE_WAY] },
    WITHOUT_GOOGLE,
  );

  expect(
    within(dialog(OF_PASSWORD)).getByText(`You'll sign in through GitHub only. ${SIGNED_OUT}`),
  ).toBeDefined();
});

test('security_013_the_line_follows_the_providers_that_go_while_it_shows', async () => {
  const shell = await asked('Remove password', BY_ALL);
  shell.replies(WAYS, waysRead(BY_BOTH), waysRead(BY_PASSWORD));

  await act(async () => shell.frame(wayFrame('identity.removed', GOOGLE_WAY.id)));

  expect(
    await within(dialog(OF_PASSWORD)).findByText(`You'll sign in through GitHub only. ${SIGNED_OUT}`),
  ).toBeDefined();
  await act(async () => shell.frame(wayFrame('identity.removed', GITHUB_WAY.id)));
  expect(await within(dialog(OF_PASSWORD)).findByText(SIGNED_OUT)).toBeDefined();
  expect(dialogs(OF_PASSWORD, 'Remove password')).toBeDefined();
});

test('security_014_disconnect_asks_first_and_names_the_provider', async () => {
  for (const [name, title] of [
    ['GitHub', OF_GITHUB],
    ['gitlab', 'Disconnect gitlab?'],
  ] as const) {
    await asked(`Disconnect ${name}`, BY_ALL);

    expect(
      within(dialog(title)).getByText(
        `You'll no longer be able to sign in through ${name}. Other devices that signed in through it are signed out.`,
      ),
    ).toBeDefined();
    expect(dialogs(title, 'Disconnect')).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('security_015_the_password_goes_once_the_api_removed_it_with_the_focus_on_add_password', async () => {
  const shell = await asked('Remove password');
  shell.replies(REMOVE_WAY, NOTHING);

  await userEvent.click(dialogs(OF_PASSWORD, 'Remove password'));

  await isGone(OF_PASSWORD);
  expect(shell.requestsOf(REMOVE_WAY)).toEqual([
    { operation: REMOVE_WAY, path: { identity_id: PASSWORD_WAY.id } },
  ]);
  expect(rowsOf('Sign-in methods').slice(0, 2)).toEqual([
    ['Password', 'None yet', 'Add password'],
    ['GitHub', 'Connected on Apr 2, 2026', 'Your only way in'],
  ]);
  expect(toastOf('Password removed')).toBeDefined();
  await focusComesBackTo(() => button('Add password'));
});

test('security_015_a_provider_goes_also_where_it_was_removed_meanwhile_with_the_focus_on_its_connect', async () => {
  for (const reply of [NOTHING, refusal(404, 'auth.identity_not_found')]) {
    const shell = await asked('Disconnect GitHub');
    shell.replies(REMOVE_WAY, reply);

    await userEvent.click(dialogs(OF_GITHUB, 'Disconnect'));

    await isGone(OF_GITHUB);
    expect(shell.requestsOf(REMOVE_WAY)).toEqual([
      { operation: REMOVE_WAY, path: { identity_id: GITHUB_WAY.id } },
    ]);
    expect(rowsOf('Sign-in methods').slice(0, 2)).toEqual([
      ['Password', 'Set on Mar 12, 2026', 'Change password'],
      ['GitHub', 'Not connected', 'Connect'],
    ]);
    await userEvent.click(within(toastOf('GitHub disconnected')).getByRole('button', { name: 'Close' }));
    await focusComesBackTo(() => button('Connect GitHub'));
    undrawAndRemoveStandInShell();
  }
});

test('security_015_one_of_two_providers_goes_from_an_account_with_no_password', async () => {
  const shell = await asked('Disconnect GitHub', { password: null, providers: [GITHUB_WAY, GOOGLE_WAY] });
  shell.replies(REMOVE_WAY, NOTHING);

  await userEvent.click(dialogs(OF_GITHUB, 'Disconnect'));

  await isGone(OF_GITHUB);
  expect(rowsOf('Sign-in methods').slice(0, 3)).toEqual([
    ['Password', 'None yet', 'Add password'],
    ['GitHub', 'Not connected', 'Connect'],
    ['Google', 'Connected on May 3, 2026', 'Your only way in'],
  ]);
});

test('security_015_the_row_of_a_provider_that_is_offered_no_more_goes_with_the_focus_on_the_first_button', async () => {
  const shell = await asked('Disconnect gitlab', BY_ALL);
  shell.replies(REMOVE_WAY, NOTHING);

  await userEvent.click(dialogs('Disconnect gitlab?', 'Disconnect'));

  await isGone('Disconnect gitlab?');
  expect(rowsOf('Sign-in methods').map(([name]) => name)).toEqual([
    'Password',
    'GitHub',
    'Google',
    'Company SSO',
  ]);
  expect(toastOf('gitlab disconnected')).toBeDefined();
  await focusComesBackTo(() => button('Change password'));
});

test('security_015_the_row_of_a_provider_that_this_app_cant_ask_goes_too', async () => {
  const shell = await asked(
    'Disconnect Google',
    { password: PASSWORD_WAY, providers: [GOOGLE_WAY] },
    WITHOUT_GOOGLE,
  );
  shell.replies(REMOVE_WAY, NOTHING);

  await userEvent.click(dialogs('Disconnect Google?', 'Disconnect'));

  await isGone('Disconnect Google?');
  expect(rowsOf('Sign-in methods').map(([name]) => name)).toEqual(['Password', 'GitHub']);
  await focusComesBackTo(() => button('Change password'));
});

test('security_015_a_way_that_is_removed_once_the_person_left_the_page_is_said', async () => {
  const shell = await asked('Remove password');
  shell.replies(REMOVE_WAY, { kind: 'waits' });
  await userEvent.click(dialogs(OF_PASSWORD, 'Remove password'));
  await leaves();

  await act(async () => shell.answerWaiting(REMOVE_WAY, NOTHING));

  await waitFor(() => expect(toastOf('Password removed')).toBeDefined());
});

test('security_015_the_toast_goes_with_the_session', async () => {
  for (const [name, title, does, said] of [
    ['Remove password', OF_PASSWORD, 'Remove password', 'Password removed'],
    ['Disconnect GitHub', OF_GITHUB, 'Disconnect', 'GitHub disconnected'],
  ] as const) {
    const shell = await asked(name);
    shell.replies(REMOVE_WAY, NOTHING);
    await userEvent.click(dialogs(title, does));
    await waitFor(() => expect(toastOf(said)).toBeDefined());

    await act(() => shell.send('session_ended', null));

    // Long before it would leave by itself.
    await settled();
    expect(screen.queryByText(said)).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('security_016_another_failure_is_said_in_the_confirmation_by_what_was_tried', async () => {
  for (const [name, title, act, said] of [
    ['Remove password', OF_PASSWORD, 'Remove password', "Couldn't remove the password."],
    ['Disconnect GitHub', OF_GITHUB, 'Disconnect', "Couldn't disconnect GitHub."],
  ] as const) {
    const shell = await asked(name);
    shell.replies(REMOVE_WAY, INTERNAL_ERROR);

    await expectSaidIn(title, act, said);

    expect(shell.requestsOf(WAYS)).toHaveLength(1);
    undrawAndRemoveStandInShell();
  }
});

test('security_016_a_failure_that_comes_once_the_page_has_gone_is_a_toast_that_names_no_provider', async () => {
  for (const [name, title, does, said] of [
    ['Remove password', OF_PASSWORD, 'Remove password', "Couldn't remove the password"],
    ['Disconnect gitlab', 'Disconnect gitlab?', 'Disconnect', "Couldn't disconnect the provider"],
  ] as const) {
    const shell = await asked(name, BY_ALL);
    shell.replies(REMOVE_WAY, { kind: 'waits' });
    await userEvent.click(dialogs(title, does));
    await leaves();

    await act(async () => shell.answerWaiting(REMOVE_WAY, INTERNAL_ERROR));

    await waitFor(() => expect(toastOf(said)).toBeDefined());
    undrawAndRemoveStandInShell();
  }
});

test('security_016_where_the_way_became_the_last_one_meanwhile_the_ways_are_read_again', async () => {
  const shell = await asked('Disconnect GitHub');
  shell.replies(REMOVE_WAY, LAST_WAY);

  await expectSaidIn(OF_GITHUB, 'Disconnect', "Couldn't disconnect GitHub.");

  await requestsSent(shell, WAYS, 2);
});
