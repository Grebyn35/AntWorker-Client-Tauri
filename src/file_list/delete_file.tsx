// The confirmation that deletes a file of a list, `Dlg-06-Confirmations.dc.html` (FILE_LIST-020 to
// FILE_LIST-022).

import { type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from 'react';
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
  const dialog =
    asked === null ? null : (
      <Confirmation
        // Each file has a confirmation of its own: that of a file that is gone works until its end.
        key={asked.file.id}
        file={asked.file}
        privateLine={privateLine}
        deleteFile={asked.deleteFile}
        isOpen={asked.open}
        working={isSent(asked.file)}
        onClose={close}
        onSent={() => hold(asked.file, 'sent')}
        onFailed={() => hold(asked.file, 'failed')}
        onGone={() => {
          // The button of the row's menu goes with the file, so it takes no focus back.
          opener.current = null;
          close();
        }}
        onDeleted={() => onDeleted(asked.file)}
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

/** What the confirmation takes. */
interface ConfirmationProps {
  readonly file: ListedFile;
  readonly privateLine: string;
  readonly deleteFile: DeleteFile;
  readonly isOpen: boolean;
  /** Whether the deletion of the file is under way, or done. */
  readonly working: boolean;
  /** Closes the confirmation, as where the person backs out. */
  readonly onClose: () => void;
  /** Says that the deletion was sent. */
  readonly onSent: () => void;
  /** Says that the deletion failed: it may be sent again. */
  readonly onFailed: () => void;
  /** Closes the confirmation of a file that is gone. */
  readonly onGone: () => void;
  /** Says that the file is gone. */
  readonly onDeleted: () => void;
}

/**
 * The confirmation of the deletion of `file`, which the person can't close while the API is asked, and
 * which stays open where the deletion fails. It may go meanwhile, with the page or with what the person
 * may do.
 */
function Confirmation({ isOpen, onClose, ...question }: ConfirmationProps) {
  // Read as a button is pressed, and as the API answers.
  const open = useRef(false);
  useLayoutEffect(() => {
    open.current = isOpen;
    return () => {
      open.current = false;
    };
  }, [isOpen]);
  return (
    <AlertDialog.Backdrop
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      isKeyboardDismissDisabled={question.working}
    >
      <AlertDialog.Container>
        <AlertDialog.Dialog>
          <Question {...question} open={open} />
        </AlertDialog.Dialog>
      </AlertDialog.Container>
    </AlertDialog.Backdrop>
  );
}

/** What the question takes: what the confirmation does, but whether the confirmation is open as something that it reads at any time. */
interface QuestionProps extends Omit<ConfirmationProps, 'isOpen' | 'onClose'> {
  readonly open: RefObject<boolean>;
}

/** What is asked: which file goes, what is lost with it, and the two buttons, with the line of a failure over them. */
function Question({ file, privateLine, deleteFile, working, open, ...says }: QuestionProps) {
  const [failure, setFailure] = useState<LineFailure | null>(null);
  const [until, waitOn] = useWait();
  const deleted = (): void => {
    if (open.current) {
      says.onGone();
    }
    says.onDeleted();
  };
  const failed = (failure: SendFailure): void => {
    if (failure.kind === 'refusal' && failure.code === 'files.not_found') {
      // Someone else deleted it meanwhile, so what the person asked for holds.
      deleted();
      return;
    }
    says.onFailed();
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
    says.onSent();
    setFailure(null);
    deleteFile(file.id).then(deleted, failed);
  };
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
        <Button variant="danger" isPending={working} isWaiting={until !== null} onPress={press}>
          {say.deleteFile}
        </Button>
      </AlertDialog.Footer>
    </>
  );
}
