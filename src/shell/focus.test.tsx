import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, useState } from 'react';
import { expect, test, vi } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { moveClock, personWithClock } from '../../tests/window/clock';
import { aFrameDrawn, dialogOver, expectWaiting, pressByKey } from '../../tests/window/controls';
import { draw, undraw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  button,
  filterNames,
  namesDrawn,
  namesFailed,
  namesField,
  namesFollow,
  namesHeld,
  namesInDialog,
  namesShown,
  namesWhoseFieldWaits,
  namesWithNextPage,
  SECOND,
  searchNames,
  settleNames,
  THIRD,
} from '../../tests/window/list';
import { REFUSED } from '../../tests/window/shell';
import {
  ACME,
  ACME_LABS,
  LIST,
  NORTHWIND,
  SIDE_PROJECT,
  workspacesPage,
  workspacesRead,
} from '../../tests/window/workspaces';
import { FailureNote, type SendFailure, useLostFocus } from './index';

/** The words of the element that holds focus. */
function focused(): string | null | undefined {
  return document.activeElement?.textContent;
}

test('shell_101_where_the_last_page_came_focus_goes_from_load_more_to_the_first_row_that_the_page_added', async () => {
  await namesWithNextPage([ACME], workspacesRead(SIDE_PROJECT, ACME_LABS));

  await pressByKey(button('Load more'));

  await namesShown(3);
  expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  expect(focused()).toBe('Side Project');
});

test('shell_101_where_the_third_page_is_the_last_focus_goes_to_the_first_row_that_it_added', async () => {
  await namesWithNextPage([ACME], workspacesPage(THIRD, SIDE_PROJECT), workspacesRead(ACME_LABS));
  await pressByKey(button('Load more'));
  await namesShown(2);

  await userEvent.keyboard('{Enter}');

  expect(await namesShown(3)).toEqual(['Acme', 'Side Project', 'acme labs']);
  expect(focused()).toBe('acme labs');
});

test('shell_101_the_first_row_that_the_page_added_is_the_first_that_the_list_shows_as_the_area_settles_it', async () => {
  await namesWithNextPage([ACME], workspacesRead(SIDE_PROJECT, ACME_LABS));
  settleNames((rows) => [...rows].reverse());

  await pressByKey(button('Load more'));

  expect(await namesShown(3)).toEqual(['acme labs', 'Side Project', 'Acme']);
  expect(focused()).toBe('acme labs');
});

test('shell_101_a_row_that_the_area_makes_anew_as_the_page_comes_isnt_one_that_the_page_added', async () => {
  await namesWithNextPage([ACME], workspacesRead(SIDE_PROJECT));
  settleNames((rows) => rows.map((row) => ({ ...row })));

  await pressByKey(button('Load more'));

  expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
  expect(focused()).toBe('Side Project');
});

test('shell_101_where_the_last_page_added_no_row_focus_goes_to_the_last_row', async () => {
  await namesWithNextPage([ACME, SIDE_PROJECT, ACME_LABS], workspacesRead());

  await pressByKey(button('Load more'));

  await waitFor(() => expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull());
  expect(focused()).toBe('acme labs');
});

test('shell_101_where_no_row_shows_once_the_last_page_came_focus_goes_to_the_search_field', async () => {
  namesDrawn(workspacesPage(SECOND), workspacesRead());

  await pressByKey(await screen.findByRole('button', { name: 'Load more' }));

  await waitFor(() => expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull());
  expect(document.activeElement).toBe(namesField());
});

test('shell_101_where_a_read_of_the_first_page_took_load_more_away_focus_goes_to_the_search_field', async () => {
  const shell = await namesWithNextPage(
    [ACME],
    workspacesPage(THIRD, SIDE_PROJECT),
    workspacesRead(ACME, SIDE_PROJECT),
  );
  await pressByKey(button('Load more'));
  await namesShown(2);
  expect(focused()).toBe('Load more');

  await namesFollow(shell);

  await waitFor(() => expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull());
  expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
  expect(document.activeElement).toBe(namesField());
});

test('shell_101_where_a_read_of_the_first_page_that_took_load_more_away_fails_focus_goes_to_the_search_field', async () => {
  for (const change of [filterNames, () => searchNames('S')]) {
    const shell = await namesWithNextPage([ACME], { kind: 'waits' });
    await change();
    act(() => button('Load more').focus());

    await act(async () => shell.answerWaiting(LIST, INTERNAL_ERROR));

    expect(screen.getByText("Couldn't load the names")).toBeDefined();
    expect(document.activeElement).toBe(namesField());
    undrawAndRemoveStandInShell();
  }
});

