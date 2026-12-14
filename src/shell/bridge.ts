// The bridge: the one module of the window that sends commands to the shell and takes its
// messages (ARCH-01).

import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type { AnswerTo, Frame, OperationRequest, Session } from '../contract';

/** An update that is downloaded and ready to install. */
export interface ReadyUpdate {
  /** The version that the update installs. */
  readonly version: string;
}

/** How much a line of the log says to worry. */
export type Level = 'info' | 'warn' | 'error';

/**
 * A line that the window's logger sends the shell's log. The shell takes it only in the form that
 * SHELL-009 gives its event and its values, and refuses any other.
 */
interface WindowLine {
  readonly level: Level;
  readonly event: string;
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

/**
 * Asks the shell for the device's region, such as `SE`, which the system's setting of how dates
 * and numbers are written names (SHELL-019). Answers `null` where the setting names none, where
 * the system holds no setting, and where the setting can't be read, which the shell's log says.
 */
export function region(): Promise<string | null> {
  return invoke<string | null>('plugin:shell|region');
}

/** A field error of a refusal: the JSON Pointer of the field that the API refused, and why. */
interface FieldError {
  readonly field: string;
  readonly code: string;
}

/**
 * How a request that the window sent ends where it doesn't succeed (ARCH-05): a refusal, which is
 * an answer of 400 or more whose body was a problem and whose `Retry-After`, where it had one, was
 * a number of seconds; no answer, where the request reached no API or its answer never came; an
 * answer that is neither a refusal nor a success that the copy of the contract documents; or a
 * general refusal, by its code, that an area answered before the code that sent the request
 * learned of it, or that came for a session that has ended since, of which nothing more comes.
 */
export type SendFailure =
  | {
      readonly kind: 'refusal';
      readonly status: number;
      readonly code: string;
      readonly trace_id: string;
      readonly errors?: readonly FieldError[];
      readonly retry_after?: number;
    }
  | { readonly kind: 'no_answer' }
  | { readonly kind: 'undocumented' }
  | { readonly kind: 'answered'; readonly code: string };

/**
 * The session, as the shell answers it when the window asks (STARTUP-008): none, where the shell
 * keeps no session's tokens; one that ended as it was read; or the session that the API answered.
 */
export type SessionRead =
  | { readonly kind: 'none' }
  | { readonly kind: 'ended' }
  | { readonly kind: 'signed_in'; readonly session: Session };

/**
 * Asks the shell to send `request`, a request of an operation of the copy of the contract
 * (ARCH-04). Resolves with the answer that the copy documents. Rejects with a
 * {@link SendFailure} where the request ends otherwise (ARCH-05), and with a text of Tauri's own
 * where `request` doesn't parse into the shell's type of the operation's request, of which the
 * shell then sends nothing (SHELL-021, ARCH-15).
 */
export function send<R extends OperationRequest>(request: R): Promise<AnswerTo<R['operation']>> {
  return invoke<AnswerTo<R['operation']>>('plugin:shell|send', { request });
}

/**
 * Asks the shell for the session (STARTUP-008). Rejects with `{ kind: 'unread' }` where the read
 * of the session failed.
 */
export function session(): Promise<SessionRead> {
  return invoke<SessionRead>('plugin:startup|session');
}

/**
 * Asks the shell to put `text` on the system's clipboard (SHELL-058). Rejects with `not_copied`
 * where the clipboard doesn't take it, of which the shell's log has a line.
 */
export function copy(text: string): Promise<void> {
  return invoke<void>('plugin:shell|copy', { text });
}

/** Gives the shell's log a line. Rejects where the shell refuses the line. */
export function log(line: WindowLine): Promise<void> {
  return invoke<void>('plugin:shell|log', { line });
}

/**
 * The function that stops what `listening` listens for, once it listens, which gives the promise
 * of the shell's answer: it rejects where the shell refuses to stop.
 */
async function stoppable(listening: Promise<UnlistenFn>): Promise<() => Promise<void>> {
  const stop = await listening;
  return async () => {
    // Tauri's type gives the function no result, where the function gives the promise of the
    // shell's answer.
    await stop();
  };
}

/**
 * Calls `handler` each time the shell says that the session ended (STARTUP-007), until the
 * function that the promise gives is called. Resolves once the window listens.
 */
export function onSessionEnded(handler: () => void): Promise<() => Promise<void>> {
  return stoppable(listen<null>('session_ended', () => handler()));
}

/**
 * Calls `handler` each time the shell says that the account owes a step (STARTUP-020), until the
 * function that the promise gives is called. Resolves once the window listens.
 */
export function onStepOwed(handler: () => void): Promise<() => Promise<void>> {
  return stoppable(listen<null>('step_owed', () => handler()));
}

/**
 * Calls `handler` each time the shell says that a feature of the deployment is off (STARTUP-020),
 * until the function that the promise gives is called. Resolves once the window listens.
 */
export function onFeatureDisabled(handler: () => void): Promise<() => Promise<void>> {
  return stoppable(listen<null>('feature_disabled', () => handler()));
}

/**
 * Calls `handler` with each frame of the stream that the shell gives the window, in the order in
 * which they came (STARTUP-014), until the function that the promise gives is called. Resolves
 * once the window listens.
 */
export function onFrame(handler: (frame: Frame) => void): Promise<() => Promise<void>> {
  return stoppable(listen<Frame>('frame', (message) => handler(message.payload)));
}

/**
 * Calls `handler` each time the shell says that an update is ready, for as long as the window is
 * open. Resolves once the window listens.
 */
export async function onUpdateReady(handler: (update: ReadyUpdate) => void): Promise<void> {
  await listen<ReadyUpdate>('update_ready', (message) => handler(message.payload));
}
