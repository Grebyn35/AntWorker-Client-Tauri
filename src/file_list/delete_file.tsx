// The confirmation that deletes a file of a list, `Dlg-06-Confirmations.dc.html` (FILE_LIST-020 to
// FILE_LIST-022).

import { type ReactNode, useRef, useState } from 'react';
import { Confirmation, refusedAs, type SendFailure, useGivesFocusOn } from '../shell';
import { idOf, type ListedFile } from './live';
import { say } from './words';

/** Deletes the file whose ID is `id`. Rejects with a {@link SendFailure}. */
export type DeleteFile = (id: string) => Promise<unknown>;

/** A file whose deletion the person was asked to confirm, with what deletes it, and whether they still are. */
interface Asked {
  readonly file: ListedFile;
  readonly deleteFile: DeleteFile;
  readonly open: boolean;
}

/** The deletion of the files of a list, as its page draws it. */
export interface Deletion {
  /**
   * What asks the person to confirm the deletion of a file, by the menu that a button opened, or `null`
   * where they may delete none, or where the file's deletion was sent and hasn't failed, but while the
   * confirmation of that file is open (FILE_LIST-019).
   */
  readonly askOf: (file: ListedFile) => ((button: Element | null) => void) | null;
  /** The confirmation, open or not, which the page draws. */
  readonly dialog: ReactNode;
}

/** What the page does of a deletion, and the words of the confirmation that are its area's. */
interface Does {
  /** What is lost with a private file. */
  readonly privateLine: string;
  /** Takes a file that is gone, once its deletion was answered. */
  readonly onDeleted: (file: ListedFile) => void;
  /** Gives focus to the list's first control, as the confirmation closes of a file whose menu has gone. */
  readonly giveFocus: () => void;
}

/** The deletion of files by `deleteFile`, each after a confirmation, or of none where it is `null`, of which the page does what the second parameter says. */
export function useDeletion(
  deleteFile: DeleteFile | null,
  { privateLine, onDeleted, giveFocus }: Does,
): Deletion {
  const [asked, setAsked] = useState<Asked | null>(null);
  // The files, by their ID, whose deletion was sent and hasn't failed: under way, or done, since a file never comes back.
  const [sent, setSent] = useState<ReadonlySet<string>>(new Set());
  const isSent = ({ id }: ListedFile): boolean => sent.has(idOf(id));
  const hold = ({ id }: ListedFile, as: 'sent' | 'failed'): void =>
    setSent((before) => {
      const after = new Set(before);
      after[as === 'sent' ? 'add' : 'delete'](idOf(id));
      return after;
    });
  const opener = useRef<Element>(null);
  useGivesFocusOn(asked?.open === true, opener, giveFocus);
  const close = (): void => setAsked((asked) => asked && { ...asked, open: false });
  if (asked?.open === true && deleteFile === null) {
    // The confirmation goes with the permission, and doesn't come back with it.
    close();
  }
  /** Deletes the file that was asked about, and gives what follows once its confirmation has closed. */
  const deletes = async ({ file, deleteFile }: Asked): Promise<() => void> => {
    hold(file, 'sent');
    try {
      await deleteFile(file.id);
    } catch (failure) {
      // Where someone else deleted it meanwhile, what the person asked for holds.
      if (!refusedAs(failure as SendFailure, 'files.not_found')) {
        hold(file, 'failed');
        throw failure;
      }
    }
    return () => onDeleted(file);
  };
  const dialog =
    asked === null ? null : (
      <Confirmation
        // Each file has a confirmation of its own: that of a file that is gone works until its end.
        key={asked.file.id}
        isOpen={asked.open}
        onClose={(done) => {
          if (done) {
            // The button of the row's menu goes with the file, so it takes no focus back.
            opener.current = null;
          }
          close();
        }}
        icon="WarningTriangle"
        losesForGood
        title={say.deleteIt(asked.file.name)}
        line={asked.file.visibility === 'public' ? say.linkStopsWorking : privateLine}
        confirm={say.deleteFile}
        act={() => deletes(asked)}
        failedTitle={say.couldntDelete(asked.file.name)}
        // A toast stays past the page, and past the workspace whose file it was, so it names no file (ARCH-13).
        goneTitle={say.couldntDeleteTheFile}
      />
    );
  // The file of the confirmation that is open keeps its menu's button, for focus to go back to.
  const openOf = asked?.open === true ? idOf(asked.file.id) : null;
  const askOf: Deletion['askOf'] = (file) => {
    if (deleteFile === null || (isSent(file) && idOf(file.id) !== openOf)) {
      return null;
    }
    return (button) => {
      opener.current = button;
      setAsked({ file, deleteFile, open: true });
    };
  };
  return { askOf, dialog };
}
