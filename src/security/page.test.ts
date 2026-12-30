import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { accountEntries } from '../../tests/window/account_sidebar';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { focusComesBackTo } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectInOrder, expectNoBars, expectStillBars } from '../../tests/window/page';
import { changing } from '../../tests/window/passwords';
import { withProviders } from '../../tests/window/providers';
import {
  BY_BOTH,
  BY_PASSWORD,
  button,
  FACTORS,
  factorsFrame,
  factorsRead,
  isGone,
  NO_APP,
  PROVED_LATER,
  requestsSent,
  rowsOf,
  section,
  securityDrawn,
  securityShown,
  WAYS,
  WITH_APP,
  wayFrame,
  waysRead,
} from '../../tests/window/security';
import { TRACE_ID } from '../../tests/window/shell';
import { capabilities, opened } from '../../tests/window/start';
import { ACME } from '../../tests/window/workspaces';

/** The headings of the page's sections, in their order. */
const sections = (): (string | null)[] =>
  screen.queryAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);

/** The link that reads a section again. */
const tryAgain = () => screen.getByRole('link', { name: 'Try again' });

test('security_001_security_and_devices_stand_after_profile_in_the_account_sidebar_also_in_no_workspace', async () => {
  for (const [offered, workspaces] of [
    [withProviders, [ACME]],
    [{ ...capabilities, features: { email: false } }, []],
  ] as const) {
    const entries = await accountEntries(offered, workspaces);

    expect(entries.map(({ textContent }) => textContent).slice(0, 3)).toEqual([
      'Profile',
      'Security',
      'Devices',
    ]);
  }
});

test('security_002_until_both_reads_have_ended_the_page_shows_its_title_over_still_bars_and_no_control', async () => {
  for (const [ways, factors, last] of [
    [{ kind: 'waits' }, factorsRead(NO_APP), WAYS],
    [waysRead(BY_PASSWORD), { kind: 'waits' }, FACTORS],
  ] as const) {
    const shell = securityDrawn({ ways: [ways], factors: [factors] });
    const title = await screen.findByRole('heading', { level: 1, name: 'Security' });
    await requestsSent(shell, last, 1);

    const main = title.closest('header')?.parentElement as HTMLElement;
    expectStillBars(main);
    expect(sections()).toEqual([]);
    expect(screen.getAllByRole('button').map(({ textContent }) => textContent)).toEqual(['To another page']);
    expect(screen.queryByRole('link')).toBeNull();

    await act(async () =>
      shell.answerWaiting(last, last === WAYS ? waysRead(BY_PASSWORD) : factorsRead(NO_APP)),
    );

    expectNoBars(main);
    expect(sections()).toEqual(['Sign-in methods', 'Two-step verification']);
    expectInOrder(title, ...screen.getAllByRole('heading', { level: 2 }));
    undrawAndRemoveStandInShell();
  }
});

test('security_003_where_both_reads_fail_the_page_shows_a_note_whose_try_again_reads_both_again', async () => {
  const shell = securityDrawn({
    ways: [INTERNAL_ERROR, { kind: 'waits' }],
    factors: [{ kind: 'no_answer' }, { kind: 'waits' }],
  });
  const note = await screen.findByRole('alert');
  expect(note.textContent).toBe(
    `Couldn't load this pageTry again. If it keeps failing, quote reference ${TRACE_ID.slice(0, 6)}.`,
  );
  expect(sections()).toEqual([]);

  await userEvent.click(button('Try again'));

  expect(screen.queryByRole('alert')).toBeNull();
  await requestsSent(shell, WAYS, 2);
  await requestsSent(shell, FACTORS, 2);
  await act(async () => shell.answerWaiting(WAYS, INTERNAL_ERROR));
  expect(screen.queryByRole('alert')).toBeNull();
  await act(async () => shell.answerWaiting(FACTORS, INTERNAL_ERROR));
  await focusComesBackTo(() => button('Try again'));
  await userEvent.click(button('Try again'));
  await act(async () => shell.answerWaiting(WAYS, waysRead(BY_PASSWORD)));
  await act(async () => shell.answerWaiting(FACTORS, factorsRead(NO_APP)));
  await focusComesBackTo(() => button('Change password'));
});

