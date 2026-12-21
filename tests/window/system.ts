// The system's setting of light or dark in a window test, as the webview gives it to the page: the
// media query `(prefers-color-scheme: dark)`, whose match a test sets, and whose listeners of the
// event `change` hear each change (TEST-03). jsdom gives the page no `matchMedia`, so a test that
// draws the window gives it this one, in which every other query matches nothing: a test of code
// that reads another query, such as `prefers-reduced-motion`, gives that query here.

/** Whether the system's setting is dark. */
let dark = false;

/** The listeners of the event `change` of the query `(prefers-color-scheme: dark)`. */
const listeners = new Set<EventListenerOrEventListenerObject>();

/** The query whose match the stand-in sets. */
const SYSTEM_DARK = '(prefers-color-scheme: dark)';

/**
 * Gives `page` a `matchMedia` whose query `(prefers-color-scheme: dark)` matches where `isDark`
 * holds, and no other query matches, with no listener of an earlier test's.
 */
export function giveSystemTheme(page: Window, isDark: boolean): void {
  dark = isDark;
  listeners.clear();
  page.matchMedia = (query: string): MediaQueryList => {
    const list = {
      media: query,
      onchange: null,
      get matches(): boolean {
        return query === SYSTEM_DARK && dark;
      },
      addEventListener: (type: string, listener: EventListenerOrEventListenerObject): void => {
        if (query === SYSTEM_DARK && type === 'change') {
          listeners.add(listener);
        }
      },
      removeEventListener: (type: string, listener: EventListenerOrEventListenerObject): void => {
        if (type === 'change') {
          listeners.delete(listener);
        }
      },
      addListener: (): void => undefined,
      removeListener: (): void => undefined,
      dispatchEvent: (): boolean => true,
    };
    return list as MediaQueryList;
  };
}

/** Changes the system's setting to dark, where `isDark` holds, and to light otherwise, and tells each listener. */
export function changeSystemTheme(isDark: boolean): void {
  dark = isDark;
  for (const listener of [...listeners]) {
    const event = new Event('change');
    if (typeof listener === 'function') {
      listener(event);
    } else {
      listener.handleEvent(event);
    }
  }
}

/** How many listeners of the system's setting the page holds. */
export function systemThemeListeners(): number {
  return listeners.size;
}
