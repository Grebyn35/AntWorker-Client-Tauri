import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { undraw } from '../../tests/window/draw';
import { expectAccessible, moveClock, personWithClock } from '../../tests/window/page';
import { cancelButton, dialogShown, PROOF } from '../../tests/window/proof';
import { removeStandInShell } from '../../tests/window/shell';
import {
  REFERENCE,
  refusal,
  SCAN_LINE,
  START_SETUP,
  setupShown,
  setupStarted,
  TURN_ON,
} from '../../tests/window/sign_in';

afterEach(() => {
  undraw();
  removeStandInShell();
});

const SIGN_OUT = 'DELETE /v1/users/me/sessions/current';

/** The lines of a setup that ran out, and of a start that was given up in Confirm it's you. */
const RAN_OUT = 'This setup has run out: one lasts 15 minutes. Start again to get a new code to scan.';
const GAVE_UP = "Confirm it's you to get a code to scan.";

/** The title of the note, and of the toast, of a start that failed. */
const COULDNT_START = "Couldn't start the setup";

/** A second setup, whose key differs from the first's. */
const anotherSetup = {
  kind: 'success' as const,
  status: 200,
  body: {
    secret: 'KRSXG5CTMVRXEZLU',
    uri: 'otpauth://totp/Workspace:o?secret=KRSXG5CTMVRXEZLU',
    expires_at: '2026-12-11T10:30:00Z',
  },
};

const startAgainButton = () => screen.getByRole('button', { name: 'Start again' });
const signOutLink = () => screen.getByRole('link', { name: 'Sign out' });

/** The toast whose title is `title`. */
function toastOf(title: string): HTMLElement {
  const shown = within(screen.getByRole('region')).getByText(title).closest('[data-slot="toast"]');
  if (!(shown instanceof HTMLElement)) {
    throw new Error(`no toast holds ${title}`);
  }
  return shown;
}

/**
 * Shows the setup to scan, and then the panel of a setup that ran out, as `Turn on` was refused, to
 * `person`, as `userEvent` or `personWithClock` gives one.
 */
async function ranOutShown(person: Pick<typeof userEvent, 'type'> = userEvent) {
  const drawn = await setupShown([setupStarted]);
  drawn.shell.replies(TURN_ON, refusal(422, 'auth.setup_expired'));
  await screen.findByText(SCAN_LINE);
  await person.type(screen.getByRole('textbox', { name: 'Code from the app' }), '421337{Enter}');
  await screen.findByText(RAN_OUT);
  return drawn;
}

test('sign_in_042_start_again_sends_the_start_works_meanwhile_and_shows_the_setup_that_it_answered', async () => {
  const { shell } = await ranOutShown();
  shell.replies(START_SETUP, { kind: 'waits' });

  await userEvent.click(startAgainButton());
  await userEvent.click(startAgainButton());
  await userEvent.click(signOutLink());

  expect(startAgainButton().getAttribute('aria-disabled')).toBe('true');
  expect(signOutLink().getAttribute('aria-disabled')).toBe('true');
  expect(shell.requestsOf(START_SETUP)).toHaveLength(2);
  expect(shell.requestsOf(SIGN_OUT)).toEqual([]);
  await act(async () => shell.answerWaiting(START_SETUP, anotherSetup));

  expect(await screen.findByText('KRSX G5CT MVRX EZLU')).toBeDefined();
  expect(screen.getByText(SCAN_LINE)).toBeDefined();
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Code from the app' })),
  );
});

test('sign_in_042_too_many_starts_say_when_under_start_again_which_waits_until_then', async () => {
  const person = personWithClock();
  const { shell } = await ranOutShown(person);
  shell.replies(START_SETUP, { kind: 'waits' });

  await person.click(startAgainButton());
  await act(async () =>
    shell.answerWaiting(START_SETUP, refusal(429, 'request.rate_limited', { retry_after: 720 })),
  );
  shell.replies(START_SETUP, anotherSetup);

  expect(screen.getByRole('status').textContent).toBe('Too many tries. Try again in 12 minutes.');
  expect(startAgainButton().nextElementSibling).toBe(screen.getByRole('status'));
  expect(startAgainButton().hasAttribute('disabled')).toBe(true);
  expect(shell.requestsOf(START_SETUP)).toHaveLength(2);
  moveClock(719_999);
  expect(screen.getByRole('status').textContent).toBe('Too many tries. Try again in 1 minute.');
  moveClock(1);
  expect(screen.queryByRole('status')).toBeNull();
  await person.click(startAgainButton());
  expect(shell.requestsOf(START_SETUP)).toHaveLength(3);
});

test('sign_in_042_another_failure_of_start_again_shows_the_toast_that_names_it_and_an_answered_one_says_nothing', async () => {
  const { shell } = await ranOutShown();
  shell.replies(START_SETUP, refusal(500, 'request.internal_error'), {
    kind: 'answered',
    code: 'request.reauthentication_required',
  });

  await userEvent.click(startAgainButton());
  const shown = await waitFor(() => toastOf(COULDNT_START));
  expect(
    within(shown).getByText(`Nothing was changed. Try again, or quote reference ${REFERENCE}.`),
  ).toBeDefined();
  await act(async () => within(shown).getByRole('button', { name: 'Close' }).click());
  await waitFor(() => expect(screen.queryByText(COULDNT_START)).toBeNull());
  await waitFor(() => expect(startAgainButton().getAttribute('aria-disabled')).not.toBe('true'));

  await userEvent.click(startAgainButton());
  await waitFor(() => expect(shell.requestsOf(START_SETUP)).toHaveLength(3));
  await waitFor(() => expect(startAgainButton().getAttribute('aria-disabled')).not.toBe('true'));
  expect(screen.getByText(RAN_OUT)).toBeDefined();
  expect(screen.queryByText(COULDNT_START)).toBeNull();
});

