// The keys of the window's zoom (SHELL-077): Ctrl, or ⌘ on macOS, with `+` or `=`, `-` and `0`,
// wherever focus is, which ask the shell for the zoom's step (SHELL-078).

import { type ZoomStep, zoom } from './bridge';
import { write } from './logger';

/** The step that each key of the zoom asks for, by the key's `key`. */
const STEPS: ReadonlyMap<string, ZoomStep> = new Map([
  ['+', 'in'],
  ['=', 'in'],
  ['-', 'out'],
  ['0', 'reset'],
]);

/**
 * Has `page` ask the shell for the zoom's step of each key of the zoom, as the key passes the
 * window, before any element of the page hears it, and keep the key from going on to an element
 * and from doing anything else.
 */
export function zoomByKeys(page: Window): void {
  page.addEventListener(
    'keydown',
    (event) => {
      const step = stepOf(page, event);
      if (step === undefined) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      zoom(step).catch(() => write('error', 'zoom.unanswered', {}));
    },
    { capture: true },
  );
}

/**
 * The step that `event` asks for, where it is a key of the zoom: its key is one of {@link STEPS},
 * held with ⌘ and not Ctrl on macOS, which the page's `navigator.platform` names by its start `Mac`,
 * and elsewhere with Ctrl and not ⌘, and in both without Alt.
 */
function stepOf(page: Window, event: KeyboardEvent): ZoomStep | undefined {
  const onMac = page.navigator.platform.startsWith('Mac');
  const command = onMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
  return command && !event.altKey ? STEPS.get(event.key) : undefined;
}
