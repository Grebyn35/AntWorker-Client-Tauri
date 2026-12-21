import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { copyAndCut, copyAndCutAsDrawn, rangeOf } from '../../tests/window/copy';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  expectAccessible,
  expectNoPressTaken,
  expectRightUnder,
  moveClock,
  personWithClock,
  toastOf,
} from '../../tests/window/page';
import { WRONG_CODE } from '../../tests/window/proof';
import {
  boxesOf,
  CODE,
  expectBarsWhileTheFirstRequestWaits,
  expectSixBoxes,
  expectStartAgainInPlace,
  fieldErrors,
  fieldErrorsOfAnotherCode,
  NOTHING_CHANGED,
  RAN_OUT,
  refusal,
  SCAN_LINE,
  SECRET,
  SETUP_URI,
  SIGN_OUT,
  START_SETUP,
  scanShown,
  setupCodeBoxes,
  setupOf,
  setupShown,
  setupStarted,
  signOutLink,
  startAgainButton,
  TURN_ON,
  turnOnButton,
  typeAndPress,
  UNAVAILABLE,
} from '../../tests/window/sign_in';
import { QrCode } from '../components';

afterEach(undrawAndRemoveStandInShell);

const qrCode = () => screen.getByRole('img', { name: 'QR code to scan with your authenticator app' });

/** The key of {@link SECRET} as the screen shows it, in groups of 4 characters. */
const KEY = 'JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP';

/** The screen's heading. */
const HEADING = 'Set up two-step verification';

test('sign_in_033_the_screen_sends_the_start_as_it_shows_with_still_bars_meanwhile_and_sign_out_takes_no_press', async () => {
  const drawn = await setupShown([{ kind: 'waits' }]);

  // The screen's effect sends the start once the heading has drawn, which can be in a later turn
  // of the event loop than the one in which the heading shows.
  await expectBarsWhileTheFirstRequestWaits(drawn, START_SETUP, HEADING);
  expect(screen.queryByRole('textbox')).toBeNull();
});

test('sign_in_034_the_setup_shows_its_line_the_qr_code_of_its_uri_its_key_in_groups_of_4_the_boxes_turn_on_and_sign_out', async () => {
  const { root } = await scanShown();

  expectRightUnder(screen.getByText(SCAN_LINE), screen.getByRole('heading', { name: HEADING }));
  const drawn = qrCode().querySelector('path')?.getAttribute('d') ?? '';
  expect(drawn).not.toBe('');
  expect(renderToStaticMarkup(<QrCode value={SETUP_URI} size={132} />)).toContain(`d="${drawn}"`);
  expect(screen.getByText("Can't scan? Enter this key in the app.")).toBeDefined();
  expect(screen.getByText(KEY)).toBeDefined();
  expect(screen.getByRole('button', { name: 'Copy key' })).toBeDefined();
  expect(turnOnButton()).toBeDefined();
  expect(signOutLink().getAttribute('aria-disabled')).not.toBe('true');
  await waitFor(() => expect(document.activeElement).toBe(setupCodeBoxes()));
  await expectAccessible(root);
});

test('sign_in_034_a_key_whose_length_is_no_multiple_of_4_ends_with_a_shorter_group', async () => {
  await scanShown([setupOf('ABCDEF')]);

  expect(screen.getByText('ABCD EF')).toBeDefined();
});

test('sign_in_034_an_empty_key_shows_no_group', async () => {
  await scanShown([setupOf('')]);

  expect(screen.getByText("Can't scan? Enter this key in the app.").nextElementSibling?.textContent).toBe('');
  expect(screen.getByRole('button', { name: 'Copy key' })).toBeDefined();
});

test('sign_in_034_the_label_code_from_the_app_stands_above_the_six_boxes_and_names_them', async () => {
  await scanShown();

  expectRightUnder(boxesOf(setupCodeBoxes()), screen.getByText('Code from the app'));
});

