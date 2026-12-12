import { afterEach, expect, test } from 'vitest';
import { removeStandInShell, StandInShell, startOnStandIn } from '../../tests/window/shell';
import { start } from './index';
import { write } from './logger';

afterEach(removeStandInShell);

// The first line that the window gives the log is that of its start (SHELL-018), so each test
// but the last reads the lines after it.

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

test('shell_009_the_windows_logger_cuts_each_value_of_257_characters_or_more_to_256', async () => {
  const { shell } = startOnStandIn(start);
  await shell.sentTimes('log', 1);

  write('info', 'window.long', { first: 'a'.repeat(257), second: 'b'.repeat(300) });

  await shell.sentTimes('log', 2);
  expect(shell.inputsOf('log')[1]).toEqual({
    line: {
      level: 'info',
      event: 'window.long',
      values: { first: 'a'.repeat(256), second: 'b'.repeat(256) },
    },
  });
});

test('shell_009_the_windows_logger_keeps_a_value_of_256_characters_whole', async () => {
  const { shell } = startOnStandIn(start);
  await shell.sentTimes('log', 1);

  write('info', 'window.long', { text: 'x'.repeat(256) });

  await shell.sentTimes('log', 2);
  expect(shell.inputsOf('log')[1]).toEqual({
    line: { level: 'info', event: 'window.long', values: { text: 'x'.repeat(256) } },
  });
});

// The composition file starts the area in the page that the file's tests share, so this test is the
// file's last: the area's handlers of errors stay on that page. Its import of the composition file
// reads the window's whole code within the test, where another file's imports are read before its
// tests start, and it took more than vitest's 5 seconds on CI's macOS on Intel's chips, so the test
// has 30.
test('shell_010_an_error_that_the_window_throws_once_the_area_started_is_a_line', {
  timeout: 30_000,
}, async () => {
  const shell = new StandInShell();
  shell.answer('log', () => null);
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
