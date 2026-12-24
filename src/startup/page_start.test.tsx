import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { screen, waitFor } from '@testing-library/dom';
import { afterEach, expect, test } from 'vitest';
import { draw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectAccessible } from '../../tests/window/page';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { Starting } from './start_screen';

afterEach(undrawAndRemoveStandInShell);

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

/** The text of the stylesheet at `path`, with that of each file of the repository that it imports in the import's place. */
function stylesheet(path: string): string {
  return readFileSync(path, 'utf8').replace(/^@import "(\.[^"]+)";$/gm, (_all, file: string) =>
    stylesheet(join(dirname(path), file)),
  );
}

/**
 * What stands before each `{` in `css`, a stylesheet's text, once its comments are left out, split
 * at its commas: the selectors of a rule, each by itself, and what an at-rule says there, such as
 * `@keyframes <name>`.
 */
function selectorsOf(css: string): string[] {
  const preludes = css.replace(/\/\*.*?\*\//gs, '').matchAll(/([^{};]+)\{/g);
  return [...preludes].flatMap(([, prelude = '']) => prelude.split(',').map((each) => each.trim()));
}

/** The first word of each `animation` of `css`, a stylesheet's text, which names the animation there, but `none`. */
function animationsOf(css: string): string[] {
  const named = css.matchAll(/\banimation:\s*([\w-]+)/g);
  return [...named].map(([, name = '']) => name).filter((name) => name !== 'none');
}

test('startup_034_the_stylesheet_that_the_page_links_draws_its_spinner_with_no_other', () => {
  const page = thePage();
  const linked = page.querySelector('link')?.getAttribute('href') ?? '';
  const start = startOf(page);

  const rules = stylesheet(`.${linked}`);
  const selectors = selectorsOf(rules);

  const classes = [start, ...start.children].flatMap((each) => [...each.classList]);
  expect(classes).toHaveLength(4);
  for (const each of classes) {
    expect(selectors).toContain(`.${each}`);
  }
  const animations = animationsOf(rules);
  expect(animations).not.toEqual([]);
  for (const each of animations) {
    expect(selectors).toContain(`@keyframes ${each}`);
  }
  expect(rules).toMatch(/--canvas:/);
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
