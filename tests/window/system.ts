// The theme that the webview gives the page in a window test, which is the window's own: the system's
// setting of light or dark, where the shell gave the window no other (SHELL-107). It is the
// media query `(prefers-color-scheme: dark)`, whose match a test sets, and whose listeners of the
// event `change` hear each change (TEST-03). jsdom gives the page no `matchMedia`, so a test that
// draws the window gives it this one, which holds the setting that reduces motion too,
// `(prefers-reduced-motion: reduce)`, and in which every other query matches nothing: a test of code
// that reads another query gives that query here.

/** Whether the system's setting is dark. */
let dark = false;

/** The listeners of the event `change` of the query `(prefers-color-scheme: dark)`. */
const listeners = new Set<EventListenerOrEventListenerObject>();

/** The query whose match the stand-in sets. */
const SYSTEM_DARK = '(prefers-color-scheme: dark)';

/** The query of the system's setting that reduces motion. */
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

/** Whether the system's setting that reduces motion is on. */
let reduced = false;

/**
 * Gives `page` a `matchMedia` whose query `(prefers-color-scheme: dark)` matches where `isDark`
 * holds, whose query of the setting that reduces motion matches once {@link reduceMotion} turned it
 * on, and of which no other query matches, with no listener of an earlier test's.
 */
export function giveSystemTheme(page: Window, isDark: boolean): void {
  dark = isDark;
  reduced = false;
  listeners.clear();
  page.matchMedia = (query: string): MediaQueryList => {
    const list = {
      media: query,
      onchange: null,
      get matches(): boolean {
        return (query === SYSTEM_DARK && dark) || (query === REDUCED_MOTION && reduced);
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

/**
 * Turns the system's setting that reduces motion on, until {@link giveSystemTheme} gives a page its settings
 * anew. A toast that is closed then goes from the page at once, where it otherwise stays while it leaves,
 * hidden from a screen reader with its buttons in it, which the accessibility check of a test's end refuses.
 */
export function reduceMotion(): void {
  reduced = true;
}
