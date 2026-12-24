// What the window tests of the components' sidebar share, among themselves and with those of the
// window's frame that draws it: the sidebar of a workspace, what the sidebar's stylesheet hides, and
// how a test reads whether the sidebar is folded, and which icon a part of it holds.

import { readFileSync } from 'node:fs';
import { within } from '@testing-library/dom';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect } from 'vitest';
import { Icons, Popover, Sidebar } from '../../src/components';

/**
 * What `sidebar.css` hides, as a webview does with the stylesheet, which the page of a window test
 * doesn't apply (TEST-03): each element of the page that a rule of it which sets
 * `visibility: hidden` matches, such as the words of the rail.
 */
export function hiddenByTheStylesheet(): HTMLElement[] {
  // The window tests run from the repository's root, as `just test` starts them.
  const css = readFileSync('src/components/sidebar.css', 'utf8');
  const rules = css.replaceAll(/\/\*[\s\S]*?\*\//g, '');
  const hiding = rules.matchAll(/([^{}]+)\{[^{}]*visibility:\s*hidden[^{}]*\}/g);
  const selectors = Array.from(hiding, ([, selector]) => selector?.trim());
  return Array.from(document.querySelectorAll<HTMLElement>(selectors.join(', ')));
}

/**
 * Fails unless the sidebar in `scope`, the page's body where none is given, is folded, where
 * `folded`, or unfolded: its collapse button says so, and its stylesheet hides the words of each
 * item of its sections, or of none ({@link hiddenByTheStylesheet}).
 */
export function expectFolded(folded: boolean, scope: HTMLElement = document.body): void {
  const button = within(scope).getByRole('button', { name: folded ? 'Expand sidebar' : 'Collapse sidebar' });
  expect(button.getAttribute('aria-expanded')).toBe(folded ? 'false' : 'true');
  const items = within(scope)
    .getAllByRole('navigation')
    .flatMap((section) => [
      ...within(section).queryAllByRole('link'),
      ...within(section).queryAllByRole('button'),
    ]);
  expect(items.length).toBeGreaterThan(0);
  const hidden = hiddenByTheStylesheet();
  for (const item of items) {
    const words = item.textContent;
    expect(words).not.toBe('');
    const hiddenWords = hidden.filter((part) => item.contains(part)).map((part) => part.textContent);
    expect(hiddenWords.join(''), `the words that the rail hides of ${words}`).toBe(folded ? words : '');
  }
}

/**
 * Fails unless `part` holds one icon, the components' `icon`, as the lines that it draws say: a
 * screen reader doesn't hear an icon, so nothing names it.
 */
export function expectIcon(part: Element | null | undefined, icon: keyof typeof Icons): void {
  const Icon = Icons[icon];
  const given = renderToStaticMarkup(<Icon />).matchAll(/ d="([^"]*)"/g);
  const lines = Array.from(given, ([, line]) => line);
  expect(lines.length).toBeGreaterThan(0);
  const drawn = Array.from(part?.querySelectorAll('svg path') ?? [], (path) => path.getAttribute('d'));
  expect(drawn).toEqual(lines);
}

/** How a sidebar is held: by a screen, with `collapsed`, or by itself, from `defaultCollapsed`. */
export interface Held {
  readonly collapsed?: boolean;
  readonly defaultCollapsed?: boolean;
  readonly onCollapsedChange?: (collapsed: boolean) => void;
  /** The name that the screen gives the workspace's control, where it gives one. */
  readonly workspace?: string;
  /**
   * Whether the action is the screen's own trigger of a popover, which holds the action's label,
   * as the kit's README composes one, in place of `Sidebar.Action`.
   */
  readonly ownAction?: boolean;
}

/** The sidebar of a workspace, as the boards draw it: its control, two items, and its footer. */
export function workspaceSidebar({ workspace, ownAction = false, ...held }: Held = {}) {
  return (
    <Sidebar {...held}>
      <Sidebar.Header>
        <Sidebar.Workspace name="Acme" {...(workspace === undefined ? {} : { 'aria-label': workspace })} />
        <Sidebar.CollapseButton />
      </Sidebar.Header>
      <Sidebar.Section aria-label="Workspace">
        <Sidebar.Item icon="Group" href="#members" current={true}>
          Members
        </Sidebar.Item>
        <Sidebar.Item icon="Folder" href="#files">
          Files
        </Sidebar.Item>
      </Sidebar.Section>
      <Sidebar.Spacer />
      <Sidebar.Footer>
        <Sidebar.Account name="Olivia Owner" aria-label="Olivia Owner, account menu" chevron={false} />
        {ownAction ? (
          <Popover>
            <Popover.Trigger className="sidebar__action" aria-label="Notifications, 2 waiting">
              <Sidebar.ActionLabel icon="Bell" count={2} />
            </Popover.Trigger>
            <Popover.Content>
              <Popover.Dialog>Nothing new</Popover.Dialog>
            </Popover.Content>
          </Popover>
        ) : (
          <Sidebar.Action icon="Bell" count={2} aria-label="Notifications, 2 waiting" title="Notifications" />
        )}
      </Sidebar.Footer>
    </Sidebar>
  );
}
