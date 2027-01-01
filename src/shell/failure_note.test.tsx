import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, useState } from 'react';
import { expect, test, vi } from 'vitest';
import { TOO_MANY } from '../../tests/window/answers';
import { moveClock, personWithClock } from '../../tests/window/clock';
import { expectDisabled, expectWaiting } from '../../tests/window/controls';
import { draw, undraw } from '../../tests/window/draw';
import { button, namesFailed, namesField, namesFollow, namesShown } from '../../tests/window/list';
import { expectAccessible, expectRightBeside } from '../../tests/window/page';
import {
  expectCopyReferenceToCopy,
  expectTheValueDrawnLastToBeCopied,
  OTHER_TRACE_ID,
  REFERENCE,
} from '../../tests/window/reference';
import { REFUSED } from '../../tests/window/shell';
import { ACME, workspacesRead } from '../../tests/window/workspaces';
import { FailureNote, type SendFailure, Toasts, useLostFocus } from './index';

/** What a screen couldn't read, in its words, as `App-02-Members-states.dc.html`'s note names it. */
const TITLE = "Couldn't load the members";

/** What {@link note} takes. */
interface NoteProps {
  readonly failure: SendFailure;
  readonly tryAgain: () => void;
  readonly disabled: boolean;
}

/** The note of {@link note}, on a page that holds the focus that its `Try again` lost. */
function Note({ failure, tryAgain, disabled }: NoteProps) {
  return (
    <FailureNote
      title={TITLE}
      failure={failure}
      onTryAgain={tryAgain}
      isDisabled={disabled}
      focus={useLostFocus()}
    />
  );
}

/**
 * The note of `failure`, whose `Try again` calls `tryAgain` and is disabled where `disabled` says so, beside
 * the region of the toasts.
 */
function note(failure: SendFailure, tryAgain = () => undefined, disabled = false) {
  return (
    <>
      <Note failure={failure} tryAgain={tryAgain} disabled={disabled} />
      <Toasts />
    </>
  );
}

/** Draws {@link note} of `failure`, whose `Try again` calls `tryAgain` and is disabled where `disabled` says so. */
function shown(failure: SendFailure, tryAgain = () => undefined, disabled = false) {
  return draw(note(failure, tryAgain, disabled));
}

/** The note's title and line, which a screen reader hears as an alert. */
const alert = () => screen.getByRole('alert');
const tryAgain = () => screen.getByRole('button', { name: 'Try again' });

test('shell_069_a_refusal_shows_the_title_and_the_line_with_the_trace_reference_and_copy_reference_beside_try_again', async () => {
  const pressed = vi.fn();
  const { root } = shown(REFUSED, pressed);

  expect(alert().textContent).toBe(`${TITLE}Try again. If it keeps failing, quote reference ${REFERENCE}.`);
  expect(within(alert()).getByText(TITLE)).toBeDefined();
  expectRightBeside(screen.getByRole('button', { name: 'Copy reference' }), tryAgain());
  await expectAccessible(root);
  await userEvent.click(tryAgain());
  expect(pressed).toHaveBeenCalledTimes(1);
});

test('shell_069_copy_reference_copies_the_whole_trace_id_and_says_copied_for_2_seconds', async () => {
  // The element that the note is drawn in, once the helper has drawn it, before it reads the note.
  let note = document.body;
  await expectCopyReferenceToCopy(
    () => {
      note = shown(REFUSED).root;
    },
    () => note,
  );
});

test('shell_069_a_note_drawn_again_with_another_refusal_copies_that_refusals_trace_id', async () => {
  await expectTheValueDrawnLastToBeCopied(
    note,
    REFUSED,
    { ...REFUSED, trace_id: OTHER_TRACE_ID },
    'Copy reference',
    OTHER_TRACE_ID,
  );
});

test('shell_069_no_answer_an_undocumented_answer_and_an_answered_failure_show_their_lines_with_no_reference', async () => {
  for (const [failure, line] of [
    [{ kind: 'no_answer' }, 'Check your connection, then try again.'],
    [{ kind: 'undocumented' }, 'Try again.'],
    [{ kind: 'answered', code: 'request.email_unverified' }, 'Try again.'],
  ] as const) {
    const { root } = shown(failure);

    expect(alert().textContent).toBe(`${TITLE}${line}`);
    expect(screen.queryByRole('button', { name: 'Copy reference' })).toBeNull();
    expectWaiting(tryAgain(), false);
    await expectAccessible(root);
    undraw();
  }
});