test('sign_in_034_the_six_boxes_take_six_characters_and_no_seventh', async () => {
  await scanShown();

  await expectSixBoxes(setupCodeBoxes);
});

test('sign_in_035_copy_key_copies_the_secret_as_it_was_answered', async () => {
  const { shell, root } = await scanShown();
  shell.answer('copy_secret', () => null);

  await userEvent.click(screen.getByRole('button', { name: 'Copy key' }));

  expect(shell.inputsOf('copy_secret')).toEqual([{ text: SECRET }]);
  expect(screen.getByRole('button', { name: 'Copied' })).toBeDefined();
  await expectAccessible(root);
});

test('sign_in_035_a_copy_of_the_key_that_fails_shows_the_toast_that_names_it', async () => {
  const { shell } = await scanShown();
  shell.refuse('plugin:shell|copy_secret');

  await userEvent.click(screen.getByRole('button', { name: 'Copy key' }));

  expect(
    within(await waitFor(() => toastOf("Couldn't copy the key"))).getByText(
      'Nothing was changed. Try again.',
    ),
  ).toBeDefined();
  await expectAccessible(screen.getByRole('region'));
});

test('sign_in_036_turn_on_and_enter_send_the_code_as_it_was_typed', async () => {
  const { shell } = await scanShown();
  shell.replies(TURN_ON, { kind: 'waits' });

  await userEvent.keyboard(CODE);
  await userEvent.click(turnOnButton());
  expect(shell.requestsOf(TURN_ON)).toEqual([{ operation: TURN_ON, body: { code: CODE } }]);

  const second = await scanShown();
  second.shell.replies(TURN_ON, { kind: 'waits' });
  await waitFor(() => expect(document.activeElement).toBe(setupCodeBoxes()));
  await userEvent.keyboard('42{Enter}');
  expect(second.shell.requestsOf(TURN_ON)).toEqual([{ operation: TURN_ON, body: { code: '42' } }]);
});

test('sign_in_036_while_turn_on_is_under_way_it_works_and_the_boxes_and_sign_out_wait', async () => {
  const { shell, root } = await scanShown();
  shell.replies(TURN_ON, { kind: 'waits' });

  await userEvent.keyboard(CODE);
  await userEvent.click(turnOnButton());
  await expectNoPressTaken(userEvent.setup(), turnOnButton(), () => shell.requestsOf(TURN_ON).length, 1);
  await userEvent.click(signOutLink());

  expect(turnOnButton().getAttribute('aria-disabled')).toBe('true');
  expect(setupCodeBoxes().disabled).toBe(true);
  expect(signOutLink().getAttribute('aria-disabled')).toBe('true');
  expect(shell.requestsOf(TURN_ON)).toHaveLength(1);
  expect(shell.requestsOf(SIGN_OUT)).toEqual([]);
  await expectAccessible(root);
});

test('sign_in_040_the_code_boxes_show_unmarked_with_no_line_until_the_api_refuses_a_code', async () => {
  await scanShown();

  expect(setupCodeBoxes().getAttribute('aria-invalid')).not.toBe('true');
  expect(screen.queryByRole('alert')).toBeNull();
});

test('sign_in_040_a_wrong_code_empties_and_marks_the_boxes_says_so_and_takes_focus_while_the_setup_stays', async () => {
  const { shell, root } = await scanShown();
  shell.replies(
    TURN_ON,
    refusal(422, 'auth.wrong_code'),
    fieldErrors('/code'),
    fieldErrors('/other', '/code'),
  );

  for (let tried = 0; tried < 3; tried += 1) {
    await typeAndPress(setupCodeBoxes(), CODE, turnOnButton);

    expect((await screen.findByRole('alert')).textContent).toBe(WRONG_CODE);
    expectRightUnder(screen.getByRole('alert'), setupCodeBoxes());
    expect(setupCodeBoxes().value).toBe('');
    expect(setupCodeBoxes().getAttribute('aria-invalid')).toBe('true');
    await waitFor(() => expect(document.activeElement).toBe(setupCodeBoxes()));
    expect(qrCode()).toBeDefined();
    expect(screen.getByText(KEY)).toBeDefined();
  }
  await expectAccessible(root);
});