test('security_004_a_section_that_couldnt_be_read_says_so_in_its_place_and_reads_itself_again', async () => {
  for (const [failing, line, name, first] of [
    [WAYS, "Couldn't load your sign-in methods.", 'Sign-in methods', 'Change password'],
    [FACTORS, "Couldn't load your two-step verification.", 'Two-step verification', 'Set up'],
  ] as const) {
    const shell = await securityShown(
      failing === WAYS
        ? { ways: [INTERNAL_ERROR, { kind: 'waits' }] }
        : { factors: [INTERNAL_ERROR, { kind: 'waits' }] },
    );
    expect(sections()).toEqual(['Sign-in methods', 'Two-step verification']);
    expect(within(section(name)).getByRole('alert').textContent).toBe(line);
    expect(button(failing === WAYS ? 'Set up' : 'Change password')).toBeDefined();

    await userEvent.click(tryAgain());

    expect(screen.queryByText(line)).toBeNull();
    expect(sections()).toHaveLength(1);
    await act(async () => shell.answerWaiting(failing, INTERNAL_ERROR));
    await focusComesBackTo(tryAgain);
    expect(shell.requestsOf(failing === WAYS ? FACTORS : WAYS)).toHaveLength(1);
    await userEvent.click(tryAgain());
    await act(async () =>
      shell.answerWaiting(failing, failing === WAYS ? waysRead(BY_PASSWORD) : factorsRead(NO_APP)),
    );
    await focusComesBackTo(() => button(first));
    undrawAndRemoveStandInShell();
  }
});

test('security_005_a_frame_of_a_way_has_the_ways_read_again_and_one_of_a_factor_the_second_factors', async () => {
  const id = BY_BOTH.providers[0]?.id as string;
  for (const [frame, asked, other] of [
    [wayFrame('identity.added', id), WAYS, FACTORS],
    [wayFrame('identity.removed', id), WAYS, FACTORS],
    [factorsFrame('second_factor.enabled'), FACTORS, WAYS],
    [factorsFrame('second_factor.removed'), FACTORS, WAYS],
    [factorsFrame('recovery_codes.issued'), FACTORS, WAYS],
  ] as const) {
    const shell = await securityShown({
      ways: [waysRead(BY_PASSWORD), waysRead(BY_BOTH)],
      factors: [factorsRead(NO_APP), factorsRead(WITH_APP)],
    });

    await act(async () => shell.frame(frame));

    await requestsSent(shell, asked, 2);
    if (asked === WAYS) {
      expect(rowsOf('Sign-in methods')[1]).toEqual(['GitHub', 'Connected on Apr 2, 2026', 'Disconnect']);
    } else {
      expect(rowsOf('Two-step verification')).toHaveLength(2);
    }
    expect(shell.requestsOf(other)).toHaveLength(1);
    undrawAndRemoveStandInShell();
  }
});

test('security_005_a_change_of_the_password_which_may_have_spent_a_recovery_code_has_the_second_factors_read_again', async () => {
  const shell = await changing([PROVED_LATER], WITH_APP);
  shell.replies(FACTORS, factorsRead({ ...WITH_APP, recovery_codes_left: 7 }));

  await userEvent.keyboard('{Enter}');

  await requestsSent(shell, FACTORS, 2);
  await isGone('Change password');
  expect(rowsOf('Two-step verification')[1]?.[1]).toBe('7 of 10 left');
  expect(shell.requestsOf(WAYS)).toHaveLength(1);
});

test('security_005_where_the_replay_was_cut_short_both_are_read_again_and_otherwise_neither', async () => {
  const shell = await securityShown();
  await act(async () => shell.frame(opened(false)));
  await settled();
  expect([shell.requestsOf(WAYS), shell.requestsOf(FACTORS)].map(({ length }) => length)).toEqual([1, 1]);

  await act(async () => shell.frame(opened(true)));

  await requestsSent(shell, WAYS, 2);
  await requestsSent(shell, FACTORS, 2);
});

test('security_005_one_read_is_under_way_at_a_time_and_the_page_shows_what_it_held_until_and_after_one_that_fails', async () => {
  const shell = await securityShown({ ways: [waysRead(BY_BOTH), { kind: 'waits' }] });
  const id = BY_BOTH.providers[0]?.id as string;
  await act(async () => shell.frame(wayFrame('identity.removed', id)));
  await act(async () => shell.frame(wayFrame('identity.added', id)));
  await act(async () => shell.frame(wayFrame('identity.removed', id)));
  await requestsSent(shell, WAYS, 2);
  expect(rowsOf('Sign-in methods')[1]?.[2]).toBe('Disconnect');

  await act(async () => shell.answerWaiting(WAYS, INTERNAL_ERROR));

  await requestsSent(shell, WAYS, 3);
  expect(rowsOf('Sign-in methods')[1]?.[2]).toBe('Disconnect');
  await act(async () => shell.answerWaiting(WAYS, waysRead(BY_PASSWORD)));
  await waitFor(() => expect(rowsOf('Sign-in methods')[1]?.[2]).toBe('Connect'));
  expect(shell.requestsOf(WAYS)).toHaveLength(3);
});
