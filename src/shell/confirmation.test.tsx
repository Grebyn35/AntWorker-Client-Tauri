import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, useState } from 'react';
import { expect, test } from 'vitest';
import {
  closedFading,
  expectDisabled,
  expectNoPressTaken,
  expectWaiting,
  expectWorking,
  focusComesBackTo,
} from '../../tests/window/controls';
import { draw, settled } from '../../tests/window/draw';
import { deferred, expectInOrder, toastOf } from '../../tests/window/page';
import { REFUSED } from '../../tests/window/shell';
import { giveSystemTheme } from '../../tests/window/system';
import { Confirmation, type SendFailure, Toasts } from './index';

/** How what the person confirms ends: with what follows, or with a failure. */
type Ends = ReturnType<typeof deferred<() => void>>;

/** A page with a button that asks for a confirmation, and one that has the confirmation go with nothing decided. */
function Page({ act, closed }: { readonly act: () => Promise<() => void>; readonly closed: boolean[] }) {
  const [isOpen, setOpen] = useState(false);
  const [isDrawn, setDrawn] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Remove
      </button>
      <button type="button" onClick={() => setDrawn(false)}>
        Go
      </button>
      {isDrawn ? (
        <Confirmation
          isOpen={isOpen}
          onClose={(done) => {
            closed.push(done);
            setOpen(false);
          }}
          icon="WarningTriangle"
          losesForGood
          title="Remove Mia Member from Acme?"
          line="Mia loses access at once."
          confirm="Remove member"
          act={act}
          failedTitle="Couldn't remove Mia Member"
          goneTitle="Couldn't remove the member"
        />
      ) : null}
      <Toasts />
    </>
  );
}

/** Draws the page and has it ask. Gives how each thing that the person confirms ends, and with what each confirmation closed. */
async function asked() {
  giveSystemTheme(window, false);
  const acts: Ends[] = [];
  const closed: boolean[] = [];
  const begins = (): Promise<() => void> => {
    const ends: Ends = deferred();
    acts.push(ends);
    return ends.promise;
  };
  draw(<Page act={begins} closed={closed} />);
  await userEvent.click(opener());
  const fails = (failure: SendFailure) => act(async () => acts.at(-1)?.reject(failure));
  return { acts, closed, fails };
}

const opener = () => screen.getByRole('button', { name: 'Remove' });
const confirmation = () => screen.getByRole('alertdialog', { name: 'Remove Mia Member from Acme?' });
const cancel = () => within(confirmation()).getByRole('button', { name: 'Cancel' });
const remove = () => within(confirmation()).getByRole('button', { name: 'Remove member' });
const isGone = () => waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());

test('shell_150_a_confirmation_shows_what_is_asked_and_what_is_lost_over_its_two_buttons_with_focus_on_cancel', async () => {
  await asked();

  await waitFor(() => expect(document.activeElement).toBe(cancel()));
  expectInOrder(
    within(confirmation()).getByRole('heading', { name: 'Remove Mia Member from Acme?' }),
    within(confirmation()).getByText('Mia loses access at once.'),
    cancel(),
    remove(),
  );
});

test('shell_150_the_button_that_backs_out_says_what_is_kept_where_the_area_gives_it_the_words', async () => {
  giveSystemTheme(window, false);
  draw(
    <Confirmation
      isOpen
      onClose={() => undefined}
      icon="WarningTriangle"
      losesForGood
      title="Cancel the order?"
      line="It stops at once."
      confirm="Cancel order"
      keep="Keep order"
      act={() => Promise.resolve(() => undefined)}
      failedTitle="Couldn't cancel the order"
    />,
  );

  expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
    'Keep order',
    'Cancel order',
  ]);
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Keep order' })),
  );
});

test('shell_150_cancel_and_esc_close_it_with_nothing_done_and_focus_back_and_a_press_outside_it_closes_nothing', async () => {
  const { acts, closed } = await asked();
  await userEvent.click(document.querySelector('.alert-dialog__backdrop') as Element);
  await settled();
  expect(closed).toEqual([]);

  await userEvent.click(cancel());

  await isGone();
  await focusComesBackTo(opener);
  await userEvent.click(opener());
  await userEvent.keyboard('{Escape}');
  await isGone();
  await focusComesBackTo(opener);
  expect(closed).toEqual([false, false]);
  expect(acts).toEqual([]);
});

