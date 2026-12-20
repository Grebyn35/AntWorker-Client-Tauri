// The workspace that the device keeps, which was open last on it (WORKSPACES-011): the window
// holds it for each window's frame that it draws, from what the shell answered as the window
// started (NAVIGATION-001), and each workspace that opens since, which it asks the shell to keep in
// the device store where it held another (SHELL-074).

import { choose, write } from '../shell';

/** The ID of the workspace that the device keeps, as the window holds it, or `null` for none. */
let held: string | null = null;

/** Holds `id`, the workspace that the shell answered that the device keeps, or `null` for none. */
export function holdKeptWorkspace(id: string | null): void {
  held = id;
}

/** The ID of the workspace that the device keeps, as the window holds it, or `null` for none. */
export function keptWorkspace(): string | null {
  return held;
}

/**
 * Whether `one` and `other` are the ID of one workspace: a UUID's letters are of no case, so this
 * reads them so, as the store keeps an ID as it was given (SHELL-073).
 */
export function sameWorkspace(one: string, other: string): boolean {
  return one.toLowerCase() === other.toLowerCase();
}

/** Whether `id` is the ID of the workspace that the device keeps, as {@link sameWorkspace} reads it. */
export function isKept(id: string): boolean {
  return held !== null && sameWorkspace(held, id);
}

/**
 * Holds `id`, of the workspace that opened, in place of the one before, and asks the shell to keep
 * it in the device store, where the window held another, as {@link isKept} reads it (SHELL-074).
 * Where the ask fails, the log gets the line `choose.unanswered`, at `error`, and the window holds
 * it all the same.
 */
export function keep(id: string): void {
  if (isKept(id)) {
    return;
  }
  held = id;
  choose({ workspace_id: id }).catch(() => write('error', 'choose.unanswered', {}));
}
