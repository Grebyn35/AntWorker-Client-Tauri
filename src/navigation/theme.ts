// The theme that the window shows: the one that the person chose on this device, or the system's
// light or dark, which the webview gives the page as the media query `prefers-color-scheme`
// (NAVIGATION-002). It is the one code outside `src/components/` that reads which theme is on
// (UI-01).

import type { Theme } from '../shell';

/** The media query whose match says that the system's setting is dark. */
const SYSTEM_DARK = '(prefers-color-scheme: dark)';

/** What stops the window from following the system's setting, while it follows it. */
let following: (() => void) | null = null;

/**
 * Shows `theme` on `page`, by the attribute `data-theme` of its root, which gives the page the
 * tokens of the light or the dark theme (UI-01): `light` and `dark` as they are, and `system` as
 * the system's setting is, which the page follows as it changes, until `showTheme` shows another.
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
