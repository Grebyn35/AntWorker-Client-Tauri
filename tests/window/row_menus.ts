// How a test uses the menus of a row of a list (TEST-07): it chooses a row of one, and reads what one offers.

import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';

/** Presses the row `words` of the menu that `button` opens, where a role is one of several, of which one is ticked. */
export async function choosesIn(button: HTMLElement | null, words: string): Promise<void> {
  await userEvent.click(button as HTMLElement);
  const menu = await screen.findByRole('menu');
  await userEvent.click(
    within(menu).getByRole(/^(Admin|Member)$/.test(words) ? 'menuitemradio' : 'menuitem', { name: words }),
  );
}

/** The rows of the menu that `button` opens, closed again, with `—` for a line between two. */
export async function menuOf(button: HTMLElement | null): Promise<(string | null)[]> {
  await userEvent.click(button as HTMLElement);
  const menu = await screen.findByRole('menu');
  const rows = [...menu.querySelectorAll('[role^="menuitem"], [role="separator"]')].map((row) =>
    row.role === 'separator' ? '—' : row.textContent,
  );
  await userEvent.keyboard('{Escape}');
  return rows;
}
