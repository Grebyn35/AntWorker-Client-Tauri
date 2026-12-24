// The theme that the window's page shows: the one that the person chose on this device, or the
// system's light or dark, which the media query `prefers-color-scheme` says once the shell has given
// the window it (NAVIGATION-002, SHELL-108). It is the code of `navigation` that reads which theme is
// on, as UI-01 lets it.

import type { Theme } from '../shell';

/** The media query whose match says that the theme of the window itself is dark, which the webview gives the page. */
const SYSTEM_DARK = '(prefers-color-scheme: dark)';

/** What stops the page from following the window's theme, while it follows it. */
let following: (() => void) | null = null;

/**
 * Shows `theme` on `page`, by the attribute `data-theme` of its root, which gives the page the
 * tokens of the light or the dark theme (UI-01): `light` and `dark` as they are, and `system` as
 * the window's theme is, which is the system's setting once the shell has given the window it, and
 * which the page follows as it changes, until `showTheme` shows another.
 */
export function showTheme(page: Window, theme: Theme): void {
  following?.();
  following = null;
  const root = page.document.documentElement;
  if (theme !== 'system') {
    root.dataset.theme = theme;
    return;
  }
  const system = page.matchMedia(SYSTEM_DARK);
  const show = (): void => {
    root.dataset.theme = system.matches ? 'dark' : 'light';
  };
  show();
  system.addEventListener('change', show);
  following = () => system.removeEventListener('change', show);
}
