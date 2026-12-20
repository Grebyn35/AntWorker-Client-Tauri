// What the window tests of the components' sidebar share with those of the window's frame that
// draws it: how a test reads whether the sidebar is folded.

import { within } from '@testing-library/dom';
import { expect } from 'vitest';

/**
 * Fails unless the collapse button in `scope`, the page's body where none is given, says that the
 * sidebar is folded, where `folded`, or unfolded.
 */
export function expectFolded(folded: boolean, scope: HTMLElement = document.body): void {
  const button = within(scope).getByRole('button', { name: folded ? 'Expand sidebar' : 'Collapse sidebar' });
  expect(button.getAttribute('aria-expanded')).toBe(folded ? 'false' : 'true');
}
