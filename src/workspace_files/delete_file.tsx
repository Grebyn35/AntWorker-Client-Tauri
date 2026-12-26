// The confirmation that deletes a file of the workspace, `Dlg-06-Confirmations.dc.html`,
// `DELETE /v1/workspaces/{workspace_id}/files/{file_id}` (WORKSPACE_FILES-015 to
// WORKSPACE_FILES-017).

import { type ReactNode, useRef, useState } from 'react';
import { AlertDialog, Button, Icons } from '../components';
import type { File } from '../contract';
import {
  FailureLine,
  type LineFailure,
  type SendFailure,
  send,
  toastFailure,
  useGivesFocusOn,
  useWait,
  WaitLine,
} from '../shell';
import { useMaySend } from '../workspaces';
import { say } from './words';

/** The operation that deletes a file of a workspace. */
const DELETE = 'DELETE /v1/workspaces/{workspace_id}/files/{file_id}';

/** The workspace whose file it is. */
interface Workspace {
  readonly id: string;
  readonly name: string;
}

/** A file whose deletion the person was asked to confirm, and whether they still are. */
interface Asked {
  readonly file: File;
  readonly open: boolean;
}

/** The deletion of the files of a workspace, as its page draws it. */
interface Deletion {
  /** Asks the person to confirm the deletion of a file, by the menu that a button opened, or `null` where they may delete none. */
  readonly ask: ((file: File, button: Element | null) => void) | null;
  /** The confirmation, open or not, which the page draws. */
  readonly dialog: ReactNode;
}

/** What the page does of a deletion. */
interface Does {
  /** Takes a file that is gone, as its confirmation closes. */
  readonly onDeleted: (file: File) => void;
  /** Gives focus to the list's first control, as the confirmation closes of a file whose menu has gone. */
  readonly giveFocus: () => void;
}

/** The deletion of the files of `workspace`, each after a confirmation, of which the page does what the second parameter says. */
export function useDeletion(workspace: Workspace, { onDeleted, giveFocus }: Does): Deletion {
  const [asked, setAsked] = useState<Asked | null>(null);
  const opener = useRef<Element>(null);
  useGivesFocusOn(asked?.open === true, opener, giveFocus);
  const mayDelete = useMaySend()(DELETE);
  const close = (): void => setAsked((asked) => asked && { ...asked, open: false });
  if (asked?.open === true && !mayDelete) {
    // The confirmation goes with the permission, and doesn't come back with it.
    close();
  }
  const dialog =
    asked === null ? null : (
      <DeleteFile
        // Each file has a confirmation of its own: that of a file that is gone works until its end.
        key={asked.file.id}
        workspace={workspace}
        file={asked.file}
        isOpen={asked.open}
        onClose={close}
        onDeleted={() => {
          close();
          onDeleted(asked.file);
        }}
      />
    );
  const ask = (file: File, button: Element | null): void => {
    opener.current = button;
    setAsked({ file, open: true });
  };
  return { ask: mayDelete ? ask : null, dialog };
}

/** What the confirmation takes. */
interface DeleteFileProps {
  readonly workspace: Workspace;
  readonly file: File;
  readonly isOpen: boolean;
  /** Closes the confirmation, as where the person backs out. */
  readonly onClose: () => void;
  /** Says that the file is gone. */
  readonly onDeleted: () => void;
}

/** The confirmation of the deletion of `file`, which stays open while the API is asked, and once it refuses. */
function DeleteFile({ workspace, file, isOpen, onClose, onDeleted }: DeleteFileProps) {
  const [working, setWorking] = useState(false);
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
            workspace={workspace}
            file={file}
            working={working}
            onWorking={setWorking}
            onDeleted={onDeleted}
          />
        </AlertDialog.Dialog>
      </AlertDialog.Container>
    </AlertDialog.Backdrop>
  );
}

/** What the question takes: whether its request is under way, which the confirmation's Esc reads, and what tells it so. */
interface QuestionProps extends Pick<DeleteFileProps, 'workspace' | 'file' | 'onDeleted'> {
  readonly working: boolean;
  readonly onWorking: (working: boolean) => void;
}

/** What is asked: which file goes, what is lost with it, and the two buttons, with the line of a failure over them. */
function Question({ workspace, file, working, onWorking, onDeleted }: QuestionProps) {
  const [failure, setFailure] = useState<LineFailure | null>(null);
  const [until, waitOn] = useWait();
  const title = say.couldntDelete(file.name);
  const failed = (failure: SendFailure): void => {
    if (failure.kind === 'refusal' && failure.code === 'files.not_found') {
      // Someone else deleted it meanwhile, so what the person asked for holds.
      onDeleted();
      return;
    }
    onWorking(false);
    if (failure.kind === 'no_answer') {
      toastFailure(title, failure);
    } else if (!waitOn(failure)) {
      setFailure(failure);
    }
  };
  const press = (): void => {
    onWorking(true);
    setFailure(null);
    // Once the file is gone, the button goes on working, so that it takes no press as the confirmation fades out.
    send({ operation: DELETE, path: { workspace_id: workspace.id, file_id: file.id } }).then(
      onDeleted,
      failed,
    );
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
          {file.visibility === 'public' ? say.linkStopsWorking : say.deletedForEveryone(workspace.name)}
        </p>
        {until === null ? null : <WaitLine until={until} words={say.tooManyTriesYouCan} />}
        {failure === null ? null : <FailureLine title={title} failure={failure} />}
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