test('sign_in_043_a_start_that_fails_shows_the_note_of_the_failure_beside_sign_out_and_try_again_sends_it_again', async () => {
  const { shell, root } = await setupShown([refusal(500, 'request.internal_error'), { kind: 'waits' }]);

  const note = await screen.findByRole('alert');
  expect(note.textContent).toBe(
    `${COULDNT_START}Try again. If it keeps failing, quote reference ${REFERENCE}.`,
  );
  expect(screen.getByRole('button', { name: 'Copy reference' })).toBeDefined();
  expect(signOutLink().getAttribute('aria-disabled')).not.toBe('true');
  await expectAccessible(root);
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(shell.requestsOf(START_SETUP)).toHaveLength(2);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
  expect(signOutLink().getAttribute('aria-disabled')).toBe('true');
  await act(async () => shell.answerWaiting(START_SETUP, setupStarted));
  expect(await screen.findByText(SCAN_LINE)).toBeDefined();
});

test('sign_in_043_no_answer_and_an_answered_failure_of_the_start_show_the_note_with_their_lines', async () => {
  for (const [failure, line] of [
    [{ kind: 'no_answer' as const }, 'Check your connection, then try again.'],
    [{ kind: 'answered' as const, code: 'request.email_unverified' }, 'Try again.'],
  ] as const) {
    await setupShown([failure]);

    expect((await screen.findByRole('alert')).textContent).toBe(`${COULDNT_START}${line}`);
    expect(screen.queryByRole('button', { name: 'Copy reference' })).toBeNull();
    undraw();
    removeStandInShell();
  }
});

test('sign_in_044_a_start_given_up_in_confirm_it_s_you_shows_the_line_and_start_again_which_takes_focus', async () => {
  const { shell, root } = await setupShown([PROOF, setupStarted]);

  await dialogShown();
  await userEvent.click(cancelButton());

  expect(await screen.findByText(GAVE_UP)).toBeDefined();
  await waitFor(() => expect(document.activeElement).toBe(startAgainButton()));
  expect(signOutLink()).toBeDefined();
  expect(screen.queryByRole('alert')).toBeNull();
  await expectAccessible(root);
  await userEvent.click(startAgainButton());
  expect(await screen.findByText(SCAN_LINE)).toBeDefined();
  expect(shell.requestsOf(START_SETUP)).toHaveLength(2);
});

test('sign_in_044_a_start_of_the_note_s_try_again_given_up_shows_the_line_and_start_again', async () => {
  await setupShown([refusal(500, 'request.internal_error'), PROOF]);
  await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));

  await dialogShown();
  await userEvent.click(cancelButton());

  expect(await screen.findByText(GAVE_UP)).toBeDefined();
  expect(startAgainButton()).toBeDefined();
});

test('sign_in_022_sign_out_of_set_up_authenticator_ends_the_session_and_sign_in_shows_with_no_line', async () => {
  const { shell } = await setupShown([setupStarted]);
  shell.replies(SIGN_OUT, { kind: 'success', status: 204, body: null });
  await screen.findByText(SCAN_LINE);

  await userEvent.click(signOutLink());

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
  expect(screen.queryByText('You were signed out on this device. Sign in again to carry on.')).toBeNull();
  expect(shell.requestsOf(SIGN_OUT)).toEqual([{ operation: SIGN_OUT }]);
});

test('sign_in_022_while_sign_out_of_set_up_authenticator_is_under_way_its_boxes_turn_on_start_again_and_try_again_wait', async () => {
  const { shell } = await setupShown([setupStarted]);
  shell.replies(SIGN_OUT, { kind: 'waits' });
  shell.replies(TURN_ON, { kind: 'waits' });
  await screen.findByText(SCAN_LINE);

  await userEvent.click(signOutLink());
  await userEvent.click(screen.getByRole('button', { name: 'Turn on' }));

  expect(screen.getByRole('button', { name: 'Turn on' }).hasAttribute('disabled')).toBe(true);
  expect((screen.getByRole('textbox', { name: 'Code from the app' }) as HTMLInputElement).disabled).toBe(
    true,
  );
  expect(shell.requestsOf(TURN_ON)).toEqual([]);

  for (const shown of [ranOutShown, () => setupShown([refusal(500, 'request.internal_error')])]) {
    undraw();
    removeStandInShell();
    const next = await shown();
    next.shell.replies(SIGN_OUT, { kind: 'waits' });
    await screen.findByRole('link', { name: 'Sign out' });
    await waitFor(() => expect(signOutLink().getAttribute('aria-disabled')).not.toBe('true'));
    await userEvent.click(signOutLink());
    const again = screen.getByRole('button', { name: /^(Start again|Try again)$/u });
    await userEvent.click(again);

    expect(again.hasAttribute('disabled')).toBe(true);
    expect(next.shell.requestsOf(START_SETUP)).toHaveLength(1);
  }
});

test('sign_in_022_a_sign_out_of_set_up_authenticator_that_fails_shows_the_toast_and_takes_a_press_again', async () => {
  const { shell } = await setupShown([setupStarted]);
  shell.replies(SIGN_OUT, refusal(500, 'request.internal_error'));
  await screen.findByText(SCAN_LINE);

  await userEvent.click(signOutLink());

  expect(await waitFor(() => toastOf("Couldn't sign out"))).toBeDefined();
  await waitFor(() => expect(signOutLink().getAttribute('aria-disabled')).not.toBe('true'));
});
