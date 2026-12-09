import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, test } from 'vitest';
import { draw } from '../../tests/window/draw';
import { expectAccessible } from '../../tests/window/page';
import { Switch } from './index';

/** The switch of a setting, off at first, which holds the state that it flips to, as a screen does. */
function Diagnostics() {
  const [checked, setChecked] = useState(false);
  return <Switch checked={checked} onChange={setChecked} label="Send diagnostics" />;
}

/** Whether the switch is on, as a screen reader reads it. */
function on(): boolean {
  return screen.getByRole('switch', { name: 'Send diagnostics' }).getAttribute('aria-checked') === 'true';
}

test('components_020_each_click_flips_a_switch', async () => {
  const { root } = draw(<Diagnostics />);

  await userEvent.click(screen.getByRole('switch', { name: 'Send diagnostics' }));
  expect(on()).toBe(true);
  await expectAccessible(root);

  await userEvent.click(screen.getByRole('switch', { name: 'Send diagnostics' }));
  expect(on()).toBe(false);
  await expectAccessible(root);
});

test('components_020_each_space_flips_a_switch_that_has_focus', async () => {
  draw(<Diagnostics />);
  await userEvent.tab();
  expect(document.activeElement).toBe(screen.getByRole('switch', { name: 'Send diagnostics' }));

  await userEvent.keyboard(' ');
  expect(on()).toBe(true);

  await userEvent.keyboard(' ');
  expect(on()).toBe(false);
});