test('sign_in_040_the_next_turn_on_takes_the_mark_and_the_line_away', async () => {
  const { shell } = await scanShown();
  shell.replies(TURN_ON, refusal(422, 'auth.wrong_code'), { kind: 'waits' });
  await userEvent.type(setupCodeBoxes(), `${CODE}{Enter}`);
  await screen.findByRole('alert');

  await userEvent.type(setupCodeBoxes(), `${CODE}{Enter}`);

  expect(screen.queryByRole('alert')).toBeNull();
  expect(setupCodeBoxes().getAttribute('aria-invalid')).not.toBe('true');
});

test('sign_in_041_a_setup_that_ran_out_says_so_as_an_alert_with_start_again_which_takes_focus_beside_sign_out', async () => {
  const { shell, root } = await scanShown();
  shell.replies(TURN_ON, refusal(422, 'auth.setup_expired'));

  await userEvent.type(setupCodeBoxes(), `${CODE}{Enter}`);

  expect((await screen.findByRole('alert')).textContent).toBe(RAN_OUT);
  await waitFor(() => expect(document.activeElement).toBe(startAgainButton()));
  expectStartAgainInPlace(screen.getByRole('alert'));
  expect(screen.queryByText(SCAN_LINE)).toBeNull();
  expect(screen.queryByRole('img', { name: 'QR code to scan with your authenticator app' })).toBeNull();
  expect(screen.queryByText(KEY)).toBeNull();
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Turn on' })).toBeNull();
  await expectAccessible(root);
});

test('sign_in_045_too_many_tries_of_turn_on_says_when_under_it_keeps_the_code_and_it_waits_until_then', async () => {
  const person = personWithClock();
  const { shell, root } = await scanShown();
  shell.replies(TURN_ON, { kind: 'waits' });

  await person.type(setupCodeBoxes(), `${CODE}{Enter}`);
  await act(async () =>
    shell.answerWaiting(TURN_ON, refusal(429, 'request.rate_limited', { retry_after: 720 })),
  );

  expect(screen.getByRole('status').textContent).toBe('Too many tries. Try again in 12 minutes.');
  expectRightUnder(screen.getByRole('status'), turnOnButton());
  expect(turnOnButton().hasAttribute('disabled')).toBe(true);
  expect(setupCodeBoxes().value).toBe(CODE);
  await expectAccessible(root);
  await person.keyboard('{Enter}');
  expect(shell.requestsOf(TURN_ON)).toHaveLength(1);
  const turnsOn = () => shell.requestsOf(TURN_ON).length;
  await expectNoPressTaken(person, turnOnButton(), turnsOn, 1);
  moveClock(719_999);
  expect(screen.getByRole('status').textContent).toBe('Too many tries. Try again in 1 minute.');
  expect(turnOnButton().hasAttribute('disabled')).toBe(true);
  await expectNoPressTaken(person, turnOnButton(), turnsOn, 1);
  moveClock(1);
  expect(screen.queryByRole('status')).toBeNull();
  expect(turnOnButton().hasAttribute('disabled')).toBe(false);

  await person.click(turnOnButton());
  await act(async () => shell.answerWaiting(TURN_ON, UNAVAILABLE));
  expect(shell.requestsOf(TURN_ON)).toHaveLength(2);
  expect(within(root).queryByRole('status')).toBeNull();
  expect(turnOnButton().hasAttribute('disabled')).toBe(false);
});