test('shell_069_a_refusal_of_too_many_requests_with_a_wait_says_when_and_try_again_waits_until_then', async () => {
  personWithClock();
  vi.setSystemTime(new Date('2026-12-11T10:00:00Z'));
  const pressed = vi.fn();
  const { root } = shown({ ...REFUSED, ...TOO_MANY }, pressed);

  expect(alert().textContent).toBe(`${TITLE}Too many tries. You can try again in 12 minutes.`);
  expectWaiting(tryAgain(), true);
  expect(screen.queryByRole('button', { name: 'Copy reference' })).toBeNull();
  await expectAccessible(root);
  moveClock(60_000);
  expect(alert().textContent).toBe(`${TITLE}Too many tries. You can try again in 11 minutes.`);
  moveClock(660_000);

  expect(alert().textContent).toBe(`${TITLE}Try again. If it keeps failing, quote reference ${REFERENCE}.`);
  expectWaiting(tryAgain(), false);
  expect(screen.getByRole('button', { name: 'Copy reference' })).toBeDefined();
});

test('shell_069_a_note_drawn_again_with_a_refusal_of_too_many_requests_with_a_wait_says_when_and_try_again_waits', () => {
  personWithClock();
  vi.setSystemTime(new Date('2026-12-11T10:00:00Z'));
  const { redraw } = shown(REFUSED);

  redraw(note({ ...REFUSED, ...TOO_MANY }));

  expect(alert().textContent).toBe(`${TITLE}Too many tries. You can try again in 12 minutes.`);
  expectWaiting(tryAgain(), true);
  expect(screen.queryByRole('button', { name: 'Copy reference' })).toBeNull();
});

test('shell_069_a_wait_that_leads_past_the_last_time_of_a_date_which_the_copy_lets_an_api_name_still_says_when', () => {
  personWithClock();
  draw(note({ ...REFUSED, ...TOO_MANY, retry_after: Number.MAX_SAFE_INTEGER }));

  expect(alert().textContent).toMatch(/Too many tries\. You can try again in [\d,]+ days\.$/);
  expectWaiting(tryAgain(), true);
});

test('shell_069_the_notes_line_sets_a_timer_only_while_try_again_waits', () => {
  personWithClock();
  vi.setSystemTime(new Date('2026-12-11T10:00:00Z'));
  const { redraw } = shown({ ...REFUSED, status: 429, code: 'request.rate_limited' });
  expect(vi.getTimerCount()).toBe(0);

  redraw(note({ ...REFUSED, status: 429, code: 'request.rate_limited', retry_after: 60 }));
  expect(vi.getTimerCount()).toBe(1);
  moveClock(60_000);

  expectWaiting(tryAgain(), false);
  expect(vi.getTimerCount()).toBe(0);
});

test('shell_069_a_refusal_of_another_code_that_says_when_or_of_too_many_requests_that_doesnt_shows_the_refusal_s_line_and_try_again_waits_not', () => {
  for (const failure of [
    { ...REFUSED, status: 503, code: 'request.unavailable', retry_after: 720 },
    { ...REFUSED, status: 429, code: 'request.rate_limited' },
  ]) {
    shown(failure);

    expect(alert().textContent).toBe(`${TITLE}Try again. If it keeps failing, quote reference ${REFERENCE}.`);
    expectWaiting(tryAgain(), false);
    expect(screen.getByRole('button', { name: 'Copy reference' })).toBeDefined();
    undraw();
  }
});

test('shell_069_try_again_is_disabled_while_the_area_says_so', async () => {
  shown(REFUSED, () => undefined, true);

  expectDisabled(tryAgain(), true);
  expectDisabled(screen.getByRole('button', { name: 'Copy reference' }), false);
});

/** Has {@link Page} show the note of a failure, or what stands there while it reads, where it gets `null`. */
let show: (failure: SendFailure | null) => void;

/** A page with no list, whose note's buttons give their focus on to the next note's. */
function Page() {
  const [failure, setFailure] = useState<SendFailure | null>(REFUSED);
  const focus = useLostFocus();
  show = (next) => act(() => setFailure(next));
  return failure === null ? null : (
    <FailureNote title={TITLE} failure={failure} onTryAgain={() => undefined} focus={focus} />
  );
}

test('shell_102_the_focus_that_copy_reference_takes_with_it_goes_to_the_try_again_that_shows', () => {
  // The note goes and shows again, and the button alone goes, as where the note waits for the end of a `Retry-After`.
  for (const failures of [[null, REFUSED], [{ ...REFUSED, ...TOO_MANY }]]) {
    draw(<Page />);
    act(() => button('Copy reference').focus());
    expect(document.activeElement).toBe(button('Copy reference'));

    for (const failure of failures) {
      show(failure);
    }

    expect(document.activeElement).toBe(button('Try again'));
    undraw();
  }
});

test('shell_103_the_focus_that_copy_reference_takes_with_it_goes_to_the_lists_search_field', async () => {
  const shell = await namesFailed(workspacesRead(ACME));
  act(() => button('Copy reference').focus());

  await namesFollow(shell);

  await namesShown(1);
  expect(document.activeElement).toBe(namesField());
});
