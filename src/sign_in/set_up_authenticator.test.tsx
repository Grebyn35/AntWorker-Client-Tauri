import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, test } from 'vitest';
import { undraw } from '../../tests/window/draw';
import {
  expectAccessible,
  expectStillBars,
  moveClock,
  personWithClock,
  toastOf,
} from '../../tests/window/page';
import { removeStandInShell } from '../../tests/window/shell';
import {
  copyAndCut,
  copyAndCutAsDrawn,
  expectSixBoxes,
  RAN_OUT,
  REFERENCE,
  rangeOf,
  refusal,
  SCAN_LINE,
  SECRET,
  SETUP_URI,
  SIGN_OUT,
  START_SETUP,
  setupShown,
  setupStarted,
  signOutLink,
  TURN_ON,
  typeAndPress,
  UNAVAILABLE,
} from '../../tests/window/sign_in';
import { QrCode } from '../components';

afterEach(() => {
  undraw();
  removeStandInShell();
});

/** A code of the form that the copy of the contract gives one. */
const CODE = '421337';

/** The line of a wrong code. */
const WRONG = 'That code is not right. Enter the one your app shows now.';

/** The code boxes, which their label names, and which take the code in one input. */
function codeBoxes(): HTMLInputElement {
  const input = screen.getByRole('textbox', { name: 'Code from the app' });
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('the code boxes take their characters in an input');
  }
  return input;
}

const turnOnButton = () => screen.getByRole('button', { name: 'Turn on' });
const qrCode = () => screen.getByRole('img', { name: 'QR code to scan with your authenticator app' });

/** Shows the setup to scan, which the start answered with the first of `starts`. */
async function scanShown(starts = [setupStarted]) {
  const drawn = await setupShown(starts);
  await screen.findByText(SCAN_LINE);
  return drawn;
}

test('sign_in_033_the_screen_sends_the_start_as_it_shows_with_still_bars_meanwhile_and_sign_out_takes_no_press', async () => {
  const { shell, root } = await setupShown([{ kind: 'waits' }]);

  // The screen's effect sends the start once the heading has drawn: 1 of 150 probes read no
  // request when the heading showed, and all 150 a turn later.
  await waitFor(() => expect(shell.requestsOf(START_SETUP)).toEqual([{ operation: START_SETUP }]));
  expectStillBars(root);
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
  expect(signOutLink().getAttribute('aria-disabled')).toBe('true');
  await userEvent.click(signOutLink());
  expect(shell.requestsOf(SIGN_OUT)).toEqual([]);
  await expectAccessible(root);
});

test('sign_in_034_the_setup_shows_its_line_the_qr_code_of_its_uri_its_key_in_groups_of_4_the_boxes_turn_on_and_sign_out', async () => {
  const { root } = await scanShown();

  const drawn = qrCode().querySelector('path')?.getAttribute('d') ?? '';
  expect(drawn).not.toBe('');
  expect(renderToStaticMarkup(<QrCode value={SETUP_URI} size={132} />)).toContain(`d="${drawn}"`);
  expect(screen.getByText("Can't scan? Enter this key in the app.")).toBeDefined();
  expect(screen.getByText('JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP')).toBeDefined();
  expect(screen.getByRole('button', { name: 'Copy key' })).toBeDefined();
  expect(turnOnButton()).toBeDefined();
  expect(signOutLink().getAttribute('aria-disabled')).not.toBe('true');
  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
  await expectAccessible(root);
});

test('sign_in_034_a_key_whose_length_is_no_multiple_of_4_ends_with_a_shorter_group', async () => {
  await scanShown([
    {
      kind: 'success',
      status: 200,
      body: { secret: 'ABCDEF', uri: SETUP_URI, expires_at: '2026-12-11T10:15:00Z' },
    },
  ]);

  expect(screen.getByText('ABCD EF')).toBeDefined();
});

test('sign_in_034_the_six_boxes_take_six_characters_and_no_seventh', async () => {
  await scanShown();

  await expectSixBoxes(codeBoxes);
});