test('sign_in_045_another_failure_of_turn_on_shows_the_toast_that_names_it_and_keeps_the_code', async () => {
  const failures = [
    INTERNAL_ERROR,
    fieldErrors('/other'),
    refusal(429, 'request.rate_limited'),
    // TEST-04's exception: field errors of a refusal of another code than `request.invalid_fields`.
    fieldErrorsOfAnotherCode('/code'),
  ];
  const { shell } = await scanShown();
  shell.replies(TURN_ON, ...failures);

  for (const _failure of failures) {
    await userEvent.clear(setupCodeBoxes());
    await userEvent.type(setupCodeBoxes(), `${CODE}{Enter}`);

    const shown = await waitFor(() => toastOf("Couldn't turn on two-step verification"));
    expect(within(shown).getByText(NOTHING_CHANGED)).toBeDefined();
    expect(setupCodeBoxes().value).toBe(CODE);
    await act(async () => within(shown).getByRole('button', { name: 'Close' }).click());
    await waitFor(() => expect(screen.queryByText("Couldn't turn on two-step verification")).toBeNull());
  }
});

test('sign_in_045_no_answer_of_turn_on_shows_the_toast_of_no_connection_and_an_answered_failure_says_nothing', async () => {
  const { shell } = await scanShown();
  shell.replies(TURN_ON, { kind: 'no_answer' }, { kind: 'answered', code: 'request.email_unverified' });

  await userEvent.type(setupCodeBoxes(), `${CODE}{Enter}`);
  expect(await within(screen.getByRole('region')).findByText('No connection')).toBeDefined();

  await userEvent.click(turnOnButton());
  await waitFor(() => expect(shell.requestsOf(TURN_ON)).toHaveLength(2));
  await waitFor(() => expect(turnOnButton().getAttribute('aria-disabled')).not.toBe('true'));
  expect(within(screen.getByRole('region')).queryByText("Couldn't turn on two-step verification")).toBeNull();
  expect(setupCodeBoxes().value).toBe(CODE);
});

test('sign_in_046_a_selection_that_holds_a_part_of_the_qr_code_its_line_the_key_or_copy_key_gives_no_copy_and_no_cut', async () => {
  await scanShown();
  const key = screen.getByText(KEY);
  const across = document.createRange();
  across.setStart(screen.getByText(SCAN_LINE), 0);
  across.setEnd(key.firstChild ?? key, 4);
  const toTheKey = document.createRange();
  toTheKey.setStart(screen.getByText(SCAN_LINE), 0);
  toTheKey.setEnd(key, 0);

  for (const [what, selected] of [
    ['from the line above into the key', across],
    ['from the line above to the key, before its first character', toTheKey],
    ['the QR code', rangeOf(qrCode(), 'whole')],
    ['the line that names the key', rangeOf(screen.getByText("Can't scan? Enter this key in the app."))],
    ['the key', rangeOf(key)],
    ['Copy key', rangeOf(screen.getByRole('button', { name: 'Copy key' }))],
  ] as const) {
    expect(copyAndCut(selected), what).toEqual({ copy: true, cut: true });
  }
});

test('sign_in_046_a_copy_and_a_cut_of_the_key_that_an_element_stops_on_their_way_are_canceled', async () => {
  await scanShown();

  expect(copyAndCut(rangeOf(screen.getByText(KEY)), true)).toEqual({ copy: true, cut: true });
});

test('sign_in_046_a_selection_of_the_key_gives_no_copy_and_no_cut_from_the_drawing_that_shows_it', async () => {
  const { shell } = await setupShown([{ kind: 'waits' }]);
  await waitFor(() => expect(shell.requestsOf(START_SETUP)).toHaveLength(1));

  const canceled = await copyAndCutAsDrawn(
    () => screen.queryByText(KEY),
    () => shell.answerWaiting(START_SETUP, setupStarted),
  );

  expect(canceled).toEqual({ copy: true, cut: true });
});

test('sign_in_046_a_selection_of_the_heading_alone_or_of_the_line_above_alone_is_not_canceled', async () => {
  await scanShown();

  for (const [what, selected] of [
    ['the heading', rangeOf(screen.getByRole('heading', { name: HEADING }))],
    ['the line above', rangeOf(screen.getByText(SCAN_LINE))],
  ] as const) {
    expect(copyAndCut(selected), what).toEqual({ copy: false, cut: false });
  }
});
