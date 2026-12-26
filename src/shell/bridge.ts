// The bridge: the one module of the window that sends commands to the shell and takes its
// messages (ARCH-01).

import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import {
  type AnswerTo,
  type Frame,
  type Operation,
  type OperationRequest,
  operations,
  type Permission,
  type Session,
  type UploadRequest,
} from '../contract';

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
 * settles only where one of the two fails: it rejects, and the app runs on (SHELL-014).
 */
export function restartToUpdate(): Promise<void> {
  return invoke<void>('plugin:shell|restart_to_update');
}

/**
 * Asks the shell to open the app again as it is, and to install nothing (SHELL-106). The promise
 * settles only where that fails: it rejects, and the app runs on.
 */
export function restart(): Promise<void> {
  return invoke<void>('plugin:shell|restart');
}

/**
 * Asks the shell for the device's region, such as `SE`, which the system's setting of how dates
 * and numbers are written names (SHELL-019). Answers `null` where the setting names none, where
 * the system holds no setting, and where the setting can't be read, which the shell's log says.
 */
export function region(): Promise<string | null> {
  return invoke<string | null>('plugin:shell|region');
}

/** The theme that the person chose on this device: the system's light or dark, or one of the two. */
export type Theme = 'system' | 'light' | 'dark';

/** What the person chose on this device, which the shell's device store keeps (SHELL-073). */
export interface Chosen {
  readonly theme: Theme;
  /** Whether the sidebar is folded to its rail. */
  readonly sidebar_folded: boolean;
  /** The ID of the workspace that was open last, where the store keeps one. */
  readonly workspace_id?: string;
}

/**
 * Asks the shell what the person chose on this device (SHELL-073), which answers once the main
 * thread has set the window's zoom to the one that the device keeps (SHELL-079), or where the main
 * thread took no ask or the window's webview took no zoom, which the shell's log says. Where the store can't be read, or holds what is no store's form, the shell
 * answers that nothing is chosen, as the system's theme and a sidebar that is not folded, which the
 * shell's log says.
 */
export function chosen(): Promise<Chosen> {
  return invoke<Chosen>('plugin:shell|chosen');
}

/** One choice that the person makes on this device: the theme, whether the sidebar is folded, or the workspace that is open. */
export type Choice =
  | { readonly theme: Theme }
  | { readonly sidebar_folded: boolean }
  | { readonly workspace_id: string };

/**
 * Asks the shell to keep `choice` in the device store, in place of what the person chose before of
 * its kind (SHELL-074). Where the store can't be written, the shell holds the choice while it
 * runs, and its log says so.
 */
export function choose(choice: Choice): Promise<void> {
  return invoke<void>('plugin:shell|choose', { choice });
}

/** A step of the window's zoom: to the next zoom, to the one before, or back to 100%. */
export type ZoomStep = 'in' | 'out' | 'reset';

/**
 * Asks the shell to take the window's zoom by `step`, which it keeps on the device, and gives the
 * zoom in percent once the main thread has set the window's zoom to it (SHELL-078). Rejects where
 * the main thread took no ask, or the window's webview took no zoom.
 */
export function zoom(step: ZoomStep): Promise<number> {
  return invoke<number>('plugin:shell|zoom', { step });
}

/** Asks the shell for the version of the app that runs, such as `1.4.2` (SHELL-075). */
export function version(): Promise<string> {
  return invoke<string>('plugin:shell|version');
}

/**
 * Asks the shell for the picture of `path`, the path that an answer gave the window, such as a
 * person's `avatar_url` (SHELL-086). Resolves with its bytes, as they came in an answer that the
 * shell read as a picture (SHELL-087). Rejects with a {@link SendFailure} where the request ends
 * otherwise (ARCH-05), and with a text of Tauri's own where `path` is no path of a picture, of
 * which the shell then sends nothing.
 */
