import { screen, within } from '@testing-library/dom';
import { act } from 'react';
import { expect, test } from 'vitest';
import { TOO_MANY } from '../../tests/window/answers';
import { moveClock, personWithClock } from '../../tests/window/clock';
import { draw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectAccessible, expectToastToGoOnceClosed, toastOf } from '../../tests/window/page';
import {
  copyingButton,
  expectCopyReferenceToCopy,
  expectFailedCopyOfTheReference,
  NOTHING_CHANGED,
  REFERENCE,
} from '../../tests/window/reference';
import { REFUSED, shellTakingLines } from '../../tests/window/shell';
import { shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { copyLink, type SendFailure, Toasts, toastDone, toastFailed, toastFailure, toastNews } from './index';

/** What a control's sign-in tried, in its words, as the area gives the title of its toast. */
const TITLE = "Couldn't sign in";

/** Draws the region of the toasts, and shows what `toastFailure` gives each of `failures`. */
function shown(...failures: SendFailure[]): void {
  draw(<Toasts />);
  act(() => {
    for (const failure of failures) {
      toastFailure(TITLE, failure);
    }
  });
}

test('shell_059_a_refusal_shows_a_toast_that_stays_with_the_trace_reference_and_the_button_that_copies_it', async () => {
  personWithClock();
  shown(REFUSED);

  moveClock(60_000);

  const failed = toastOf(TITLE);
  expect(within(failed).getByText(NOTHING_CHANGED)).toBeDefined();
  expect(within(failed).getByRole('button', { name: 'Copy reference' })).toBeDefined();
});

test('shell_059_the_toast_of_a_refusal_goes_once_it_is_closed', async () => {
  const person = personWithClock();
  shown(REFUSED);

  await expectToastToGoOnceClosed(person, TITLE);
});

test('shell_059_an_answer_that_the_copy_doesnt_document_shows_the_toast_with_no_trace_reference', async () => {
  personWithClock();
  shown({ kind: 'undocumented' });

  moveClock(60_000);

  const failed = toastOf(TITLE);
  expect(within(failed).getByText('Nothing was changed. Try again.')).toBeDefined();
  expect(within(failed).queryByRole('button', { name: 'Copy reference' })).toBeNull();
});

test('shell_059_a_request_answered_as_a_feature_turned_off_says_that_it_is_no_longer_available_and_another_answered_one_shows_nothing', async () => {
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
});

test('shell_060_once_the_toast_that_says_there_is_no_connection_is_closed_the_next_request_with_no_answer_shows_it_again', async () => {
  const person = personWithClock();
  shown({ kind: 'no_answer' });

  await expectToastToGoOnceClosed(person, 'No connection');
  act(() => toastFailure(TITLE, { kind: 'no_answer' }));

  expect(within(screen.getByRole('region')).getAllByText('No connection')).toHaveLength(1);
});

test('shell_064_a_refusal_of_too_many_requests_that_says_when_shows_a_toast_that_stays_and_says_when_with_no_reference', async () => {
  personWithClock();
  shown({ ...REFUSED, ...TOO_MANY });

  moveClock(60_000);

  const failed = toastOf(TITLE);
  expect(within(failed).getByText('Too many tries. You can try again in 12 minutes.')).toBeDefined();
  expect(within(failed).queryByRole('button', { name: 'Copy reference' })).toBeNull();
});

test('shell_064_a_wait_that_leads_past_the_last_time_of_a_date_which_the_copy_lets_an_api_name_still_says_when', () => {
  personWithClock();
  shown({ ...REFUSED, ...TOO_MANY, retry_after: Number.MAX_SAFE_INTEGER });

  const failed = toastOf(TITLE);
  expect(within(failed).getByText(/^Too many tries\. You can try again in [\d,]+ days\.$/)).toBeDefined();
});

test('shell_064_a_refusal_of_too_many_requests_that_doesnt_say_when_quotes_the_reference', () => {
  personWithClock();
  shown({ ...REFUSED, status: 429, code: 'request.rate_limited' });

  const failed = toastOf(TITLE);
  expect(within(failed).getByText(NOTHING_CHANGED)).toBeDefined();
});

test('shell_064_a_refusal_of_another_code_that_says_when_quotes_the_reference_with_the_button_that_copies_it', () => {
  personWithClock();
  shown({ ...REFUSED, status: 503, code: 'request.unavailable', retry_after: 720 });

  const failed = toastOf(TITLE);
  expect(within(failed).getByText(NOTHING_CHANGED)).toBeDefined();
  expect(within(failed).getByRole('button', { name: 'Copy reference' })).toBeDefined();
});

/** What a control did, in its words, as the area gives the title of its toast. */
const DONE = 'A new code is on its way';

/** The line under {@link DONE}. */
const DONE_LINE = 'Use the newest email. Earlier codes no longer work.';

/** Draws the region of the toasts, and shows the toast of {@link DONE}, with `line`, where one is given. */
function shownDone(line?: string): void {
  draw(<Toasts />);
  act(() => toastDone(DONE, line));
}

test('shell_065_an_action_that_is_done_shows_a_toast_that_leaves_by_itself_after_4_seconds', async () => {
  for (const line of [DONE_LINE, undefined]) {
    personWithClock();
    shownDone(line);

    expect(within(toastOf(DONE)).getByRole('status').textContent).toBe(`${DONE}${line ?? ''}`);
    await expectAccessible(screen.getByRole('region'));
    moveClock(3_999);
    expect(screen.queryByText(DONE)).not.toBeNull();
    // At 4 seconds it begins to leave, and HeroUI's queue keeps it in the page for the 300
    // milliseconds after: one that began to leave sooner is gone before their end.
    moveClock(1);
    moveClock(299);
    expect(screen.queryByText(DONE)).not.toBeNull();
    moveClock(2);
    expect(screen.queryByText(DONE)).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('shell_065_a_toast_may_have_a_button_whose_press_does_what_the_area_says_and_stays_then', async () => {
  const person = personWithClock();
  const pressed: string[] = [];
  draw(<Toasts />);
  act(() => toastDone(DONE, DONE_LINE, { words: 'Show', onPress: () => pressed.push('Show') }));
  moveClock(60_000);

  await person.click(within(toastOf(DONE)).getByRole('button', { name: 'Show' }));

  expect(pressed).toEqual(['Show']);
  await expectToastToGoOnceClosed(person, DONE);
});

test('shell_065_the_toast_of_an_action_that_is_done_goes_once_it_is_closed', async () => {
  const person = personWithClock();
  shownDone(DONE_LINE);

  await expectToastToGoOnceClosed(person, DONE);
});

test('shell_061_copy_reference_copies_the_whole_trace_id_and_says_copied_for_2_seconds', async () => {
  await expectCopyReferenceToCopy(
    () => shown(REFUSED),
    () => toastOf(TITLE),
  );
});

test('shell_061_a_copy_that_fails_leaves_the_button_as_it_was_and_shows_a_toast_that_says_so', async () => {
  await expectFailedCopyOfTheReference(
    () => shown(REFUSED),
    () => toastOf(TITLE),
  );
});

test('shell_061_a_screen_reader_hears_the_copy_as_a_status_until_the_toast_of_the_button_closes', async () => {
  const { shell, person } = copyingButton(
    () => shown(REFUSED),
    () => toastOf(TITLE),
    'Copy reference',
  );
  shell.answer('copy', () => null);
  const heard = () => screen.getAllByRole('status').map((status) => status.textContent);

  await person.click(within(toastOf(TITLE)).getByRole('button', { name: 'Copy reference' }));
  expect(heard()).toContain('Copied');
  await expectToastToGoOnceClosed(person, TITLE);

  expect(heard()).not.toContain('Copied');
});

/**
 * The title that an area gives its toast: the heading that UI-05 gives a read of the session again
 * that failed.
 */
const FAILED = "Can't reach the server";

/** The line under {@link FAILED}. */
const FAILED_LINE = 'Check your connection, then try again.';

/** Draws the region of the toasts, and shows the toast of {@link FAILED}. */
function shownFailed(): void {
  draw(<Toasts />);
  act(() => toastFailed(FAILED, FAILED_LINE));
}

test('shell_070_a_failure_that_an_area_gives_with_its_line_shows_a_toast_that_stays_with_no_reference', async () => {
  personWithClock();
  shownFailed();

  moveClock(60_000);

  const failed = toastOf(FAILED);
  expect(within(failed).getByText(FAILED_LINE)).toBeDefined();
  expect(within(failed).queryByRole('button', { name: 'Copy reference' })).toBeNull();
});

test('shell_070_the_toast_of_a_failure_that_an_area_gives_with_its_line_goes_once_it_is_closed', async () => {
  const person = personWithClock();
  shownFailed();

  await expectToastToGoOnceClosed(person, FAILED);
});

/** The title that an area gives the toast of something that happened to the person. */
const NEWS = 'You no longer have access to Acme';

/** The line under {@link NEWS}. */
const NEWS_LINE = "You're now in Side Project.";

/** Draws the region of the toasts, and shows the toast of {@link NEWS}. */
function shownNews(): void {
  draw(<Toasts />);
  act(() => toastNews(NEWS, NEWS_LINE));
}

test('shell_084_something_that_happened_to_the_person_shows_a_toast_of_its_title_and_line_that_stays', async () => {
  personWithClock();
  shownNews();

  moveClock(60_000);

  const news = toastOf(NEWS);
  expect(within(news).getByText(NEWS_LINE)).toBeDefined();
  expect(within(news).queryByRole('button', { name: 'Copy reference' })).toBeNull();
});

test('shell_084_the_toast_of_something_that_happened_to_the_person_goes_once_it_is_closed', async () => {
  const person = personWithClock();
  shownNews();

  await expectToastToGoOnceClosed(person, NEWS);
});

test('shell_084_the_toast_of_something_that_happened_to_the_person_goes_once_the_area_closes_it', () => {
  personWithClock();
  draw(<Toasts />);
  let close = (): void => undefined;
  act(() => {
    close = toastNews(NEWS, NEWS_LINE);
  });
  expect(toastOf(NEWS)).toBeDefined();

  act(() => close());
  moveClock(1_000);

  expect(screen.queryByText(NEWS)).toBeNull();
});

test('shell_062_the_window_draws_the_region_of_the_toasts_once', async () => {
  shellOfTheWindow({ kind: 'waits' });

  await startTheWindow();
  await screen.findByRole('status', { name: 'Starting' });
  const areaOfTheWindow = await import('./index');
  act(() => areaOfTheWindow.toastFailure(TITLE, { kind: 'no_answer' }));

  // The composition file draws the window outside `act`, so the region may take up the queue's
  // toast after the toast was added, once its own effects have run.
  expect(await screen.findAllByRole('region')).toHaveLength(1);
  expect(within(screen.getByRole('region')).getByText('No connection')).toBeDefined();
});

test('shell_136_the_copy_of_a_link_says_so_in_a_toast_or_that_it_failed', async () => {
  const shell = shellTakingLines();
  shell.answer('copy_public_link', () => null);
  draw(<Toasts />);

  act(() => copyLink('/v1/public/workspace-files/a'));

  await screen.findByRole('alertdialog', { name: 'Link copied' });
  expect(shell.inputsOf('copy_public_link')).toEqual([{ file: '/v1/public/workspace-files/a' }]);
  shell.answer('copy_public_link', () => Promise.reject('not_copied'));
  act(() => copyLink('/v1/public/workspace-files/a'));
  const failed = await screen.findByRole('alertdialog', { name: "Couldn't copy the public link" });
  expect(within(failed).getByText('Nothing was changed. Try again.')).toBeDefined();
});

test('shell_059_a_line_that_the_area_gives_stands_in_the_place_of_the_one_that_says_that_nothing_was_changed', async () => {
  personWithClock();
  draw(<Toasts />);
  const line = (reference: string | null): string => `It is done. ${reference ?? 'No reference'}.`;
  for (const [failure, says, copies] of [
    [REFUSED, `It is done. ${REFERENCE}.`, true],
    [{ kind: 'undocumented' }, 'It is done. No reference.', false],
    [{ ...REFUSED, ...TOO_MANY }, 'It is done. No reference.', false],
    [{ kind: 'answered', code: 'request.feature_disabled' }, 'It is done. No reference.', false],
    [{ kind: 'no_answer' }, 'It is done. No reference.', false],
  ] as const) {
    let close: () => void = () => undefined;
    act(() => {
      close = toastFailure(TITLE, failure, line);
    });
    const failed = toastOf(TITLE);
    expect(within(failed).getByText(says)).toBeDefined();
    expect(within(failed).queryByRole('button', { name: 'Copy reference' }) !== null).toBe(copies);
    act(close);
    moveClock(500);
  }
});
