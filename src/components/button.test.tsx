import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { draw } from '../../tests/window/draw';
import { expectAccessible, expectWaiting, expectWorking } from '../../tests/window/page';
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

/**
 * Fails unless the page holds the button `name`, named by its words alone, which shows the spinner
 * and takes no press, as `expectWorking` reads it: gives the button.
 */
function expectWorkingNamed(name: string): HTMLElement {
  const button = screen.getByRole('button', { name });
  expectWorking(button, true);
  return button;
}

test('components_032_a_working_button_shows_the_spinner_is_named_by_its_words_and_takes_no_click', async () => {
  const pressed = vi.fn();
  const { root } = draw(
    <Button onPress={pressed} isPending>
      Signing in
    </Button>,
  );

  await userEvent.click(expectWorkingNamed('Signing in'));

  expect(pressed).not.toHaveBeenCalled();
  await expectAccessible(root);
});

test('components_032_a_button_that_starts_working_while_it_has_focus_keeps_it_and_takes_no_enter_and_no_space', async () => {
  const pressed = vi.fn();
  const { redraw } = draw(<Button onPress={pressed}>Sign in</Button>);
  await userEvent.tab();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Sign in' }));

  redraw(
    <Button onPress={pressed} isPending>
      Signing in
    </Button>,
  );
  await userEvent.keyboard('{Enter}');
  await userEvent.keyboard(' ');

  expect(document.activeElement).toBe(expectWorkingNamed('Signing in'));
  expect(pressed).not.toHaveBeenCalled();
});

test('components_032_a_click_on_a_button_that_works_moves_no_focus', async () => {
  draw(
    <>
      <Button>Cancel</Button>
      <Button isPending>Signing in</Button>
    </>,
  );
  await userEvent.tab();

  await userEvent.click(expectWorkingNamed('Signing in'));

  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
});

test('components_032_a_working_button_that_tab_gives_focus_to_takes_no_enter_and_no_space', async () => {
  const pressed = vi.fn();
  draw(
    <Button onPress={pressed} isPending>
      Signing in
    </Button>,
  );
  await userEvent.tab();
  expect(document.activeElement).toBe(expectWorkingNamed('Signing in'));

  await userEvent.keyboard('{Enter}');
  await userEvent.keyboard(' ');

  expect(document.activeElement).toBe(expectWorkingNamed('Signing in'));
  expect(pressed).not.toHaveBeenCalled();
});

test('components_032_a_button_whose_work_ended_shows_no_spinner_and_takes_a_press_again', async () => {
  const pressed = vi.fn();
  const { redraw } = draw(
    <Button onPress={pressed} isPending>
      Signing in
    </Button>,
  );
  expectWorkingNamed('Signing in');

  redraw(<Button onPress={pressed}>Sign in</Button>);
  const button = screen.getByRole('button', { name: 'Sign in' });
  await userEvent.click(button);

  expectWorking(button, false);
  expect(pressed).toHaveBeenCalledTimes(1);
});

test('components_040_a_button_that_waits_shows_no_spinner_and_takes_no_click', async () => {
  const pressed = vi.fn();
  const { root } = draw(
    <Button onPress={pressed} isWaiting>
      Sign in
    </Button>,
  );
  const button = screen.getByRole('button', { name: 'Sign in' });

  await userEvent.click(button);

  expectWaiting(button, true);
  expect(pressed).not.toHaveBeenCalled();
  await expectAccessible(root);
});

test('components_040_a_button_that_waits_takes_focus_by_tab_and_no_enter_and_no_space', async () => {
  const pressed = vi.fn();
  draw(
    <Button onPress={pressed} isWaiting>
      Sign in
    </Button>,
  );
  const button = screen.getByRole('button', { name: 'Sign in' });

  await userEvent.tab();
  await userEvent.keyboard('{Enter}');
  await userEvent.keyboard(' ');

  expect(document.activeElement).toBe(button);
  expect(pressed).not.toHaveBeenCalled();
});

test('components_040_a_button_that_starts_to_wait_while_it_has_focus_keeps_it_and_takes_no_enter_and_no_space', async () => {
  const pressed = vi.fn();
  const { redraw } = draw(<Button onPress={pressed}>Sign in</Button>);
  await userEvent.tab();
  const button = screen.getByRole('button', { name: 'Sign in' });
  expect(document.activeElement).toBe(button);

  redraw(
    <Button onPress={pressed} isWaiting>
      Sign in
    </Button>,
  );
  expectWaiting(button, true);
  await userEvent.keyboard('{Enter}');
  await userEvent.keyboard(' ');

  expect(document.activeElement).toBe(button);
  expect(pressed).not.toHaveBeenCalled();
});

test('components_040_a_click_on_a_button_that_waits_moves_no_focus', async () => {
  draw(
    <>
      <Button>Cancel</Button>
      <Button isWaiting>Sign in</Button>
    </>,
  );
  await userEvent.tab();

  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
});

test('components_040_a_button_whose_wait_ended_takes_each_press_again_also_by_the_pointer_that_pressed_it_meanwhile', async () => {
  const pressed = vi.fn();
  const { redraw } = draw(
    <Button onPress={pressed} isWaiting>
      Sign in
    </Button>,
  );
  const button = screen.getByRole('button', { name: 'Sign in' });
  const person = userEvent.setup();
  await person.click(button);

  redraw(<Button onPress={pressed}>Sign in</Button>);
  await person.click(button);
  await person.keyboard('{Enter}');

  expectWaiting(button, false);
  expect(pressed).toHaveBeenCalledTimes(2);
});
