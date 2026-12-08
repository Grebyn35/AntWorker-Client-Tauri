// The bridge: the one module of the window that sends commands to the shell and takes its
// messages (ARCH-01).

import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

/** An update that is downloaded and ready to install. */
export interface ReadyUpdate {
  /** The version that the update installs. */
  readonly version: string;
}

/** How much a line of the log says to worry. */
export type Level = 'info' | 'warn' | 'error';

/** A line that the window's logger sends the shell's log. */
export interface WindowLine {
  readonly level: Level;
  /** At most 64 of the characters a-z, 0-9, `_` and `.`. */
  readonly event: string;
  /** At most 8 values of at most 256 characters, each under a name of at most 32 characters. */
  readonly values: Readonly<Record<string, string>>;
}

/** Asks the shell which update is ready to install. Answers `null` where none is. */
export function updateStatus(): Promise<ReadyUpdate | null> {
  return invoke<ReadyUpdate | null>('plugin:shell|update_status');
}

/**
 * Asks the shell to install the update that is ready, and to open the app again. The promise
 * settles only where that fails: it rejects, and the app runs on as it was.
 */
export function restartToUpdate(): Promise<void> {
  return invoke<void>('plugin:shell|restart_to_update');
}

/** Gives the shell's log a line. Rejects where the shell refuses the line. */
export function log(line: WindowLine): Promise<void> {
  return invoke<void>('plugin:shell|log', { line });
}

/**
 * Calls `handler` each time the shell says that an update is ready, for as long as the window is
 * open. Resolves once the window listens.
 */
export async function onUpdateReady(handler: (update: ReadyUpdate) => void): Promise<void> {
  await listen<ReadyUpdate>('update_ready', (message) => handler(message.payload));
}
