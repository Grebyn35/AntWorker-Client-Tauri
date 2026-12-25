import { expect, test, vi } from 'vitest';
import { giveSystemTheme } from '../../tests/window/system';

test('shell_107_the_script_that_the_page_runs_first_gives_it_the_theme_of_the_media_query', async () => {
  const page = document.documentElement;
  for (const dark of [true, false]) {
    delete page.dataset.theme;
    giveSystemTheme(window, dark);
    vi.resetModules();

    await vi.importActual('../../public/theme.js');

    expect(page.dataset.theme).toBe(dark ? 'dark' : 'light');
  }
});
