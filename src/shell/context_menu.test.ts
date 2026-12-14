import { afterAll, beforeAll, expect, test } from 'vitest';
import { removeStandInShell, shellTakingLines } from '../../tests/window/shell';
import { start } from './index';

/** The text and the offset in it that stand at the point that a test right-clicks. */
let under: { text: Node; offset: number } | null = null;

beforeAll(() => {
  // The page of a window test lays nothing out, so the test says which text stands at the point.
  document.caretRangeFromPoint = () => {
    if (under === null) {
      return null;
    }
    const point = document.createRange();
    point.setStart(under.text, under.offset);
    return point;
  };
  // The area's start, which the window's composition file calls first (SHELL-010), keeps the menus
  // to text, on a stand-in for the shell that takes the line that says that the window started.
  shellTakingLines();
  start(window);
});

afterAll(removeStandInShell);

/** Right-clicks `target`, and gives whether the page let the webview's menu show. */
function rightClick(target: EventTarget): boolean {
  return target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
}

/** Puts `element` into the page, with no text selected, and gives it. */
function drawn<Drawn extends HTMLElement>(element: Drawn): Drawn {
  document.body.replaceChildren(element);
  window.getSelection()?.removeAllRanges();
  under = null;
  return element;
}

/** An element `tag` that holds `parts`. */
function made(tag: string, ...parts: (Node | string)[]): HTMLElement {
  const element = document.createElement(tag);
  element.append(...parts);
  return element;
}

/** An `input` of the type `type`. */
function field(type: string): HTMLInputElement {
  const input = document.createElement('input');
  input.type = type;
  return input;
}

test('shell_063_a_right_click_on_a_field_that_takes_text_shows_the_menu', () => {
  for (const type of ['text', 'email', 'password', 'search', 'tel', 'url', 'number']) {
    expect(rightClick(drawn(made('form', field(type))).firstChild as Node), type).toBe(true);
  }
  expect(rightClick(drawn(made('textarea', 'typed')))).toBe(true);
});

test('shell_063_a_right_click_elsewhere_shows_no_menu', () => {
  const heading = made('h1', 'Sign in');
  drawn(made('main', heading));
  under = { text: heading.firstChild as Node, offset: 2 };
  expect(rightClick(heading)).toBe(false);
  // A selection that holds no text, such as a caret at the very point of the click.
  window.getSelection()?.collapse(heading.firstChild, 2);
  expect(rightClick(heading)).toBe(false);
  expect(rightClick(drawn(made('button', 'Sign in')))).toBe(false);
  for (const type of ['checkbox', 'radio', 'button', 'range']) {
    expect(rightClick(drawn(field(type))), type).toBe(false);
  }
  expect(rightClick(document)).toBe(false);
});

test('shell_063_a_right_click_on_selected_text_shows_the_menu_and_one_beside_it_none', () => {
  const heading = made('h1', 'Sign in');
  const line = made('p', 'Enter the code.');
  const page = drawn(made('main', heading, line));
  window.getSelection()?.selectAllChildren(heading);

  under = { text: heading.firstChild as Node, offset: 2 };
  expect(rightClick(heading)).toBe(true);
  under = { text: line.firstChild as Node, offset: 2 };
  expect(rightClick(line)).toBe(false);
  under = null;
  expect(rightClick(page)).toBe(false);
});
