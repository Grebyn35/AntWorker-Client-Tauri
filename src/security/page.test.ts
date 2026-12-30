import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { accountEntries } from '../../tests/window/account_sidebar';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { focusComesBackTo } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { barsOf, expectInOrder, expectNoBars, expectStillBars } from '../../tests/window/page';
import { ADD, ADDED, adding, changing } from '../../tests/window/passwords';
import { PROOF, PROVE } from '../../tests/window/proof';
import { WITHOUT_GOOGLE, withProviders } from '../../tests/window/providers';
import {
  BY_BOTH,
  BY_GITHUB,
  BY_PASSWORD,
  button,
  CHANGE_PASSWORD,
  dialogs,
  FACTORS,
  factorsFrame,
  factorsRead,
  GITLAB_WAY,
  hasButton,
  isGone,
  NO_APP,
  NOTHING,
  PROVED_LATER,
  presses,
  REMOVE_APP,
  REMOVE_WAY,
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
    // The bars of a section stand together, and each of the two has its own.
    expect([...barsOf(main).children].map((each) => each.querySelector('.skeleton') !== null)).toEqual([
      true,
      true,
    ]);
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
  const title = screen.getByRole('heading', { level: 1, name: 'Security' });
  expectInOrder(title, note);
  expect(sections()).toEqual([]);

  await userEvent.click(button('Try again'));

  expect(screen.queryByRole('alert')).toBeNull();
  expectStillBars(title.closest('header')?.parentElement as HTMLElement);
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

test('security_003_the_focus_that_the_person_moved_during_the_reads_stays_where_it_is', async () => {
  const shell = securityDrawn({
    ways: [INTERNAL_ERROR, { kind: 'waits' }],
    factors: [INTERNAL_ERROR, factorsRead(NO_APP)],
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  act(() => button('To another page').focus());

  await act(async () => shell.answerWaiting(WAYS, waysRead(BY_PASSWORD)));

  await waitFor(() => expect(hasButton('Change password')).toBe(true));
  expect(document.activeElement).toBe(button('To another page'));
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
    expect(document.querySelector('.skeleton')).not.toBeNull();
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

test('security_005_a_proof_by_confirm_its_you_has_the_second_factors_read_again_too', async () => {
  const shell = await securityShown({ ways: [waysRead(BY_BOTH)], factors: [factorsRead(WITH_APP)] });
  shell.replies(REMOVE_WAY, PROOF, NOTHING);
  shell.replies(PROVE, PROVED_LATER);
  // Confirm it's you reads the ways and the second factors as it shows, and the page once the person has proved who they are.
  shell.replies(WAYS, waysRead(BY_BOTH));
  shell.replies(FACTORS, factorsRead(WITH_APP), factorsRead({ ...WITH_APP, recovery_codes_left: 7 }));
  await presses('Remove password');
  await userEvent.click(dialogs('Remove your password?', 'Remove password'));
  const proof = await screen.findByRole('dialog', { name: "Confirm it's you" });

  await userEvent.type(await within(proof).findByLabelText('Password'), 'a password{Enter}');

  await requestsSent(shell, FACTORS, 3);
  await isGone('Remove your password?');
  await waitFor(() => expect(rowsOf('Two-step verification')[1]?.[1]).toBe('7 of 10 left'));
  expect(shell.requestsOf(REMOVE_WAY)).toHaveLength(2);
});

test('security_045_where_the_button_that_has_focus_goes_with_a_read_the_first_of_its_section_takes_it', async () => {
  const byAll = { ...BY_BOTH, providers: [...BY_BOTH.providers, GITLAB_WAY] };
  const wayRemoved = wayFrame('identity.removed', GITLAB_WAY.id);
  const appRemoved = factorsFrame('second_factor.removed');
  const without = [factorsRead(WITH_APP), factorsRead(NO_APP)];
  for (const [name, frame, read, first] of [
    ['Remove password', wayRemoved, { ways: [waysRead(BY_BOTH), waysRead(BY_PASSWORD)] }, 'Change password'],
    ['Remove password', wayRemoved, { ways: [waysRead(BY_BOTH), waysRead(BY_GITHUB)] }, 'Add password'],
    ['Disconnect gitlab', wayRemoved, { ways: [waysRead(byAll), waysRead(BY_BOTH)] }, 'Change password'],
    ['Disconnect GitHub', wayRemoved, { ways: [waysRead(BY_BOTH), waysRead(BY_GITHUB)] }, 'Add password'],
    [
      'Set up',
      factorsFrame('second_factor.enabled'),
      { factors: [...without].reverse() },
      'Replace authenticator app',
    ],
    ['Replace authenticator app', appRemoved, { factors: without }, 'Set up'],
    ['Remove authenticator app', appRemoved, { factors: without }, 'Set up'],
    ['New recovery codes', appRemoved, { factors: without }, 'Set up'],
  ] as const) {
    const shell = await securityShown(read);
    act(() => button(name).focus());

    await act(async () => shell.frame(frame));

    await waitFor(() => expect(hasButton(name), name).toBe(false));
    await focusComesBackTo(() => button(first));
    undrawAndRemoveStandInShell();
  }
});

test('security_045_where_connect_goes_with_what_the_capabilities_list_the_first_of_the_section_takes_its_focus', async () => {
  const shell = await securityShown({ offered: [withProviders, WITHOUT_GOOGLE] });
  act(() => button('Connect Google').focus());

  await act(async () => shell.send('feature_disabled', null));

  await waitFor(() => expect(hasButton('Connect Google')).toBe(false));
  await focusComesBackTo(() => button('Change password'));
});

test('security_045_a_button_that_goes_while_the_focus_is_elsewhere_leaves_it_there', async () => {
  const shell = await securityShown({
    ways: [waysRead({ ...BY_BOTH, providers: [...BY_BOTH.providers, GITLAB_WAY] }), waysRead(BY_BOTH)],
    factors: [factorsRead(WITH_APP), factorsRead(NO_APP)],
  });
  act(() => button('Replace authenticator app').focus());
  await act(async () => shell.frame(wayFrame('identity.removed', GITLAB_WAY.id)));
  await waitFor(() => expect(hasButton('Disconnect gitlab')).toBe(false));
  expect(document.activeElement).toBe(button('Replace authenticator app'));
  act(() => button('Disconnect GitHub').focus());

  await act(async () => shell.frame(factorsFrame('second_factor.removed')));

  await waitFor(() => expect(hasButton('Set up')).toBe(true));
  expect(document.activeElement).toBe(button('Disconnect GitHub'));
});

test('security_004_the_focus_that_the_person_moved_during_the_read_stays_where_it_is', async () => {
  const shell = await securityShown({ ways: [INTERNAL_ERROR, { kind: 'waits' }] });
  await userEvent.click(tryAgain());
  act(() => button('Set up').focus());

  await act(async () => shell.answerWaiting(WAYS, waysRead(BY_PASSWORD)));

  await waitFor(() => expect(hasButton('Change password')).toBe(true));
  expect(document.activeElement).toBe(button('Set up'));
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

test('security_005_an_answer_to_a_change_made_on_the_page_has_what_it_changed_read_again', async () => {
  const added = await adding([ADDED]);
  await userEvent.click(dialogs(ADD, 'Add password'));
  await requestsSent(added, WAYS, 2);
  expect(added.requestsOf(FACTORS)).toHaveLength(1);
  undrawAndRemoveStandInShell();

  for (const [name, title, does, operation, asked, other] of [
    ['Remove password', 'Remove your password?', 'Remove password', REMOVE_WAY, WAYS, FACTORS],
    ['Remove authenticator app', 'Remove your authenticator app?', 'Remove app', REMOVE_APP, FACTORS, WAYS],
  ] as const) {
    const shell = await securityShown({ ways: [waysRead(BY_BOTH)], factors: [factorsRead(WITH_APP)] });
    shell.replies(operation, NOTHING);
    shell.replies(asked, { kind: 'waits' });
    await presses(name);
    await userEvent.click(dialogs(title, does));
    await requestsSent(shell, asked, 2);
    expect(shell.requestsOf(other)).toHaveLength(1);
    undrawAndRemoveStandInShell();
  }
});

test('security_005_what_couldnt_be_read_is_read_again_by_its_link_alone', async () => {
  const shell = await securityShown({ factors: [INTERNAL_ERROR] });
  shell.replies(CHANGE_PASSWORD, PROVED_LATER);
  await act(async () => shell.frame(factorsFrame('second_factor.enabled')));
  await act(async () => shell.frame(opened(true)));
  await presses('Change password');

  await userEvent.keyboard('{Enter}');

  await isGone('Change password');
  await requestsSent(shell, WAYS, 2);
  expect(shell.requestsOf(FACTORS)).toHaveLength(1);
});

test('security_005_a_frame_that_comes_during_the_first_read_has_it_sent_again_only_where_it_gave_the_ways', async () => {
  for (const [answer, reads] of [
    [waysRead(BY_PASSWORD), 2],
    [INTERNAL_ERROR, 1],
  ] as const) {
    const shell = securityDrawn({ ways: [{ kind: 'waits' }] });
    await requestsSent(shell, WAYS, 1);
    await act(async () => shell.frame(wayFrame('identity.added', GITLAB_WAY.id)));

    await act(async () => shell.answerWaiting(WAYS, answer));

    await requestsSent(shell, WAYS, reads);
    undrawAndRemoveStandInShell();
  }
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
