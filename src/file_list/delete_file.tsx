// The confirmation that deletes a file of a list, `Dlg-06-Confirmations.dc.html` (FILE_LIST-020 to
// FILE_LIST-022).

import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { AlertDialog, Button, Icons } from '../components';
import {
  FailureLine,
  type LineFailure,
  type SendFailure,
  toastFailure,
  useGivesFocusOn,
  useWait,
  WaitLine,
} from '../shell';
import type { ListedFile } from './live';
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
interface Deletion {
  /** Asks the person to confirm the deletion of a file, by the menu that a button opened, or `null` where they may delete none. */
  readonly ask: ((file: ListedFile, button: Element | null) => void) | null;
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
  const opener = useRef<Element>(null);
  useGivesFocusOn(asked?.open === true, opener, giveFocus);
  const close = (): void => setAsked((asked) => asked && { ...asked, open: false });
  if (asked?.open === true && deleteFile === null) {
    // The confirmation goes with the permission, and doesn't come back with it.
    close();
  }
  const dialog =
    asked === null ? null : (
      <Confirmation
        // Each file has a confirmation of its own: that of a file that is gone works until its end.
        key={asked.file.id}
        file={asked.file}
        privateLine={privateLine}
        deleteFile={asked.deleteFile}
        isOpen={asked.open}
        onClose={close}
        onDeleted={() => onDeleted(asked.file)}
      />
    );
  const ask =
    deleteFile &&
    ((file: ListedFile, button: Element | null): void => {
      opener.current = button;
      setAsked({ file, deleteFile, open: true });
    });
  return { ask, dialog };
}

/** What the confirmation takes. */
interface ConfirmationProps {
  readonly file: ListedFile;
  readonly privateLine: string;
  readonly deleteFile: DeleteFile;
  readonly isOpen: boolean;
  /** Closes the confirmation, as where the person backs out, or once the file is gone. */
  readonly onClose: () => void;
  /** Says that the file is gone. */
  readonly onDeleted: () => void;
}

/**
 * The confirmation of the deletion of `file`, which the person can't close while the API is asked, and
 * which stays open once it refuses. It may go meanwhile, with the page or with what the person may do.
 */
function Confirmation({ file, privateLine, deleteFile, isOpen, onClose, onDeleted }: ConfirmationProps) {
  // Held here, and not by the question, which goes as the confirmation closes: the person may ask about
  // the same file again before the API answers.
  const [working, setWorking] = useState(false);
  const [failure, setFailure] = useState<LineFailure | null>(null);
  const [until, waitOn] = useWait();
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      // The line of a failure went with the confirmation as it closed.
      setFailure(null);
    }
  }
  // Read as a button is pressed, and as the API answers.
  const open = useRef(false);
  useLayoutEffect(() => {
    open.current = isOpen;
    return () => {
      open.current = false;
    };
  }, [isOpen]);
  const deleted = (): void => {
    if (open.current) {
      onClose();
    }
    onDeleted();
  };
  const failed = (failure: SendFailure): void => {
    if (failure.kind === 'refusal' && failure.code === 'files.not_found') {
      // Someone else deleted it meanwhile, so what the person asked for holds.
      deleted();
      return;
    }
    setWorking(false);
    if (failure.kind === 'no_answer' || !open.current) {
      // A toast stays past the page, and past the workspace whose file it was, so it names no file (ARCH-13).
      toastFailure(say.couldntDeleteTheFile, failure);
    } else if (!waitOn(failure)) {
      setFailure(failure);
    }
  };
  const press = (): void => {
    if (!open.current) {
      // The confirmation fades out, closed by the person or gone with what they may do.
      return;
    }
    setWorking(true);
    setFailure(null);
    // Once the file is gone, the button goes on working as the confirmation fades out.
    deleteFile(file.id).then(deleted, failed);
  };
  return (
    <AlertDialog.Backdrop
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      isKeyboardDismissDisabled={working}
    >
      <AlertDialog.Container>
        <AlertDialog.Dialog>
          <Question
            file={file}
            privateLine={privateLine}
            working={working}
            failure={failure}
            until={until}
            onPress={press}
          />
        </AlertDialog.Dialog>
      </AlertDialog.Container>
    </AlertDialog.Backdrop>
  );
}

/** What the question takes: whether its request is under way, how the last one failed, and until when its button waits. */
interface QuestionProps extends Pick<ConfirmationProps, 'file' | 'privateLine'> {
  readonly working: boolean;
  readonly failure: LineFailure | null;
  readonly until: Date | null;
  readonly onPress: () => void;
}

/** What is asked: which file goes, what is lost with it, and the two buttons, with the line of a failure over them. */
function Question({ file, privateLine, working, failure, until, onPress }: QuestionProps) {
  return (
    <>
      <AlertDialog.Header>
        <AlertDialog.Icon status="danger">
          <Icons.WarningTriangle />
        </AlertDialog.Icon>
        <AlertDialog.Heading className="[overflow-wrap:anywhere]">
          {say.deleteIt(file.name)}
        </AlertDialog.Heading>
      </AlertDialog.Header>
      <AlertDialog.Body className="flex flex-col gap-4">
        <p className="type-body text-ink-2">
          {file.visibility === 'public' ? say.linkStopsWorking : privateLine}
        </p>
        {until === null ? null : <WaitLine until={until} words={say.tooManyTriesYouCan} />}
        {failure === null ? null : <FailureLine title={say.couldntDelete(file.name)} failure={failure} />}
      </AlertDialog.Body>
      <AlertDialog.Footer>
        <Button slot="close" variant="secondary" isDisabled={working} autoFocus>
          {say.cancel}
        </Button>
        <Button variant="danger" isPending={working} isWaiting={until !== null} onPress={onPress}>
          {say.deleteFile}
        </Button>
      </AlertDialog.Footer>
    </>
  );
}
