// What the person chose on this device of the window's frame, the theme and the fold, as the window
// holds it: what the shell answered of them as the window started (NAVIGATION-001), and each choice
// that the window's frame made since, which it asks the shell to keep in the device store
// (SHELL-074). The workspace that was open last is `workspaces`' (WORKSPACES-011).

import { type Choice, type Chosen, choose, type Theme, write } from '../shell';
import { showTheme } from './theme';

/** What the window's frame chose: the theme and whether the sidebar is folded, of what the shell answers. */
type FrameChosen = Omit<Chosen, 'workspace_id'>;

/** What the window holds where the shell answered nothing: the system's theme, and a sidebar that is not folded. */
const NOTHING_CHOSEN: FrameChosen = { theme: 'system', sidebar_folded: false };

/** What the person chose of the window's frame, as the window holds it. */
let held: FrameChosen = NOTHING_CHOSEN;

/**
 * Holds the theme and the fold of `kept`, what the shell answered that the person chose on this
 * device, or nothing chosen where it is `null`, and shows the theme on `page` (NAVIGATION-002).
 */
export function showChosen(page: Window, kept: Chosen | null): void {
  held = kept === null ? NOTHING_CHOSEN : { theme: kept.theme, sidebar_folded: kept.sidebar_folded };
  showTheme(page, held.theme);
}

/** What the person chose of the window's frame on this device, as the window holds it. */
export function heldChoices(): FrameChosen {
  return held;
}

/** A choice that the window's frame makes: the theme, or whether the sidebar is folded. */
type FrameChoice = Extract<Choice, { readonly theme: Theme } | { readonly sidebar_folded: boolean }>;

/**
 * Holds `choice` in place of what the person chose before of its kind, shows its theme on `page`
 * where it is one, and asks the shell to keep it in the device store (SHELL-074). Where the ask
 * fails, the log gets the line `choose.unanswered`, at `error`, and the window holds the choice all
 * the same.
 */
export function makeChoice(page: Window, choice: FrameChoice): void {
  if ('theme' in choice) {
    held = { ...held, theme: choice.theme };
    showTheme(page, choice.theme);
  } else {
    held = { ...held, sidebar_folded: choice.sidebar_folded };
  }
  choose(choice).catch(() => write('error', 'choose.unanswered', {}));
}
