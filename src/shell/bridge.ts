// The bridge: the one module of the window that sends commands to the shell and takes its
// messages (ARCH-01).

import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type {
  AnswerTo,
  DownloadRequest,
  Frame,
  OperationRequest,
  ProviderLinkRequest,
  Session,
  UploadRequest,
} from '../contract';
import { endOf, proven } from './answers';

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

/**
 * Asks the shell to send `request`, a request of an operation of the copy of the contract
 * (ARCH-04). Resolves with the answer that the copy documents. Rejects with a
 * {@link SendFailure} where the request ends otherwise (ARCH-05), and with a text of Tauri's own
 * where `request` doesn't parse into the shell's type of the operation's request, of which the
 * shell then sends nothing (SHELL-021, ARCH-15). Where the shell gives back a refusal of
 * `request.reauthentication_required` that the copy documents for the operation, and
 * `answerWith` has given an answer to it, the request waits for that answer, and is sent
 * again, once, where the proof passed, or ends as `answered` where it was given up (SHELL-067).
 * Where the shell gives back a refusal of `request.permission_denied` that the copy documents for
 * an operation that names an `x-permission`, of the request or of the one sent again, and
 * `answerWith` has given an answer to it, the request waits for that answer, and ends as
 * `answered` where the permission went, and with the refusal where it didn't (SHELL-082). So it
 * does with a refusal of `request.not_found` of an operation whose path names a workspace, where
 * the answer says that the person is no member of it (SHELL-085).
 */
export async function send<R extends OperationRequest>(request: R): Promise<AnswerTo<R['operation']>> {
  try {
    return await proven(request, () => sent(request));
  } catch (failure) {
    throw await endOf(request, failure);
  }
}

/**
 * Asks the shell to send `request`, as {@link send} does, and asks for none of the answers that
 * `answerWith` gave: a refusal that one of them answers ends the request as it is
 * (SHELL-083). `workspaces` reads the open workspace again so, since a refusal of that read asked
 * for its answer would wait for the read that it ends (ADR-0054, ADR-0056).
 */
export function sendAsIs<R extends OperationRequest>(request: R): Promise<AnswerTo<R['operation']>> {
  return sent(request);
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
 * of what is `wanted`, a file or a picture, under the words `words` (SHELL-111, SHELL-140). Resolves
 * with the file that the person chose, or `null` where they chose none. Rejects with `unreadable`
 * where the file can't be read, of which the shell's log has a line.
 */
export function chooseFile(wanted: 'file' | 'picture', words: string): Promise<ChosenFile | null> {
  return invoke<ChosenFile | null>('plugin:shell|choose_file', { wanted, words });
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
    throw await endOf(request, failure);
  }
}

/**
 * A place that the person chose in the system's save panel, by the number by which the shell knows it,
 * with the file's name there and the name of its folder: where that is on the device, the window isn't
 * told.
 */
export interface ChosenPlace {
  readonly place: number;
  readonly name: string;
  readonly folder: string;
}

/**
 * Asks the shell to open the system's save panel for a file named `name` (SHELL-124). Resolves with the
 * place that the person chose, or `null` where they chose none.
 */
export function choosePlace(name: string): Promise<ChosenPlace | null> {
  return invoke<ChosenPlace | null>('plugin:shell|choose_place', { name });
}

/**
 * How a download ends where it doesn't succeed: as a request ends, since the connection broke while the
 * file came, of which the shell keeps what came, since the device takes no file there, or since the
 * window stopped it.
 */
export type DownloadFailure =
  | SendFailure
  | { readonly kind: 'broke' }
  | { readonly kind: 'unwritable' }
  | { readonly kind: 'stopped' };

/** A download, as the window asks the shell for one. */
interface AskedDownload {
  readonly request: DownloadRequest;
  /** The place that the person chose last. */
  readonly place: number;
  /** How large the file is, in bytes. */
  readonly size: number;
  /** The number that the window gave it, by which {@link onTransfer} hears how far it is. */
  readonly transfer: number;
}

/**
 * Asks the shell to download the file that `download` names, and to save it where the person chose
 * (SHELL-125). Under the number of one that broke, it goes on where that stopped (SHELL-127). Resolves
 * once the file is saved, and rejects with a {@link DownloadFailure}. A refusal of a permission and of a
 * workspace that isn't found is answered as {@link send} says.
 */
export async function download({ request, place, size, transfer }: AskedDownload): Promise<void> {
  try {
    await invoke<void>('plugin:shell|download', { request, place, size, transfer });
  } catch (failure) {
    throw await endOf(request, failure);
  }
}

/** Asks the shell to have the system show the file that the download `transfer` saved in its folder (SHELL-131). */
export function showInFolder(transfer: number): Promise<void> {
  return invoke<void>('plugin:shell|show_in_folder', { transfer });
}

/**
 * Asks the shell to end the transfer that the window numbered `transfer`, where it is under way
 * (SHELL-116), and to drop what it keeps of a download that broke (SHELL-130).
 */
export function stopTransfer(transfer: number): Promise<void> {
  return invoke<void>('plugin:shell|stop_transfer', { transfer });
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
 * Asks the shell to put the public link of a file on the system's clipboard: the API's address, which
 * the window isn't told, with `content_url`, the path that an answer gave of a public file (SHELL-135).
 * Rejects with `not_copied` as {@link copy} does.
 */
export function copyPublicLink(contentUrl: string): Promise<void> {
  return invoke<void>('plugin:shell|copy_public_link', { file: contentUrl });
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

/** The words of the page that the browser shows once a provider has sent the person back, with their language. */
export interface BackPage {
  readonly language: string;
  readonly title: string;
  readonly line: string;
}

/** What a provider's page gave: the fields that each operation takes that goes through a provider. */
export type ProviderAnswer = ProviderLinkRequest;

/**
 * How the ask for a provider's page ends where it gives none, as SHELL-143, SHELL-144 and SHELL-146 say:
 * after the first three, the shell's log has a line of why.
 */
export type ProviderFailure =
  | 'unusable'
  | 'not_listening'
  | 'not_opened'
  | 'cancelled'
  | 'refused'
  | 'unanswered'
  | 'given_up';

/**
 * Asks the shell to open the page of the provider whose key is `provider` in the system's browser, and
 * to take what the provider sends back, after which the browser shows `page`, and the window comes to
 * the front. Resolves with what came, and rejects with a {@link ProviderFailure}. It ends the ask
 * before it that is under way.
 */
export function continueWith(provider: string, page: BackPage): Promise<ProviderAnswer> {
  return invoke<ProviderAnswer>('plugin:shell|continue_with', { provider, page });
}

/**
 * Asks the shell to open once more the page that {@link continueWith} opened, while it waits. Rejects
 * with `no_page` where none waits, and with `not_opened` where the system's opener doesn't take it, of
 * each of which the shell's log has a line (SHELL-145).
 */
export function openProviderAgain(): Promise<void> {
  return invoke<void>('plugin:shell|open_provider_again');
}

/** Asks the shell to give up the ask of {@link continueWith} that is under way, where one is (SHELL-143). */
export function giveUpProvider(): Promise<void> {
  return invoke<void>('plugin:shell|give_up_provider');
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

/** How far a transfer is: its number, and how many percent of its bytes went, or came, whole and rounded down. */
export interface TransferProgress {
  readonly transfer: number;
  readonly percent: number;
}

/**
 * Calls `handler` each time the shell says how far a transfer is (SHELL-113, SHELL-126), until the function
 * that the promise gives is called. Resolves once the window listens.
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