test('shell_101_a_row_that_the_area_added_while_the_page_was_read_isnt_the_first_that_the_page_added', async () => {
  const shell = await namesWithNextPage([ACME], { kind: 'waits' });
  await pressByKey(button('Load more'));
  act(() => namesHeld().change(({ rows }) => [NORTHWIND, ...rows]));

  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));

  expect(await namesShown(3)).toEqual(['Northwind', 'Acme', 'Side Project']);
  expect(focused()).toBe('Side Project');
});

test('shell_101_the_button_keeps_focus_as_its_words_change', async () => {
  const shell = await namesWithNextPage([ACME], { kind: 'waits' }, { kind: 'waits' });

  await pressByKey(button('Load more'));
  expect(focused()).toBe('Loading');
  await act(async () => shell.answerWaiting(LIST, INTERNAL_ERROR));
  expect(screen.getByText("Couldn't load more.")).toBeDefined();
  expect(focused()).toBe('Try again');
  await userEvent.keyboard('{Enter}');
  expect(focused()).toBe('Loading');
  await act(async () => shell.answerWaiting(LIST, workspacesPage(THIRD, SIDE_PROJECT)));

  expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
  expect(focused()).toBe('Load more');
});

test('shell_101_where_the_button_holds_no_focus_as_it_goes_focus_stays_where_it_is', async () => {
  for (const moved of [() => button('Follow').focus(), () => button('Loading').blur()]) {
    const shell = await namesWithNextPage([ACME], { kind: 'waits' });
    await pressByKey(button('Load more'));
    act(moved);
    const elsewhere = document.activeElement;

    await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));

    expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
    expect(document.activeElement).toBe(elsewhere);
    undrawAndRemoveStandInShell();
  }
});

/**
 * What the page of {@link Page} shows from here on: the note of `failure`, whose `Try again` the page
 * has disabled where `disabled`, or `Bars` where it is `null`.
 */
let show: (failure: SendFailure | null, disabled?: boolean) => void;

/** Has the dialog of {@link AskedPage} stand over the page, with focus on its button, or takes it away. */
let ask: (asked: boolean) => void;

/** A page that shows the note of a failure of a read of its content, whose `Try again` takes it away. */
function Page() {
  const [failure, setFailure] = useState<SendFailure | null>(REFUSED);
  const [isDisabled, setDisabled] = useState(false);
  const focus = useLostFocus();
  show = (next, disabled = false) =>
    act(() => {
      setFailure(next);
      setDisabled(disabled);
    });
  return (
    <main>
      <h1>Terms</h1>
      {failure === null ? (
        <p>Bars</p>
      ) : (
        <FailureNote
          title="Couldn't read the terms"
          failure={failure}
          onTryAgain={() => setFailure(null)}
          isDisabled={isDisabled}
          focus={focus}
        />
      )}
      <button type="button">Elsewhere</button>
    </main>
  );
}

/** The page of {@link Page}, and a dialog of another part of the window, whose going draws nothing of the page. */
function AskedPage() {
  const [asked, setAsked] = useState(false);
  const [page] = useState(<Page />);
  ask = (next) => act(() => setAsked(next));
  return (
    <>
      {page}
      {asked ? (
        <div role="dialog" aria-label="The proof">
          <button type="button" ref={(drawn) => drawn?.focus()}>
            Continue
          </button>
        </div>
      ) : null}
    </>
  );
}

/** Draws {@link Page}, gives its note's `Try again` focus, and has the note go. */
function noteGoneWithFocus(): void {
  draw(<Page />);
  act(() => button('Try again').focus());
  show(null);
}

/** Draws {@link Page}, presses `Try again`, for which the note goes, and gives focus to `Elsewhere`. */
async function noteGoneThenElsewhere(): Promise<void> {
  draw(<Page />);
  await pressByKey(button('Try again'));
  act(() => button('Elsewhere').focus());
}

/** Draws {@link AskedPage}, presses `Try again`, for which the note goes, and has the dialog open, which takes focus. */
async function noteGoneThenAsked(): Promise<void> {
  draw(<AskedPage />);
  await pressByKey(button('Try again'));
  ask(true);
}

