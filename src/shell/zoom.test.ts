import { afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import { removeStandInShell, type StandInShell, shellTakingLines } from '../../tests/window/shell';
import { start } from './index';

/** The stand-in for the shell of the test that runs. */
let shell: StandInShell;

beforeAll(() => {
  // The area's start, which the window's composition file calls first (SHELL-010), sets the keys of
  // the zoom, on a stand-in for the shell that takes the line that says that the window started.
  shellTakingLines();
  start(window);
});

beforeEach(() => {
  shell = shellTakingLines();
  shell.answer('zoom', () => 100);
  onSystem('Win32');
});

afterEach(removeStandInShell);

/** Has the page's `navigator.platform` say `platform`, as the system's webview gives it. */
function onSystem(platform: string): void {
  Object.defineProperty(window.navigator, 'platform', { value: platform, configurable: true });
}

/** The keys held with a key of a test. */
interface Held {
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly altKey?: boolean;
  readonly shiftKey?: boolean;
}

/** Presses `key` with `held` in `target`, and gives whether the page let the key do what it does. */
function press(key: string, held: Held, target: EventTarget = document.body): boolean {
  return target.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...held }),
  );
}

/** The steps that the window asked the shell for. */
function steps(): unknown[] {
  return shell.inputsOf('zoom');
}

test('shell_077_ctrl_with_plus_or_equals_zooms_in_with_minus_out_and_with_0_back_on_windows_and_linux', () => {
  for (const platform of ['Win32', 'Linux x86_64']) {
    onSystem(platform);
    const before = steps().length;

    expect(press('+', { ctrlKey: true, shiftKey: true }), platform).toBe(false);
    expect(press('=', { ctrlKey: true }), platform).toBe(false);
    expect(press('-', { ctrlKey: true }), platform).toBe(false);
    expect(press('0', { ctrlKey: true }), platform).toBe(false);

    expect(steps().slice(before), platform).toEqual([
      { step: 'in' },
      { step: 'in' },
      { step: 'out' },
      { step: 'reset' },
    ]);
  }
});

test('shell_077_on_macos_command_with_the_keys_zooms_and_ctrl_doesnt', () => {
  onSystem('MacIntel');

  expect(press('+', { metaKey: true, shiftKey: true })).toBe(false);
  expect(press('=', { metaKey: true })).toBe(false);
  expect(press('-', { metaKey: true })).toBe(false);
  expect(press('0', { metaKey: true })).toBe(false);
  for (const key of ['+', '=', '-', '0']) {
    expect(press(key, { ctrlKey: true }), key).toBe(true);
  }

  expect(steps()).toEqual([{ step: 'in' }, { step: 'in' }, { step: 'out' }, { step: 'reset' }]);
});

test('shell_077_with_alt_or_the_other_systems_key_held_besides_no_key_zooms', () => {
  for (const [platform, command, other] of [
    ['Win32', 'ctrlKey', 'metaKey'],
    ['Linux x86_64', 'ctrlKey', 'metaKey'],
    ['MacIntel', 'metaKey', 'ctrlKey'],
  ] as const) {
    onSystem(platform);
    for (const key of ['+', '=', '-', '0']) {
      expect(press(key, { [command]: true, altKey: true }), `${platform} ${key} with Alt`).toBe(true);
      expect(press(key, { [command]: true, [other]: true }), `${platform} ${key} with ${other}`).toBe(true);
      expect(press(key, { [other]: true }), `${platform} ${key} with ${other} alone`).toBe(true);
      expect(press(key, {}), `${platform} ${key} alone`).toBe(true);
    }
  }

  expect(steps()).toEqual([]);
});

test('shell_077_another_key_with_ctrl_or_command_zooms_nothing_and_does_what_it_does', () => {
  for (const key of ['a', 'c', 'v', 'x', 'z', '1', '9', '_']) {
    expect(press(key, { ctrlKey: true }), key).toBe(true);
  }
  onSystem('MacIntel');
  for (const key of ['a', 'c', 'v', 'x', 'z', '1', '9', '_']) {
    expect(press(key, { metaKey: true }), key).toBe(true);
  }

  expect(steps()).toEqual([]);
});

test('shell_077_a_key_of_the_zoom_zooms_wherever_focus_is_and_no_element_hears_it', () => {
  const field = document.createElement('input');
  document.body.replaceChildren(field);
  field.focus();
  const heard: string[] = [];
  for (const target of [document, document.body, field]) {
    for (const capture of [true, false]) {
      target.addEventListener('keydown', (event) => heard.push((event as KeyboardEvent).key), { capture });
    }
  }

  expect(press('=', { ctrlKey: true }, field)).toBe(false);
  expect(heard).toEqual([]);
  expect(press('a', { ctrlKey: true }, field)).toBe(true);
  expect(heard).toEqual(['a', 'a', 'a', 'a', 'a', 'a']);
  expect(document.activeElement).toBe(field);
  field.blur();
  expect(document.activeElement).toBe(document.body);
  expect(press('-', { ctrlKey: true })).toBe(false);

  expect(steps()).toEqual([{ step: 'in' }, { step: 'out' }]);
});

test('shell_077_where_the_shell_cant_be_asked_for_the_zoom_the_log_says_so', async () => {
  shell.refuse('plugin:shell|zoom');

  press('=', { ctrlKey: true });

  await shell.sentTimes('log', 1);
  expect(shell.inputsOf('log')).toEqual([{ line: { level: 'error', event: 'zoom.unanswered', values: {} } }]);
});
