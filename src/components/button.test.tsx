import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { draw } from '../../tests/window/draw';
import { expectAccessible } from '../../tests/window/page';
import { Button } from './index';

test('components_001_a_click_presses_a_button_once', async () => {
  const pressed = vi.fn();
  const { root } = draw(<Button onPress={pressed}>Save changes</Button>);

  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

  expect(pressed).toHaveBeenCalledTimes(1);
  await expectAccessible(root);
});

test('components_001_enter_and_space_each_press_a_button_that_has_focus_once', async () => {
  const pressed = vi.fn();
  draw(<Button onPress={pressed}>Save changes</Button>);
  await userEvent.tab();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Save changes' }));

  await userEvent.keyboard('{Enter}');
  expect(pressed).toHaveBeenCalledTimes(1);

  await userEvent.keyboard(' ');
  expect(pressed).toHaveBeenCalledTimes(2);
});

test('components_002_a_disabled_button_takes_no_click', async () => {
  const pressed = vi.fn();
  const { root } = draw(
    <Button onPress={pressed} isDisabled>
      Save changes
    </Button>,
  );

  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

  expect(pressed).not.toHaveBeenCalled();
  await expectAccessible(root);
});

test('components_002_a_button_disabled_while_it_has_focus_takes_no_enter_and_no_space', async () => {
  const pressed = vi.fn();
  const { redraw } = draw(<Button onPress={pressed}>Save changes</Button>);
  await userEvent.tab();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Save changes' }));

  redraw(
    <Button onPress={pressed} isDisabled>
      Save changes
    </Button>,
  );
  await userEvent.keyboard('{Enter}');
  await userEvent.keyboard(' ');

  expect(pressed).not.toHaveBeenCalled();
});
