import { screen, within } from '@testing-library/dom';
import { act } from 'react';
import { expect, test } from 'vitest';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectAccessible, expectInOrder } from '../../tests/window/page';
import { COMPANY, GITHUB, GOOGLE, providerOf, withProviders } from '../../tests/window/providers';
import {
  BY_BOTH,
  BY_GITHUB,
  BY_PASSWORD,
  GITHUB_WAY,
  GITLAB_WAY,
  GOOGLE_WAY,
  hasButton,
  PASSWORD_WAY,
  rowsOf,
  section,
  securityShown,
  wayFrame,
  waysRead,
} from '../../tests/window/security';
import { capabilities } from '../../tests/window/start';

/** The rows of the section. */
const rows = (): string[][] => rowsOf('Sign-in methods');

test('security_006_the_section_shows_its_line_over_the_password_with_its_day_or_none_yet', async () => {
  for (const [ways, row] of [
    [BY_PASSWORD, ['Password', 'Set on Mar 12, 2026', 'Change password']],
    [BY_GITHUB, ['Password', 'None yet', 'Add password']],
  ] as const) {
    await securityShown({ ways: [waysRead(ways)] });

    const line = within(section('Sign-in methods')).getByText(
      "The ways into your account. The last one can't be removed.",
    );
    expectInOrder(line, within(section('Sign-in methods')).getByRole('list'));
    expect(rows()[0]).toEqual(row);
    await expectAccessible(section('Sign-in methods'));
    undrawAndRemoveStandInShell();
  }
});

test('security_007_a_row_for_each_provider_says_whether_the_account_is_connected_and_offers_the_other', async () => {
  await securityShown({ ways: [waysRead({ password: PASSWORD_WAY, providers: [GITHUB_WAY] })] });

  expect(rows()).toEqual([
    ['Password', 'Set on Mar 12, 2026', 'Change password', 'Remove'],
    ['GitHub', 'Connected on Apr 2, 2026', 'Disconnect'],
    ['Google', 'Not connected', 'Connect'],
    ['Company SSO', 'Not connected', 'Connect'],
  ]);
  // The buttons of the rows are told apart by what each is of.
  expect(['Disconnect GitHub', 'Connect Google', 'Connect Company SSO'].map(hasButton)).toEqual([
    true,
    true,
    true,
  ]);
  const icons = within(section('Sign-in methods'))
    .getAllByRole('listitem')
    .map((row) => row.querySelector('svg path')?.getAttribute('d'));
  expect(new Set(icons).size).toBe(4);
});

test('security_007_a_provider_that_this_app_cant_ask_shows_only_while_the_account_is_connected_to_it', async () => {
  const offered = {
    ...withProviders,
    sign_in_providers: [
      { ...GOOGLE, clients: [] },
      providerOf('company', 'Company SSO', ['https://app.example.com/callback']),
      GITHUB,
    ],
  };
  await securityShown({
    ways: [waysRead({ password: PASSWORD_WAY, providers: [GOOGLE_WAY] }), waysRead(BY_PASSWORD)],
    offered: [offered],
  });

  expect(rows().slice(1)).toEqual([
    ['Google', 'Connected on May 3, 2026', 'Disconnect'],
    ['GitHub', 'Not connected', 'Connect'],
  ]);
});

test('security_007_a_provider_that_the_deployment_lists_no_more_stands_last_by_its_key', async () => {
  const other = { ...GITLAB_WAY, id: '55555555-1a2b-4c3d-8e4f-5a6b7c8d9e05', provider: 'bitbucket' };
  await securityShown({
    ways: [waysRead({ password: PASSWORD_WAY, providers: [GITLAB_WAY, other, GOOGLE_WAY] })],
    offered: [{ ...withProviders, sign_in_providers: [GITHUB, GOOGLE] }],
  });

  expect(rows().slice(1)).toEqual([
    ['GitHub', 'Not connected', 'Connect'],
    ['Google', 'Connected on May 3, 2026', 'Disconnect'],
    ['gitlab', 'Connected on Jan 9, 2026 · no longer offered here', 'Disconnect'],
    ['bitbucket', 'Connected on Jan 9, 2026 · no longer offered here', 'Disconnect'],
  ]);
});

test('security_008_a_way_can_go_only_while_another_that_signs_in_is_left', async () => {
  const both = [GITHUB, GOOGLE, COMPANY];
  for (const [ways, listed, removable] of [
    // The password alone, and beside a provider that is offered, and beside one that isn't.
    [BY_PASSWORD, both, []],
    [BY_PASSWORD, [], []],
    [BY_BOTH, both, ['Password', 'GitHub']],
    [{ password: PASSWORD_WAY, providers: [GITLAB_WAY] }, both, ['gitlab']],
    // A provider alone, beside another, and beside one that isn't offered.
    [BY_GITHUB, both, []],
    [{ password: null, providers: [GITHUB_WAY, GOOGLE_WAY] }, both, ['GitHub', 'Google']],
    [{ password: null, providers: [GITHUB_WAY, GITLAB_WAY] }, both, ['gitlab']],
    [{ password: null, providers: [GITLAB_WAY] }, both, []],
    [{ password: null, providers: [GITLAB_WAY, { ...GITLAB_WAY, provider: 'other' }] }, both, []],
  ] as const) {
    await securityShown({
      ways: [waysRead({ password: ways.password, providers: [...ways.providers] })],
      offered: [{ ...capabilities, sign_in_providers: [...listed] }],
    });

    expect(
      rows()
        .filter((row) => row.includes('Remove') || row.includes('Disconnect'))
        .map(([name]) => name),
    ).toEqual(removable);
    // Each connected provider that can't go says so.
    expect(
      rows()
        .filter((row) => row.includes('Your only way in'))
        .map(([name]) => name),
    ).toEqual(
      rows()
        .filter(([name, line]) => name !== 'Password' && line?.startsWith('Connected on'))
        .map(([name]) => name as string)
        .filter((name) => !removable.some((each) => each === name)),
    );
    undrawAndRemoveStandInShell();
  }
});

test('security_008_a_provider_that_this_app_cant_ask_is_no_way_that_another_may_go_for', async () => {
  for (const [ways, removable] of [
    [{ password: PASSWORD_WAY, providers: [GOOGLE_WAY] }, ['Google']],
    [{ password: null, providers: [GITHUB_WAY, GOOGLE_WAY] }, ['Google']],
  ] as const) {
    await securityShown({
      ways: [waysRead({ password: ways.password, providers: [...ways.providers] })],
      offered: [{ ...withProviders, sign_in_providers: [GITHUB, { ...GOOGLE, clients: [] }] }],
    });

    expect(
      rows()
        .filter((row) => row.includes('Remove') || row.includes('Disconnect'))
        .map(([name]) => name),
    ).toEqual(removable);
    undrawAndRemoveStandInShell();
  }
});

test('security_008_a_provider_that_became_the_only_way_in_meanwhile_loses_its_button', async () => {
  const shell = await securityShown({ ways: [waysRead(BY_BOTH), waysRead(BY_GITHUB)] });
  expect(hasButton('Disconnect GitHub')).toBe(true);

  await act(async () => shell.frame(wayFrame('identity.removed', PASSWORD_WAY.id)));

  expect(await screen.findByText('Your only way in')).toBeDefined();
  expect(hasButton('Disconnect GitHub')).toBe(false);
  expect(rows()[0]).toEqual(['Password', 'None yet', 'Add password']);
});
