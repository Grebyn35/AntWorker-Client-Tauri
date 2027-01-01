import { screen } from '@testing-library/dom';
import { act, useState } from 'react';
import { expect, test } from 'vitest';
import { pressByKey } from '../../tests/window/controls';
import { draw, undraw } from '../../tests/window/draw';
import { button } from '../../tests/window/list';
import { REFUSED } from '../../tests/window/shell';
import { FailureNote, useLostFocus } from './index';

/** Has the note of {@link Terms} show again. */
let fail: () => void;

/** Has {@link Terms} draw itself anew, with nothing else shown. */
let redraw: () => void;

/** What a dialog holds: the note of a failure, whose `Try again` takes it away, over a button, where the focus that it takes with it stays where it is then, where `ends`. */
function Terms({ ends }: { readonly ends: boolean }) {
  const [hasFailed, setHasFailed] = useState(true);
  const [, setDrawn] = useState(0);
  const focus = useLostFocus(undefined, ends);
  fail = () => act(() => setHasFailed(true));
  redraw = () => act(() => setDrawn((drawn) => drawn + 1));
  return (
    <>
      {hasFailed ? (
        <FailureNote
          title="Couldn't read the terms"
          failure={REFUSED}
          onTryAgain={() => setHasFailed(false)}
          focus={focus}
        />
      ) : null}
      <button type="button">Cancel</button>
    </>
  );
}

test('shell_160_the_dialog_holds_the_focus_of_a_try_again_that_went_until_the_next_one_shows_or_keeps_it', async () => {
  for (const [role, ends] of [
    ['dialog', false],
    ['dialog', true],
    ['alertdialog', false],
  ] as const) {
    draw(
      role === 'dialog' ? (
        <div role="dialog" aria-label="The terms" tabIndex={-1}>
          <Terms ends={ends} />
        </div>
      ) : (
        <div role="alertdialog" aria-label="The terms" tabIndex={-1}>
          <Terms ends={ends} />
        </div>
      ),
    );
    const dialog = screen.getByRole(role);

    await pressByKey(button('Try again'));
    expect(document.activeElement).toBe(dialog);
    redraw();
    expect(document.activeElement).toBe(dialog);
    fail();

    expect(document.activeElement, String(ends)).toBe(ends ? dialog : button('Try again'));
    undraw();
  }
});
