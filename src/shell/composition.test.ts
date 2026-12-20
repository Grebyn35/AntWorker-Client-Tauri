import { afterEach, expect, test } from 'vitest';
import { removeStandInShell, shellTakingLines } from '../../tests/window/shell';
import { IMPORT_BOUND } from '../../tests/window/composition';

afterEach(removeStandInShell);

// The window's composition file starts the area in the page that a file's tests share, and the
// area's handlers of errors stay on that page, so this file holds this one test.
test('shell_010_an_error_that_the_window_throws_once_the_area_started_is_a_line', IMPORT_BOUND, async () => {
  const shell = shellTakingLines();
  // The page holds no element for the app, so the window's composition file throws.
  document.body.replaceChildren();

  const thrown = await import('../main').then(
    () => null,
    (error: unknown) => error,
  );

  expect(thrown).toEqual(new Error('the page has no element for the app'));
  await shell.sentTimes('log', 1);
  window.dispatchEvent(
    new ErrorEvent('error', {
      error: thrown,
      filename: 'tauri://localhost/assets/index-C7f.js',
      lineno: 1,
      colno: 2,
    }),
  );
  await shell.sentTimes('log', 2);
  expect(shell.inputsOf('log')).toEqual([
    { line: { level: 'info', event: 'window.started', values: {} } },
    { line: { level: 'error', event: 'window.error', values: { name: 'Error', at: 'index-C7f.js:1:2' } } },
  ]);
});