test('sign_in_035_copy_key_copies_the_secret_as_it_was_answered', async () => {
  const { shell } = await scanShown();
  shell.answer('copy_secret', () => null);

  await userEvent.click(screen.getByRole('button', { name: 'Copy key' }));

  expect(shell.inputsOf('copy_secret')).toEqual([{ text: SECRET }]);
  expect(screen.getByRole('button', { name: 'Copied' })).toBeDefined();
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
});

test('sign_in_036_turn_on_and_enter_send_the_code_as_it_was_typed', async () => {
  const { shell } = await scanShown();
  shell.replies(TURN_ON, { kind: 'waits' });

  await userEvent.keyboard(CODE);
  await userEvent.click(turnOnButton());
  expect(shell.requestsOf(TURN_ON)).toEqual([{ operation: TURN_ON, body: { code: CODE } }]);

  const second = await scanShown();
  second.shell.replies(TURN_ON, { kind: 'waits' });
  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
  await userEvent.keyboard('42{Enter}');
  expect(second.shell.requestsOf(TURN_ON)).toEqual([{ operation: TURN_ON, body: { code: '42' } }]);
});

test('sign_in_036_while_turn_on_is_under_way_it_works_and_the_boxes_and_sign_out_wait', async () => {
  const { shell, root } = await scanShown();
  shell.replies(TURN_ON, { kind: 'waits' });

  await userEvent.keyboard(CODE);
  await userEvent.click(turnOnButton());
  await userEvent.click(turnOnButton());
  await userEvent.click(signOutLink());
  await userEvent.keyboard('{Enter}');

  expect(turnOnButton().getAttribute('aria-disabled')).toBe('true');
  expect(codeBoxes().disabled).toBe(true);
  expect(signOutLink().getAttribute('aria-disabled')).toBe('true');
  expect(shell.requestsOf(TURN_ON)).toHaveLength(1);
  expect(shell.requestsOf(SIGN_OUT)).toEqual([]);
  await expectAccessible(root);
});

test('sign_in_040_a_wrong_code_empties_and_marks_the_boxes_says_so_and_takes_focus_while_the_setup_stays', async () => {
  const { shell, root } = await scanShown();
  shell.replies(
    TURN_ON,
    refusal(422, 'auth.wrong_code'),
    refusal(400, 'request.invalid_fields', { errors: [{ field: '/code', code: 'invalid_format' }] }),
  );

  for (let tried = 0; tried < 2; tried += 1) {
    await typeAndPress(codeBoxes(), CODE, turnOnButton);

    expect((await screen.findByRole('alert')).textContent).toBe(WRONG);
    expect(codeBoxes().value).toBe('');
    expect(codeBoxes().getAttribute('aria-invalid')).toBe('true');
    await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
    expect(qrCode()).toBeDefined();
    expect(screen.getByText('JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP')).toBeDefined();
  }
  await expectAccessible(root);
});

test('sign_in_040_the_next_turn_on_takes_the_mark_and_the_line_away', async () => {
  const { shell } = await scanShown();
  shell.replies(TURN_ON, refusal(422, 'auth.wrong_code'), { kind: 'waits' });
  await userEvent.type(codeBoxes(), `${CODE}{Enter}`);
  await screen.findByRole('alert');

  await userEvent.type(codeBoxes(), `${CODE}{Enter}`);

  expect(screen.queryByRole('alert')).toBeNull();
  expect(codeBoxes().getAttribute('aria-invalid')).not.toBe('true');
});

test('sign_in_041_a_setup_that_ran_out_says_so_as_an_alert_with_start_again_which_takes_focus_beside_sign_out', async () => {
  const { shell, root } = await scanShown();
  shell.replies(TURN_ON, refusal(422, 'auth.setup_expired'));

  await userEvent.type(codeBoxes(), `${CODE}{Enter}`);

  expect((await screen.findByRole('alert')).textContent).toBe(RAN_OUT);
  const startAgain = screen.getByRole('button', { name: 'Start again' });
  await waitFor(() => expect(document.activeElement).toBe(startAgain));
  expect(screen.queryByText(SCAN_LINE)).toBeNull();
  expect(screen.queryByRole('img', { name: 'QR code to scan with your authenticator app' })).toBeNull();
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Turn on' })).toBeNull();
  expect(signOutLink()).toBeDefined();
  await expectAccessible(root);
});