test('shell_151_while_what_the_person_confirmed_is_under_way_the_button_works_and_nothing_closes_the_confirmation', async () => {
  const { acts, closed } = await asked();

  await userEvent.click(remove());

  expectWorking(remove(), true);
  expectDisabled(cancel(), true);
  await expectNoPressTaken(userEvent.setup(), remove(), () => acts.length, 1);
  await userEvent.keyboard('{Escape}');
  await settled();
  expect(closed).toEqual([]);
  expect(confirmation()).toBeDefined();
});

test('shell_151_once_it_is_done_the_confirmation_closes_and_then_what_the_area_gave_follows_and_no_press_acts_again', async () => {
  const { acts, closed } = await asked();
  const followed: boolean[][] = [];
  await userEvent.click(remove());

  const faded = await closedFading(async () => {
    await act(async () => acts[0]?.resolve(() => followed.push([...closed])));
  });

  expect(followed).toEqual([[true]]);
  expectWorking(remove(), true);
  await act(async () => remove().click());
  expect(acts).toHaveLength(1);
  await faded();
  // The next opening starts anew.
  await userEvent.click(opener());
  expectWorking(remove(), false);
  expectDisabled(cancel(), false);
});

test('shell_152_a_failure_is_said_above_the_buttons_until_the_next_press_and_the_confirmation_stays', async () => {
  const { acts, fails } = await asked();
  for (const [failure, line] of [
    [REFUSED, "Couldn't remove Mia Member. Try again, or quote reference 4bf92f."],
    [{ kind: 'undocumented' }, "Couldn't remove Mia Member. Try again."],
  ] as const) {
    await userEvent.click(remove());
    expect(within(confirmation()).queryByRole('alert')).toBeNull();

    await fails(failure);

    const said = within(confirmation()).getByRole('alert');
    expect(said.textContent).toBe(line);
    expectInOrder(said, cancel(), remove());
    expectWorking(remove(), false);
    expectDisabled(cancel(), false);
  }
  expect(acts).toHaveLength(2);
});

test('shell_152_after_too_many_tries_the_button_waits_with_a_line_that_says_when', async () => {
  const { fails } = await asked();
  await userEvent.click(remove());

  await fails({ ...REFUSED, status: 429, code: 'request.rate_limited', retry_after: 720 });

  expectWaiting(remove(), true);
  const line = within(confirmation()).getByText('Too many tries. You can try again in 12 minutes.');
  expect(line.getAttribute('role')).toBe('status');
  expectInOrder(line, cancel(), remove());
  expect(within(confirmation()).queryByRole('alert')).toBeNull();
});

test('shell_152_with_no_answer_the_toast_of_no_connection_shows_and_after_an_answered_one_nothing_is_said', async () => {
  const { acts, fails } = await asked();
  await userEvent.click(remove());

  await fails({ kind: 'answered', code: 'request.unauthenticated' });

  expect(within(confirmation()).queryByRole('alert')).toBeNull();
  expectWorking(remove(), false);
  await userEvent.click(remove());
  expect(acts).toHaveLength(2);
  await fails({ kind: 'no_answer' });
  await waitFor(() => expect(toastOf('No connection')).toBeDefined());
  expect(confirmation()).toBeDefined();
});

test('shell_152_an_answered_failure_of_a_feature_that_is_off_is_said_above_the_buttons', async () => {
  const { fails } = await asked();
  await userEvent.click(remove());

  await fails({ kind: 'answered', code: 'request.feature_disabled' });

  const line = within(confirmation()).getByRole('alert');
  expect(line.textContent).toBe("Couldn't remove Mia Member. This is no longer available.");
  expectInOrder(line, cancel(), remove());
});

test('shell_152_a_failure_that_comes_once_the_confirmation_has_gone_is_said_by_a_toast_with_the_title_for_it', async () => {
  const { fails } = await asked();
  await userEvent.click(remove());
  await act(async () => screen.getByText('Go').click());

  await fails(REFUSED);

  await waitFor(() => expect(toastOf("Couldn't remove the member")).toBeDefined());
});
