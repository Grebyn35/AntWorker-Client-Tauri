// The `shell` area's part of the window: the bridge, through which the other areas send the
// operations of the contract, ask for the session, whether `startup` reconnects the stream and the
// version that runs, change what the person chose on this device, and take the shell's messages,
// and through which the window's composition file asks for the device's region and for what the
// person chose on this device, and gives the areas' answers to the general refusals that UI-06
// gives them; the window's logger, through which they write the log; the toasts, through which they
// show a failure, an action that is done, and something that happened to the person, that UI-05
// gives a toast, the line of a failure in a dialog, the confirmation before an action, the button that
// copies a value, and the note of what a screen couldn't read; what a form reads of a refusal; the
// section of a page, and those in which a person changes a name and a picture in place, with the changes that
// are under way; the frame, the form and the openings of a dialog, and whether a part of an area still
// shows; the read of one thing that an area holds, and the version of it that a change names; the reading of a list's pages, with the parts that every list draws
// alike, the rows of a list that frames change one by one, how they come and go, the menus of a row, the change
// that a person makes of its item, and the picture of a person; the focus of a button that goes from the page, which goes on to another element; what the
// shell holds and tells the window of by a message, as the window's code reads it; the update that
// is ready and the restart that installs it, which the window holds for every screen, with the
// toast where that fails; the column and the panel of the screens before the app, with the line
// under them that says an update is ready, and the panel of one that says that the window can't go
// on; the panel that takes the place of the screens once one threw; the pictures that the screens
// show, which the window holds by their path; the uploads and the downloads of files, which the window
// holds while its frame is drawn, with the dialog that begins an upload and what a list draws of them;
// the page of a provider in the system's browser, with what a screen draws while it waits for it; the wait
// of a button after a refusal of
// `request.rate_limited`, with its line; where a right-click shows a menu; and the keys of the
// window's zoom.
//
// This is the area's index file (ARCH-10).

import { keepMenusToText } from './context_menu';
import { recordUncaughtErrors, write } from './logger';
import { zoomByKeys } from './zoom';

export { answerWith } from './answers';
export { BeforeTheApp, FailedPanel, Panel } from './before_the_app';
export type {
  Choice,
  Chosen,
  ChosenFile,
  DownloadFailure,
  ProviderAnswer,
  ProviderFailure,
  SendFailure,
  SessionRead,
  Theme,
} from './bridge';
export {
  choose,
  chosen,
  onFeatureDisabled,
  onFrame,
  onReconnecting,
  onSessionEnded,
  onStepOwed,
  openTerms,
  reconnecting,
  region,
  send,
  sendAsIs,
  session,
  version,
} from './bridge';
export { CaughtScreens } from './caught_screens';
export { type Changes, useChanges } from './changes';
export { Confirmation } from './confirmation';
export { CopyButton } from './copy_button';
export {
  DialogForm,
  DialogFrame,
  DialogTitle,
  type Requests,
  useOpened,
  useRequests,
} from './dialog';
export type { Download } from './downloads';
export { useDrawn } from './drawn';
export { FailureLine, type LineFailure } from './failure_line';
export { FailureNote } from './failure_note';
export {
  type ListFocus,
  type LostFocus,
  useGivesFocusBack,
  useGivesFocusOn,
  useListFocus,
  useLosesFocus,
  useLostFocus,
  useTakesFocusBack,
} from './focus';
export { type HeldRead, type ReadState, useHeldRead } from './held_read';
export { type List, type ListPage, type ListShown, type ReadPage, useList } from './list';
export {
  CellBar,
  ChangingText,
  ListCard,
  ListFoot,
  ListRows,
  ListSearching,
  NoneMatch,
  NothingFound,
} from './list_parts';
export { type LiveKind, type LiveList, useAskedOf, useLiveList } from './live_rows';
export { write } from './logger';
export { NameSection } from './name_section';
export { PersonPicture } from './person_picture';
export { PictureSection } from './picture_section';
export { HeldPictures, PicturesWithin, usePicture } from './pictures';
export {
  InTheBrowser,
  OpenAgain,
  ProviderIcon,
  usableProviders,
  useProviderPage,
} from './provider';
export { namesField, refusedAs } from './refusals';
export { changeRow } from './row_change';
export { type RowAction, RowMenu, type RowMenuFocus, RowValue } from './row_menus';
export { type Moving, RowMoves, rowMotion } from './row_moves';
export { Section, SectionLine } from './section';
export { copyLink, Toasts, toastDone, toastFailed, toastFailure, toastNews } from './toasts';
export { listened, type Told, useToldOrAsked } from './told';
export { DownloadButton, FileName, RefusedUploads, UploadName } from './transfer_parts';
export { HeldTransfers, useDownloads, useFileGone, useUploads } from './transfers';
export { HeldUpdate, useUpdate } from './update';
export { UploadDialog } from './upload_dialog';
export type { Upload } from './uploads';
export { ifMatch } from './version';

export { useWait, WaitLine, waitAfter } from './wait';

/**
 * Starts the area in `page`: an error that nothing caught is a line of the log from here on, a
 * right-click shows the webview's menu on a field that takes text and on selected text alone
 * (SHELL-063), the keys of the zoom zoom the window (SHELL-077), and the log gets the line that
 * says that the window started.
 */
export function start(page: Window): void {
  recordUncaughtErrors(page);
  keepMenusToText(page);
  zoomByKeys(page);
  write('info', 'window.started', {});
}