test('sign_in_045_too_many_tries_of_turn_on_says_when_under_it_and_it_waits_until_then', async () => {
  const person = personWithClock();
  const { shell } = await scanShown();
  shell.replies(TURN_ON, { kind: 'waits' });

  await person.type(codeBoxes(), `${CODE}{Enter}`);
  await act(async () =>
    shell.answerWaiting(TURN_ON, refusal(429, 'request.rate_limited', { retry_after: 720 })),
  );

  expect(screen.getByRole('status').textContent).toBe('Too many tries. Try again in 12 minutes.');
  expect(turnOnButton().nextElementSibling).toBe(screen.getByRole('status'));
  expect(turnOnButton().hasAttribute('disabled')).toBe(true);
  await person.keyboard('{Enter}');
  expect(shell.requestsOf(TURN_ON)).toHaveLength(1);
  moveClock(719_999);
  expect(screen.getByRole('status').textContent).toBe('Too many tries. Try again in 1 minute.');
  moveClock(1);
  expect(screen.queryByRole('status')).toBeNull();
  expect(turnOnButton().hasAttribute('disabled')).toBe(false);

  await person.click(turnOnButton());
  await act(async () => shell.answerWaiting(TURN_ON, UNAVAILABLE));
  expect(shell.requestsOf(TURN_ON)).toHaveLength(2);
  expect(screen.queryByRole('status')).toBeNull();
  expect(turnOnButton().hasAttribute('disabled')).toBe(false);
});

test('sign_in_045_another_failure_of_turn_on_shows_the_toast_that_names_it_and_keeps_the_code', async () => {
  const failures = [
    refusal(500, 'request.internal_error'),
    refusal(400, 'request.invalid_fields', { errors: [{ field: '/other', code: 'unknown' }] }),
    refusal(429, 'request.rate_limited'),
  ];
  const { shell } = await scanShown();
  shell.replies(TURN_ON, ...failures);

  for (const _failure of failures) {
    await userEvent.clear(codeBoxes());
    await userEvent.type(codeBoxes(), `${CODE}{Enter}`);

    const shown = await waitFor(() => toastOf("Couldn't turn on two-step verification"));
    expect(
      within(shown).getByText(`Nothing was changed. Try again, or quote reference ${REFERENCE}.`),
    ).toBeDefined();
    expect(codeBoxes().value).toBe(CODE);
    await act(async () => within(shown).getByRole('button', { name: 'Close' }).click());
    await waitFor(() => expect(screen.queryByText("Couldn't turn on two-step verification")).toBeNull());
  }
});

test('sign_in_045_no_answer_of_turn_on_shows_the_toast_of_no_connection_and_an_answered_failure_says_nothing', async () => {
  const { shell } = await scanShown();
  shell.replies(TURN_ON, { kind: 'no_answer' }, { kind: 'answered', code: 'request.email_unverified' });

  await userEvent.type(codeBoxes(), `${CODE}{Enter}`);
  expect(await within(screen.getByRole('region')).findByText('No connection')).toBeDefined();

  await userEvent.click(turnOnButton());
  await waitFor(() => expect(shell.requestsOf(TURN_ON)).toHaveLength(2));
  await waitFor(() => expect(turnOnButton().getAttribute('aria-disabled')).not.toBe('true'));
  expect(within(screen.getByRole('region')).queryByText("Couldn't turn on two-step verification")).toBeNull();
  expect(codeBoxes().value).toBe(CODE);
});

/** The key of {@link SECRET} as the screen shows it, in groups of 4 characters. */
const KEY = 'JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP';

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
    ['the heading', rangeOf(screen.getByRole('heading', { name: 'Set up two-step verification' }))],
    ['the line above', rangeOf(screen.getByText(SCAN_LINE))],
  ] as const) {
    expect(copyAndCut(selected), what).toEqual({ copy: false, cut: false });
  }
});