test('shell_102_where_a_press_of_try_again_took_the_note_away_the_try_again_of_the_next_note_takes_focus', async () => {
  draw(<Page />);
  const first = button('Try again');
  await pressByKey(first);
  expect(screen.getByText('Bars')).toBeDefined();
  expect(document.activeElement).toBe(document.body);

  show(REFUSED);

  expect(button('Try again')).not.toBe(first);
  expect(document.activeElement).toBe(button('Try again'));
});

test('shell_102_where_the_next_note_asks_to_wait_its_try_again_takes_focus_while_it_waits_and_keeps_it', () => {
  noteGoneWithFocus();
  personWithClock();

  show({ ...REFUSED, ...TOO_MANY });

  expectWaiting(button('Try again'), true);
  expect(document.activeElement).toBe(button('Try again'));
  moveClock(720_000);
  expectWaiting(button('Try again'), false);
  expect(document.activeElement).toBe(button('Try again'));
  vi.useRealTimers();
});

test('shell_102_where_the_area_has_the_next_try_again_disabled_it_takes_focus_once_the_area_does_no_more', () => {
  noteGoneWithFocus();

  show(REFUSED, true);
  expect(document.activeElement).toBe(document.body);
  show(REFUSED);

  expect(document.activeElement).toBe(button('Try again'));
});

test('shell_102_a_note_that_follows_none_or_one_whose_try_again_held_no_focus_takes_none', () => {
  draw(<Page />);
  expect(document.activeElement).toBe(document.body);

  show(null);
  show(REFUSED);

  expect(document.activeElement).toBe(document.body);
});

test('shell_102_where_a_dialog_held_focus_meanwhile_and_closed_the_next_try_again_takes_it', async () => {
  await noteGoneThenAsked();
  expect(document.activeElement).toBe(button('Continue'));

  ask(false);
  expect(document.activeElement).toBe(document.body);
  show(REFUSED);

  expect(document.activeElement).toBe(button('Try again'));
});

test('shell_102_a_confirmation_that_held_focus_meanwhile_is_a_dialog_and_a_toast_is_another_element', async () => {
  for (const inToasts of [false, true]) {
    noteGoneWithFocus();
    // Both have the role `alertdialog`: a toast stands in the region of the toasts.
    const region = document.body.appendChild(document.createElement('div'));
    region.setAttribute('role', inToasts ? 'region' : 'presentation');
    const over = region.appendChild(dialogOver('alertdialog'));
    act(() => over.focus());
    expect(document.activeElement).toBe(over);

    region.remove();
    await aFrameDrawn();
    show(REFUSED);

    expect(document.activeElement).toBe(inToasts ? document.body : button('Try again'));
  }
});

test('shell_102_where_the_next_note_shows_while_a_dialog_holds_focus_its_try_again_takes_it_once_the_dialog_has_gone', async () => {
  await noteGoneThenAsked();
  show(REFUSED);
  expect(document.activeElement).toBe(button('Continue'));

  ask(false);

  await waitFor(() => expect(document.activeElement).toBe(button('Try again')));
});

test('shell_102_focus_that_a_dialog_gives_to_another_element_as_it_goes_stays_there', async () => {
  await noteGoneThenAsked();
  show(REFUSED);

  // As React Aria does: in the frame after the dialog went, where nothing holds focus then.
  requestAnimationFrame(() => {
    if (document.activeElement === document.body) {
      button('Elsewhere').focus();
    }
  });
  ask(false);

  await waitFor(() => expect(document.activeElement).toBe(button('Elsewhere')));
  await aFrameDrawn();
  expect(document.activeElement).toBe(button('Elsewhere'));
});

test('shell_102_focus_that_another_element_took_meanwhile_stays_there', async () => {
  await noteGoneThenElsewhere();

  show(REFUSED);

  expect(document.activeElement).toBe(button('Elsewhere'));
});

test('shell_102_once_another_element_held_focus_meanwhile_and_gave_it_up_the_next_try_again_takes_none', async () => {
  await noteGoneThenElsewhere();
  act(() => button('Elsewhere').blur());

  show(REFUSED);

  expect(document.activeElement).toBe(document.body);
});

