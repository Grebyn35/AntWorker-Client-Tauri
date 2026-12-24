import { fireEvent, screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { draw } from '../../tests/window/draw';
import { expectAccessible, moveClock, pointerWithClock, tooltip } from '../../tests/window/page';
import { Tooltip } from './index';

/** A control with no words, which a tooltip names, for each of `names`. */
function controls(...names: readonly string[]) {
  return names.map((name) => (
    <Tooltip key={name}>
      <Tooltip.Trigger aria-label={name}>
        <svg aria-hidden="true" width={16} height={16} />
      </Tooltip.Trigger>
      <Tooltip.Content>{name}</Tooltip.Content>
    </Tooltip>
  ));
}

/** The control that the tooltip `name` names. */
const control = (name: string) => screen.getByRole('button', { name });

test('components_017_a_tooltip_shows_1_5_seconds_after_the_pointer_comes_over_its_control', async () => {
  const { root } = draw(controls('Copy link'));
  const user = await pointerWithClock(root);

  await user.hover(control('Copy link'));
  moveClock(1499);
  expect(tooltip()).toBeNull();

  moveClock(1);
  expect(tooltip()).toBe('Copy link');
});

test('components_017_a_tooltip_shows_at_once_when_its_control_has_keyboard_focus', async () => {
  const { root } = draw(controls('Copy link'));

  await userEvent.tab();

  expect(tooltip()).toBe('Copy link');
  await expectAccessible(root);
});

/** The person whose clock the test moves. */
type Person = Awaited<ReturnType<typeof pointerWithClock>>;

/** Shows the tooltip of `Copy link` by the pointer. */
async function showByPointer(person: Person): Promise<void> {
  await person.hover(control('Copy link'));
  moveClock(1500);
  expect(tooltip()).toBe('Copy link');
}

/** Shows the tooltip of `Copy link` by keyboard focus. */
async function showByFocus(person: Person): Promise<void> {
  await person.tab();
  expect(tooltip()).toBe('Copy link');
}

test('components_017_while_a_tooltip_shows_the_next_shows_at_once_under_the_pointer_and_so_does_the_one_after_it', async () => {
  const { root } = draw(controls('Copy link', 'Download', 'Rename'));
  const person = await pointerWithClock(root);
  await showByPointer(person);

  for (const next of ['Download', 'Rename']) {
    moveClock(10_000);
    await person.hover(control(next));
    expect(tooltip()).toBe(next);
  }
});

test('components_017_the_next_tooltip_shows_at_once_under_the_pointer_until_half_a_second_after_the_last_of_what_ends_one', async () => {
  const { root } = draw(controls('Copy link', 'Download'));
  const person = await pointerWithClock(root);
  for (const [what, show, end] of [
    ['the pointer leaves', showByPointer, () => person.unhover(control('Copy link'))],
    ['focus leaves', showByFocus, () => person.click(root)],
    ['a press', showByPointer, () => person.click(control('Copy link'))],
    ['a key', showByFocus, () => person.keyboard('a')],
    [
      'a second key',
      showByFocus,
      async () => {
        await person.keyboard('a');
        moveClock(400);
        await person.keyboard('a');
      },
    ],
    ['Esc', showByFocus, () => person.keyboard('{Escape}')],
    ['a scroll', showByFocus, () => fireEvent.scroll(document)],
  ] as const) {
    for (const [wait, atOnce] of [
      [499, true],
      [500, false],
    ] as const) {
      await show(person);

      await end();
      moveClock(wait);
      // After a key, React Aria takes a pointer over a control for one once it has moved elsewhere.
      await person.pointer({ target: document.body });
      await person.hover(control('Download'));

      expect(tooltip(), `${what}, ${wait}`).toBe(atOnce ? 'Download' : null);
      moveClock(1499);
      expect(tooltip(), `${what}, ${wait}`).toBe(atOnce ? 'Download' : null);
      moveClock(1);
      expect(tooltip(), `${what}, ${wait}`).toBe('Download');
      await person.click(root);
      moveClock(500);
      expect(tooltip()).toBeNull();
    }
  }
});
