import { afterEach, expect, test } from 'vitest';
import { removeStandInShell, startOnStandIn } from '../../tests/window/shell';
import { start } from './index';
import { write } from './logger';

afterEach(removeStandInShell);

// The first line that the window gives the log is that of its start (SHELL-018), so each test
// reads the lines after it.

test('shell_010_an_error_that_nothing_caught_is_a_line_with_its_kind_and_its_place', async () => {
  const { shell, page } = startOnStandIn(start);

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
  const { shell, page } = startOnStandIn(start);
  const rejection = new Event('unhandledrejection');
  Object.defineProperty(rejection, 'reason', { value: new RangeError('no profile for Olivia Owner') });

  page.dispatchEvent(rejection);

  await shell.sentTimes('log', 2);
  expect(shell.inputsOf('log').slice(1)).toEqual([
    { line: { level: 'error', event: 'window.rejection', values: { name: 'RangeError' } } },
  ]);
});

test('shell_010_what_was_thrown_and_is_no_error_is_a_line_with_its_type', async () => {
  const { shell, page } = startOnStandIn(start);

  page.dispatchEvent(new ErrorEvent('error', { error: 'Olivia Owner', filename: '', lineno: 0, colno: 0 }));

  await shell.sentTimes('log', 2);
  expect(shell.inputsOf('log').slice(1)).toEqual([
    { line: { level: 'error', event: 'window.error', values: { name: 'string', at: ':0:0' } } },
  ]);
});

test('shell_010_a_rejection_with_what_is_no_error_is_a_line_with_its_type', async () => {
  const { shell, page } = startOnStandIn(start);
  const rejection = new Event('unhandledrejection');
  Object.defineProperty(rejection, 'reason', { value: { name: 'Olivia Owner' } });

  page.dispatchEvent(rejection);

  await shell.sentTimes('log', 2);
  expect(shell.inputsOf('log').slice(1)).toEqual([
    { line: { level: 'error', event: 'window.rejection', values: { name: 'object' } } },
  ]);
});

test('shell_009_the_windows_logger_cuts_a_value_to_what_the_shell_takes', async () => {
  const { shell } = startOnStandIn(start);
  await shell.sentTimes('log', 1);

  write('info', 'window.long', { text: 'x'.repeat(300) });

  await shell.sentTimes('log', 2);
  expect(shell.inputsOf('log')[1]).toEqual({
    line: { level: 'info', event: 'window.long', values: { text: 'x'.repeat(256) } },
  });
});
