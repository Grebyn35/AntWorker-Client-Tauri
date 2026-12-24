import { readFileSync } from 'node:fs';
import { screen, waitFor } from '@testing-library/dom';
import { afterEach, expect, test } from 'vitest';
import { draw, undraw } from '../../tests/window/draw';
import { expectAccessible } from '../../tests/window/page';
import { removeStandInShell } from '../../tests/window/shell';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { Starting } from './start_screen';

afterEach(() => {
  undraw();
  removeStandInShell();
});

/** The page that the window loads, as the repository holds it, with none of its scripts run. */
function thePage(): Document {
  return new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html');
}

/** What `page` shows in the window's element before the window's code has drawn anything. */
function startOf(page: Document): Element {
  const app = page.getElementById('app');
  expect(app?.children).toHaveLength(1);
  return app?.firstElementChild as Element;
}

test('startup_034_the_page_holds_the_start_up_screens_spinner_which_no_screen_reader_hears', async () => {
  const start = startOf(thePage());

  draw(<Starting />);

  const spinner = screen.getByRole('status', { name: 'Starting' });
  expect(start.children).toHaveLength(1);
  expect([...(start.firstElementChild?.classList ?? [])].sort()).toEqual([...spinner.classList].sort());
  expect(start.textContent?.trim()).toBe('');
  expect(start.getAttribute('aria-hidden')).toBe('true');
});

test('startup_034_the_page_gets_its_theme_and_its_stylesheet_before_the_window_s_code', () => {
  const page = thePage();

  const loaded = [...page.querySelectorAll('script, link')].map(
    (each) => each.getAttribute('src') ?? each.getAttribute('href'),
  );

  expect(loaded).toEqual(['/theme.js', '/src/components/start.css', '/src/main.ts']);
  const theme = page.querySelector('script');
  expect(theme?.closest('head')).not.toBeNull();
  // With one of these, the page could draw before the script has run.
  for (const later of ['defer', 'async', 'type']) {
    expect(theme?.hasAttribute(later)).toBe(false);
  }
});

test(
  'startup_034_the_window_s_first_drawing_takes_the_place_of_the_page_s_own_spinner',
  IMPORT_BOUND,
  async () => {
    const start = document.importNode(startOf(thePage()), true);
    shellOfTheWindow({ kind: 'waits' });

    await startTheWindow({ shows: start });

    await waitFor(() => expect(start.isConnected).toBe(false));
    expect(screen.getAllByRole('status', { name: 'Starting' })).toHaveLength(1);
    await expectAccessible(document.getElementById('app') as HTMLElement);
  },
);
