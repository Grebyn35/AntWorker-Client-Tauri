import { afterEach, expect, test } from 'vitest';
import { testPage } from '../../tests/window/page';
import { removeStandInShell, StandInShell } from '../../tests/window/shell';
import { start } from './index';

afterEach(removeStandInShell);

/**
 * Starts the window's code in a page of the test's own, on a stand-in for the shell. The first
 * line that the window then gives the log is that of its start (SHELL-018).
 */
function started(): { shell: StandInShell; page: Window } {
  const shell = new StandInShell();
  shell.answer('update_status', () => null);
  shell.answer('log', () => null);
  const { page, root } = testPage();
  start(page, root);
  return { shell, page };
}

test('shell_010_an_error_that_nothing_caught_is_a_line_with_its_kind_and_its_place', async () => {
  const { shell, page } = started();

  page.dispatchEvent(
    new ErrorEvent('error', {
      error: new TypeError('no profile for Olivia Owner'),
      message: 'Uncaught TypeError: no profile for Olivia Owner',
      filename: 'tauri://localhost/assets/index-C7f.js',
      lineno: 12,
      colno: 345,
    }),
  );

  await shell.sentTimes('log', 2);
  expect(shell.inputsOf('log').slice(1)).toEqual([
    {
      line: {
        level: 'error',
        event: 'window.error',
        values: { name: 'TypeError', at: 'index-C7f.js:12:345' },
      },
    },
  ]);
});

test('shell_010_a_rejection_that_nothing_handled_is_a_line_with_its_kind', async () => {
  const { shell, page } = started();
  const rejection = new Event('unhandledrejection');
  Object.defineProperty(rejection, 'reason', { value: new RangeError('no profile for Olivia Owner') });

  page.dispatchEvent(rejection);

  await shell.sentTimes('log', 2);
  expect(shell.inputsOf('log').slice(1)).toEqual([
    { line: { level: 'error', event: 'window.rejection', values: { name: 'RangeError' } } },
  ]);
});

test('shell_010_what_was_thrown_and_is_no_error_is_a_line_with_its_type', async () => {
  const { shell, page } = started();

  page.dispatchEvent(new ErrorEvent('error', { error: 'Olivia Owner', filename: '', lineno: 0, colno: 0 }));

  await shell.sentTimes('log', 2);
  expect(shell.inputsOf('log').slice(1)).toEqual([
    { line: { level: 'error', event: 'window.error', values: { name: 'string', at: ':0:0' } } },
  ]);
});
