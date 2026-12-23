import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { draw } from '../../tests/window/draw';
import { expectAccessible, expectWaiting } from '../../tests/window/page';
import { Button, Link } from './index';

/** The link of the page. */
const link = () => screen.getByRole('link', { name: 'Sign out' });

test('components_043_a_link_that_waits_takes_no_click_and_no_enter_and_tab_gives_it_focus', async () => {
  const pressed = vi.fn();
  const { root } = draw(
    <Link onPress={pressed} isWaiting>
      Sign out
    </Link>,
  );

  await userEvent.tab();
  expect(document.activeElement).toBe(link());
  await userEvent.keyboard('{Enter}');
  await userEvent.click(link());

  expectWaiting(link(), true);
  expect(pressed).not.toHaveBeenCalled();
  await expectAccessible(root);
});

test('components_043_a_click_on_a_link_that_waits_moves_no_focus', async () => {
  draw(
    <>
      <Button>Verify</Button>
      <Link isWaiting>Sign out</Link>
    </>,
  );
  await userEvent.tab();

  await userEvent.click(link());

  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Verify' }));
});

test('components_043_a_link_keeps_its_focus_as_its_wait_begins_and_takes_a_press_again_once_it_ends', async () => {
  const pressed = vi.fn();
  const { redraw } = draw(<Link onPress={pressed}>Sign out</Link>);
  await userEvent.tab();
  const element = link();

  redraw(
    <Link onPress={pressed} isWaiting>
      Sign out
    </Link>,
  );
  expectWaiting(element, true);
  expect(document.activeElement).toBe(element);

  redraw(<Link onPress={pressed}>Sign out</Link>);
  expectWaiting(element, false);
  expect(document.activeElement).toBe(element);
  await userEvent.keyboard('{Enter}');
  await userEvent.click(element);
  expect(pressed).toHaveBeenCalledTimes(2);
});