test('shell_102_of_a_note_in_a_dialog_the_next_try_again_takes_focus_where_another_over_it_closed_and_none_once_an_element_in_it_or_outside_every_dialog_held_it', async () => {
  for (const [hasOver, held, taker] of [
    [true, null, () => button('Try again')],
    [true, 'Elsewhere', () => document.body],
    [false, 'Outside', () => document.body],
  ] as const) {
    draw(
      <>
        <div role="dialog" aria-label="The terms">
          <Page />
        </div>
        <button type="button">Outside</button>
      </>,
    );
    await pressByKey(button('Try again'));
    if (hasOver) {
      dialogOver().remove();
      await aFrameDrawn();
    }
    if (held !== null) {
      act(() => button(held).focus());
      act(() => button(held).blur());
    }

    show(REFUSED);

    expect(document.activeElement, `${hasOver} ${held}`).toBe(taker());
    undraw();
  }
});

test('shell_103_where_the_list_shows_its_search_field_while_it_reads_the_field_takes_focus_at_the_press_of_try_again', async () => {
  const shell = await namesFailed({ kind: 'waits' });

  await pressByKey(button('Try again'));

  expect(screen.getByText('Bars')).toBeDefined();
  expect(document.activeElement).toBe(namesField());
  await act(async () => shell.answerWaiting(LIST, INTERNAL_ERROR));
  expect(button('Try again')).toBeDefined();
  expect(document.activeElement).toBe(namesField());
});

test('shell_103_where_the_list_shows_its_search_field_once_it_has_read_the_field_takes_focus_then', async () => {
  const shell = namesWhoseFieldWaits(INTERNAL_ERROR, { kind: 'waits' });

  await pressByKey(await screen.findByRole('button', { name: 'Try again' }));
  expect(screen.getByText('Bars')).toBeDefined();
  expect(document.activeElement).toBe(document.body);
  await act(async () => shell.answerWaiting(LIST, workspacesPage(SECOND, ACME)));

  await namesShown(1);
  expect(document.activeElement).toBe(namesField());
});

test('shell_103_where_the_note_shows_again_with_the_field_its_try_again_takes_focus_also_where_it_waits', async () => {
  for (const failure of [INTERNAL_ERROR, TOO_MANY]) {
    const shell = namesWhoseFieldWaits(INTERNAL_ERROR, { kind: 'waits' });
    await pressByKey(await screen.findByRole('button', { name: 'Try again' }));

    await act(async () => shell.answerWaiting(LIST, failure));

    expect(namesField()).toBeDefined();
    expect(document.activeElement).toBe(button('Try again'));
    undrawAndRemoveStandInShell();
  }
});

test('shell_103_focus_that_another_element_took_meanwhile_stays_there', async () => {
  const shell = namesWhoseFieldWaits(INTERNAL_ERROR, { kind: 'waits' });
  await pressByKey(await screen.findByRole('button', { name: 'Try again' }));
  act(() => button('Filter').focus());

  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME)));

  await namesShown(1);
  expect(document.activeElement).toBe(button('Filter'));
});

test('shell_103_where_the_field_shows_while_a_dialog_holds_focus_that_it_then_gives_to_its_control_the_field_takes_none_later', async () => {
  const shell = namesWhoseFieldWaits(INTERNAL_ERROR, { kind: 'waits' });
  await pressByKey(await screen.findByRole('button', { name: 'Try again' }));
  const over = dialogOver();
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME)));
  await namesShown(1);
  expect(document.activeElement).toBe(over);
  act(() => button('Filter').focus());
  over.remove();
  act(() => button('Filter').blur());

  shell.replies(LIST, workspacesRead(ACME, SIDE_PROJECT));
  await namesFollow(shell);

  await namesShown(2);
  expect(document.activeElement).toBe(document.body);
});

test('shell_103_where_the_note_goes_while_its_try_again_holds_no_focus_the_field_takes_none', async () => {
  const shell = await namesFailed(workspacesRead(ACME));

  await namesFollow(shell);

  await namesShown(1);
  expect(document.activeElement).toBe(document.body);
});

test('shell_103_the_field_takes_focus_once_and_not_again_as_the_list_changes_also_in_a_dialog', async () => {
  for (const drawn of [namesDrawn, namesInDialog]) {
    const shell = drawn(INTERNAL_ERROR, workspacesRead(ACME), workspacesRead(ACME, SIDE_PROJECT));
    await pressByKey(await screen.findByRole('button', { name: 'Try again' }));
    await namesShown(1);
    expect(document.activeElement).toBe(namesField());
    act(() => namesField().blur());

    await namesFollow(shell);

    await namesShown(2);
    expect(document.activeElement).toBe(document.body);
    undrawAndRemoveStandInShell();
  }
});
