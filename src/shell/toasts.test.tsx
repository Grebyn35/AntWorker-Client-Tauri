import { screen, within } from '@testing-library/dom';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { draw } from '../../tests/window/draw';
import { expectAccessible, moveClock, personWithClock } from '../../tests/window/page';
import { removeStandInShell, shellTakingLines, TRACE_ID } from '../../tests/window/shell';
import { IMPORT_BOUND, startTheWindow } from '../../tests/window/window';
import { type SendFailure, Toasts, toastFailure } from './index';

afterEach(removeStandInShell);

/** What a control's sign-in tried, in its words, as the area gives the title of its toast. */
const TITLE = "Couldn't sign in";

/** A refusal that the copy of the contract documents for `POST /v1/sessions`. */
const REFUSAL: SendFailure = {
  kind: 'refusal',
  status: 500,
  code: 'request.internal_error',
  trace_id: TRACE_ID,
};

/** Draws the region of the toasts, and shows what `toastFailure` gives each of `failures`. */
function shown(...failures: SendFailure[]): void {
  draw(<Toasts />);
  act(() => {
    for (const failure of failures) {
      toastFailure(TITLE, failure);
    }
  });
}

/** The toast whose title is `title`, of the region of the toasts. */
function toastOf(title: string): HTMLElement {
  const region = screen.getByRole('region');
  const titled = within(region).getByText(title);
  const shown = titled.closest('[data-slot="toast"]');
  if (!(shown instanceof HTMLElement)) {
    throw new Error(`no toast holds ${title}`);
  }
  return shown;
}

test('shell_059_a_refusal_shows_a_toast_that_stays_with_the_trace_reference_and_the_button_that_copies_it', async () => {
  personWithClock();
  shown(REFUSAL);

  moveClock(60_000);

  const failed = toastOf(TITLE);
  expect(
    within(failed).getByText('Nothing was changed. Try again, or quote reference 4bf92f.'),
  ).toBeDefined();
  expect(within(failed).getByRole('button', { name: 'Copy reference' })).toBeDefined();
  await expectAccessible(screen.getByRole('region'));
});

test('shell_059_an_answer_that_the_copy_doesnt_document_shows_the_toast_with_no_trace_reference', () => {
  personWithClock();
  shown({ kind: 'undocumented' });

  moveClock(60_000);

  const failed = toastOf(TITLE);
  expect(within(failed).getByText('Nothing was changed. Try again.')).toBeDefined();
  expect(within(failed).queryByRole('button', { name: 'Copy reference' })).toBeNull();
});

test('shell_059_a_request_answered_as_a_feature_turned_off_says_that_it_is_no_longer_available_and_another_answered_one_shows_nothing', () => {
  personWithClock();
  shown({ kind: 'answered', code: 'request.unauthenticated' });
  // The region shows only while it holds a toast.
  expect(screen.queryByRole('region')).toBeNull();

  act(() => toastFailure(TITLE, { kind: 'answered', code: 'request.feature_disabled' }));
  moveClock(60_000);

  const failed = toastOf(TITLE);
  expect(within(failed).getByText('Nothing was changed. This is no longer available.')).toBeDefined();
  expect(within(failed).queryByRole('button', { name: 'Copy reference' })).toBeNull();
});

test('shell_060_requests_that_got_no_answer_show_one_toast_that_stays_and_says_there_is_no_connection', async () => {
  personWithClock();
  shown({ kind: 'no_answer' }, { kind: 'no_answer' });

  moveClock(60_000);

  const region = screen.getByRole('region');
  expect(within(region).getAllByText('No connection')).toHaveLength(1);
  const shownToast = toastOf('No connection');
  expect(
    within(shownToast).getByText('Nothing was changed. Check your connection, then try again.'),
  ).toBeDefined();
  expect(within(shownToast).queryByRole('button', { name: 'Copy reference' })).toBeNull();
  expect(within(region).queryByText(TITLE)).toBeNull();
  await expectAccessible(region);
});

test('shell_060_once_the_toast_that_says_there_is_no_connection_is_closed_the_next_request_with_no_answer_shows_it_again', async () => {
  const person = personWithClock();
  shown({ kind: 'no_answer' });

  await person.click(within(toastOf('No connection')).getByRole('button', { name: 'Close' }));
  moveClock(1_000);
  expect(screen.queryByText('No connection')).toBeNull();
  act(() => toastFailure(TITLE, { kind: 'no_answer' }));

  expect(within(screen.getByRole('region')).getAllByText('No connection')).toHaveLength(1);
});

test('shell_061_copy_reference_copies_the_whole_trace_id_and_says_copied_for_2_seconds', async () => {
  const shell = shellTakingLines();
  shell.answer('copy', () => null);
  const person = personWithClock();
  shown(REFUSAL);

  await person.click(within(toastOf(TITLE)).getByRole('button', { name: 'Copy reference' }));

  expect(shell.inputsOf('copy')).toEqual([{ text: TRACE_ID }]);
  expect(within(toastOf(TITLE)).getByRole('button', { name: 'Copied' })).toBeDefined();
  moveClock(1_999);
  expect(within(toastOf(TITLE)).getByRole('button', { name: 'Copied' })).toBeDefined();
  moveClock(1);
  expect(within(toastOf(TITLE)).getByRole('button', { name: 'Copy reference' })).toBeDefined();
});

test('shell_061_a_copy_that_fails_leaves_the_button_as_it_was_and_shows_a_toast_that_says_so', async () => {
  const shell = shellTakingLines();
  shell.refuse('plugin:shell|copy');
  const person = personWithClock();
  shown(REFUSAL);

  await person.click(within(toastOf(TITLE)).getByRole('button', { name: 'Copy reference' }));
  moveClock(60_000);

  expect(within(toastOf(TITLE)).getByRole('button', { name: 'Copy reference' })).toBeDefined();
  const failed = toastOf("Couldn't copy the reference");
  expect(within(failed).getByText('Nothing was changed. Try again.')).toBeDefined();
});

test('shell_062_the_window_draws_the_region_of_the_toasts_once', IMPORT_BOUND, async () => {
  const shell = shellTakingLines();
  shell.answer('update_status', () => null);
  shell.answer('region', () => null);
  shell.replies('GET /v1/capabilities', { kind: 'waits' });

  await startTheWindow();
  await screen.findByRole('status', { name: 'Starting' });
  const shellOfTheWindow = await import('./index');
  act(() => shellOfTheWindow.toastFailure(TITLE, { kind: 'no_answer' }));

  expect(screen.getAllByRole('region')).toHaveLength(1);
  expect(within(screen.getByRole('region')).getByText('No connection')).toBeDefined();
});
