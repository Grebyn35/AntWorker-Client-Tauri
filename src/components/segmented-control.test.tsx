import { fireEvent, screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, test } from 'vitest';
import { draw } from '../../tests/window/draw';
import { expectAccessible } from '../../tests/window/page';
import { SegmentedControl } from './index';

/** The control of a time range, which holds the option chosen, `Week` at first, as a screen does. */
function Range() {
  const [range, setRange] = useState('Week');
  return <SegmentedControl options={['Day', 'Week', 'Month']} value={range} onChange={setRange} />;
}

/** Fails unless the option named `name` has focus and is the one chosen. */
function expectOnAndChosen(name: string): void {
  expect(document.activeElement).toBe(screen.getByRole('tab', { name }));
  expect(
    screen.getAllByRole('tab').filter((option) => option.getAttribute('aria-selected') === 'true'),
  ).toEqual([screen.getByRole('tab', { name })]);
}

test('components_021_right_and_left_move_to_the_next_option_and_the_one_before_and_choose_it', async () => {
  const { root } = draw(<Range />);
  await userEvent.tab();
  expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Day' }));

  await userEvent.keyboard('{ArrowRight}');
  expectOnAndChosen('Week');

  await userEvent.keyboard('{ArrowRight}');
  expectOnAndChosen('Month');
  await expectAccessible(root);

  await userEvent.keyboard('{ArrowLeft}');
  expectOnAndChosen('Week');
});

test('components_021_left_on_the_first_option_moves_to_the_last_and_right_on_the_last_to_the_first', async () => {
  draw(<Range />);
  await userEvent.tab();
  expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Day' }));

  await userEvent.keyboard('{ArrowLeft}');
  expectOnAndChosen('Month');

  await userEvent.keyboard('{ArrowRight}');
  expectOnAndChosen('Day');
});

test('components_021_at_right_and_left_the_webview_does_nothing_by_itself', () => {
  draw(<Range />);
  const option = screen.getByRole('tab', { name: 'Week' });

  // Each gives whether the control let the webview do what it does by itself at the key.
  expect(fireEvent.keyDown(option, { key: 'ArrowRight' })).toBe(false);
  expect(fireEvent.keyDown(option, { key: 'ArrowLeft' })).toBe(false);
});

test('components_021_tab_moves_focus_on_from_an_option_and_chooses_none', async () => {
  draw(<Range />);
  await userEvent.tab();
  expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Day' }));

  await userEvent.tab();

  expectOnAndChosen('Week');
  await userEvent.tab();
  expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Month' }));
  expect(screen.getByRole('tab', { name: 'Week' }).getAttribute('aria-selected')).toBe('true');
});
