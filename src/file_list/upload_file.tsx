// The upload of a file to the files of a list (`Dlg-08-Upload.dc.html`, `App-06-Files-states.dc.html`):
// the button that opens its dialog, and the dialog (FILE_LIST-012, FILE_LIST-013, FILE_LIST-016).

import { type ReactNode, useRef, useState } from 'react';
import { Button } from '../components';
import type { Visibility } from '../contract';
import { type ChosenFile, type LostFocus, UploadDialog, useGivesFocusOn, useLosesFocus } from '../shell';
import { say } from './words';

/**
 * Uploads the file `chosen` to the files of a list, for whom `visibility` says, gives the upload's
 * number, and calls `done` with the file of the answer.
 */
export type UploadFile<F> = (chosen: ChosenFile, visibility: Visibility, done: (file: F) => void) => number;

/** The upload of a file, as the page of the list draws it. */
interface Uploading {
  /** What a press of a button `Upload file` does, which takes the button, or `null` where the person may upload no file. */
  readonly ask: ((button: Element) => void) | null;
  /** The dialog, open or not, which the page draws. */
  readonly dialog: ReactNode;
}

/** What the page does of the uploads, and the words of the dialog that are its area's. */
interface Does<F> {
  /** The dialog's title, which names where the file goes. */
  readonly title: string;
  /** Who can download a private file there. */
  readonly privateLine: string;
  /** Takes the number of an upload that began. */
  readonly onBegun: (transfer: number) => void;
  /** Takes the file that an upload ended with. */
  readonly onUploaded: (file: F) => void;
  /** Gives focus to the list's first control, as the dialog closes whose button has gone. */
  readonly giveFocus: () => void;
}

/** The uploads that `upload` begins, or none where it is `null`, of which the page does what the second parameter says. */
export function useUploading<F>(
  upload: UploadFile<F> | null,
  { title, privateLine, onBegun, onUploaded, giveFocus }: Does<F>,
): Uploading {
  const [isOpen, setOpen] = useState(false);
  const opener = useRef<Element>(null);
  useGivesFocusOn(isOpen, opener, giveFocus);
  if (isOpen && upload === null) {
    // The dialog goes with the permission, and doesn't come back with it.
    setOpen(false);
  }
  const dialog = (
    <UploadDialog
      isOpen={isOpen}
      title={title}
      privateLine={privateLine}
      onClose={() => setOpen(false)}
      onUpload={(chosen, visibility) => {
        if (upload !== null) {
          onBegun(upload(chosen, visibility, onUploaded));
        }
      }}
    />
  );
  const ask = (button: Element): void => {
    opener.current = button;
    setOpen(true);
  };
  return { ask: upload === null ? null : ask, dialog };
}

/** What the button of the place with no file yet takes: what a press does, which takes the button, and what holds the focus that it takes with it. */
interface UploadFirstProps {
  readonly onPress: (button: Element) => void;
  readonly focus: LostFocus;
}

/** The button `Upload file` of the place where there is no file yet, which goes with the place as a file comes. */
export function UploadFirst({ onPress, focus }: UploadFirstProps) {
  return (
    <Button ref={useLosesFocus(focus)} variant="primary" size="sm" onPress={({ target }) => onPress(target)}>
      {say.uploadFile}
    </Button>
  );
}