export function picture(path: string): Promise<ArrayBuffer> {
  return invoke<ArrayBuffer>('plugin:shell|picture', { path });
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

/** The code of the refusal that asks for a proof of who the person is, which `sign_in` answers (UI-06). */
const PROOF = 'request.reauthentication_required';

/** The code of the refusal of a permission in a workspace, which `workspaces` answers (UI-06). */
const DENIED = 'request.permission_denied';

/** The code of the refusal of a workspace of which the person is no member, which `workspaces` answers (UI-06). */
const NOT_FOUND = 'request.not_found';

/**
 * What the window's areas answer of the general refusals that UI-06 gives them, which the window's
 * composition file gives the bridge, each where an area answers that refusal (ADR-0041,
 * ADR-0054, ADR-0056).
 */
interface Answers {
  /**
   * Asks the person to prove who they are, where a request was refused with
   * `request.reauthentication_required`: resolves `true` once the proof passed, and `false` where
   * it was given up (SHELL-067).
   */
  readonly reauthentication?: () => Promise<boolean>;
  /**
   * Asks whether `permission` went from the workspace whose ID is `workspace`, where a request of
   * an operation that names it as its `x-permission` was refused with `request.permission_denied`:
   * resolves `true` where it went, and `false` where it didn't (SHELL-082).
   */
  readonly permissionDenied?: (workspace: string, permission: Permission) => Promise<boolean>;
  /**
   * Asks whether the person is no member of the workspace whose ID is `workspace`, where a
   * request of an operation whose path names it was refused with `request.not_found`: resolves
   * `true` where they aren't, and `false` where they are, or where the area can't tell (SHELL-085).
   */
  readonly notFound?: (workspace: string) => Promise<boolean>;
}

/** The answers that the window's composition file gave the bridge, or none before it gives them. */
let answers: Answers = {};

/** Gives the bridge the answers of the window's areas, which {@link send} asks for (SHELL-067, SHELL-082, SHELL-085). */
export function answerWith(given: Answers): void {
  answers = given;
}

/**
 * Asks the shell to send `request`, a request of an operation of the copy of the contract
 * (ARCH-04). Resolves with the answer that the copy documents. Rejects with a
 * {@link SendFailure} where the request ends otherwise (ARCH-05), and with a text of Tauri's own
 * where `request` doesn't parse into the shell's type of the operation's request, of which the
 * shell then sends nothing (SHELL-021, ARCH-15). Where the shell gives back a refusal of
 * `request.reauthentication_required` that the copy documents for the operation, and
 * {@link answerWith} has given an answer to it, the request waits for that answer, and is sent
 * again, once, where the proof passed, or ends as `answered` where it was given up (SHELL-067).
 * Where the shell gives back a refusal of `request.permission_denied` that the copy documents for
 * an operation that names an `x-permission`, of the request or of the one sent again, and
 * {@link answerWith} has given an answer to it, the request waits for that answer, and ends as
 * `answered` where the permission went, and with the refusal where it didn't (SHELL-082). So it
 * does with a refusal of `request.not_found` of an operation whose path names a workspace, where
 * the answer says that the person is no member of it (SHELL-085).
 */
export async function send<R extends OperationRequest>(request: R): Promise<AnswerTo<R['operation']>> {
  const operation: Operation = operations[request.operation];
  try {
    return await proven(request, operation);
  } catch (failure) {
    const code = await answered(request, operation, failure);
    throw code === null ? failure : ({ kind: 'answered', code } satisfies SendFailure);
  }
}

/**
 * Asks the answer that {@link answerWith} gave to `failure`, with which a request of `operation`,
 * `request`, was rejected, where it is a refusal of `request.permission_denied` or of
 * `request.not_found` that the bridge asks one for, and gives the refusal's code where the answer
 * says that the person lost what the request needs, or `null` where the failure ends the request
 * as it is (SHELL-082, SHELL-085).
 */
async function answered(
  request: OperationRequest | UploadRequest,
  operation: Operation,
  failure: unknown,
): Promise<string | null> {
  const { permissionDenied, notFound } = answers;
  const workspace = workspaceOf(request);
  if (workspace === null) {
    return null;
  }
  if (
    permissionDenied !== undefined &&
    operation.permission !== null &&
    documented(operation, failure, DENIED)
  ) {
    return (await permissionDenied(workspace, operation.permission)) ? DENIED : null;
  }
  if (notFound !== undefined && documented(operation, failure, NOT_FOUND)) {
    return (await notFound(workspace)) ? NOT_FOUND : null;
  }
  return null;
}

/**
 * Asks the shell to send `request`, as {@link send} does, and asks for none of the answers that
 * {@link answerWith} gave: a refusal that one of them answers ends the request as it is
 * (SHELL-083). `workspaces` reads the open workspace again so, since a refusal of that read asked
 * for its answer would wait for the read that it ends (ADR-0054, ADR-0056).
 */
export function sendAsIs<R extends OperationRequest>(request: R): Promise<AnswerTo<R['operation']>> {
  return sent(request);
}

/**
 * Sends `request`, of `operation`, as {@link send} says of a refusal of
 * `request.reauthentication_required` (SHELL-067).
 */
async function proven<R extends OperationRequest>(
  request: R,
  operation: Operation,
): Promise<AnswerTo<R['operation']>> {
  try {
    return await sent(request);
  } catch (failure) {
    const { reauthentication } = answers;
    if (reauthentication === undefined || !documented(operation, failure, PROOF)) {
      throw failure;
    }
    if (!(await reauthentication())) {
      throw { kind: 'answered', code: PROOF } satisfies SendFailure;
    }
    return sent(request);
  }
}

/** Asks the shell to send `request`, as SHELL-020 says. */
function sent<R extends OperationRequest>(request: R): Promise<AnswerTo<R['operation']>> {
  return invoke<AnswerTo<R['operation']>>('plugin:shell|send', { request });
}

/**
 * A file that the person chose in the system's file picker, by the number by which the shell knows
 * it, with its name and its size in bytes: where it is on the device, the window isn't told.
 */
export interface ChosenFile {
  readonly file: number;
  readonly name: string;
  readonly size: number;
}

/**
 * Asks the shell to open the system's file picker, which offers the kinds of file that the API takes
 * under the words `words` (SHELL-111). Resolves with the file that the person chose, or `null` where
 * they chose none. Rejects with `unreadable` where the file can't be read, of which the shell's log
 * has a line.
 */
export function chooseFile(words: string): Promise<ChosenFile | null> {
  return invoke<ChosenFile | null>('plugin:shell|choose_file', { words });
}

/**
 * How an upload ends where it doesn't succeed: as a request ends, or since the shell can't read the
 * file any more, or since the window stopped it.
 */
export type UploadFailure = SendFailure | { readonly kind: 'unreadable' } | { readonly kind: 'stopped' };

/**
 * Asks the shell to send `request` with the bytes of the file `file`, the one that the person chose
 * last (SHELL-112), under the number `transfer`, by which {@link onTransfer} hears how far it is and
 * {@link stopTransfer} ends it. Resolves with the answer, and rejects with an {@link UploadFailure}. A
 * refusal of a permission and of a workspace that isn't found is answered as {@link send} says.
 */
export async function upload<R extends UploadRequest>(
  request: R,
  file: number,
  transfer: number,
): Promise<AnswerTo<R['operation']>> {
  try {
    return await invoke<AnswerTo<R['operation']>>('plugin:shell|upload', { request, file, transfer });
  } catch (failure) {
    const code = await answered(request, operations[request.operation], failure);
    throw code === null ? failure : ({ kind: 'answered', code } satisfies SendFailure);
  }
}

/** Asks the shell to end the transfer that the window numbered `transfer`, where it is under way (SHELL-116). */
export function stopTransfer(transfer: number): Promise<void> {
  return invoke<void>('plugin:shell|stop_transfer', { transfer });
}

/** The ID of the workspace that `request` names in its path, or `null` where it names none. */
function workspaceOf(request: OperationRequest | UploadRequest): string | null {
  return 'path' in request && 'workspace_id' in request.path ? request.path.workspace_id : null;
}

/**
 * Whether `failure`, which a request of `operation` was rejected with, is a refusal of `code` whose
 * status the copy documents for that code of the operation.
 */
function documented(operation: Operation, failure: unknown, code: string): boolean {
  if (typeof failure !== 'object' || failure === null) {
    return false;
  }
  const refused = failure as { kind?: unknown; status?: unknown; code?: unknown };
  return (
    refused.kind === 'refusal' &&
    refused.code === code &&
    operation.refusals.some(([status, of]) => status === refused.status && of === code)
  );
}

/**
 * Asks the shell for the session (STARTUP-008). Rejects with `{ kind: 'unread' }` where the read
 * of the session failed.
 */
export function session(): Promise<SessionRead> {
  return invoke<SessionRead>('plugin:startup|session');
}

/** Asks the shell whether `startup`'s part of it reconnects the stream (STARTUP-031). */
export function reconnecting(): Promise<boolean> {
  return invoke<boolean>('plugin:startup|reconnecting');
}

/**
 * Asks the shell to put `text` on the system's clipboard (SHELL-058). Rejects with `not_copied`
 * where the clipboard doesn't take it, of which the shell's log has a line.
 */
export function copy(text: string): Promise<void> {
  return invoke<void>('plugin:shell|copy', { text });
}

/**
 * Asks the shell to put the secret `text` on the system's clipboard, which it empties of it 60
 * seconds later where nothing else was copied since (SHELL-071). Rejects with `not_copied` where
 * the clipboard doesn't take it, and where the clipboard took it and the shell can't read the mark
 * of the clipboard's changes then, in which case the shell empties the clipboard where it can, of
 * each of which the shell's log has a line.
 */
export function copySecret(text: string): Promise<void> {
  return invoke<void>('plugin:shell|copy_secret', { text });
}

/**
 * Asks the shell to open the deployment's terms of service in the system's browser, at the
 * address of the last capabilities that it read, which the window doesn't give (SHELL-072).
 * Rejects with `no_page` where those capabilities name no address that the shell may open, and
 * with `not_opened` where the system's opener doesn't take it, of each of which the shell's log has
 * a line.
 */
export function openTerms(): Promise<void> {
  return invoke<void>('plugin:shell|open_terms');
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
 * Calls `handler` each time the shell says that an update is ready (SHELL-012), until the function
 * that the promise gives is called. Resolves once the window listens.
 */
export function onUpdateReady(handler: (update: ReadyUpdate) => void): Promise<() => Promise<void>> {
  return stoppable(listen<ReadyUpdate>('update_ready', (message) => handler(message.payload)));
}

/** How far a transfer is: its number, and how many percent of its bytes went, whole and rounded down. */
interface TransferProgress {
  readonly transfer: number;
  readonly percent: number;
}

/**
 * Calls `handler` each time the shell says how far a transfer is (SHELL-113), until the function that
 * the promise gives is called. Resolves once the window listens.
 */
export function onTransfer(handler: (progress: TransferProgress) => void): Promise<() => Promise<void>> {
  return stoppable(listen<TransferProgress>('transfer', (message) => handler(message.payload)));
}

/**
 * Calls `handler` with whether `startup`'s part of the shell reconnects the stream, each time the
 * shell says that this changed (STARTUP-031), until the function that the promise gives is called.
 * Resolves once the window listens.
 */
export function onReconnecting(handler: (reconnecting: boolean) => void): Promise<() => Promise<void>> {
  return stoppable(listen<boolean>('reconnecting', (message) => handler(message.payload)));
}
