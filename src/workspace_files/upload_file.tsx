// The upload of a file to the workspace (`Dlg-08-Upload.dc.html`, `App-06-Files-states.dc.html`,
// `POST /v1/workspaces/{workspace_id}/files`): the button that opens its dialog, the dialog, and the
// uploads to the workspace that the window holds (WORKSPACE_FILES-020 to WORKSPACE_FILES-024).

import { type ReactNode, useRef, useState } from 'react';
import { Button } from '../components';
import type { File } from '../contract';
import { type LostFocus, UploadDialog, useGivesFocusOn, useLosesFocus, useUploads } from '../shell';
import { useMaySend } from '../workspaces';
import { idOf } from './live';
import { say } from './words';

/** The operation that adds a file to a workspace's files. */
const UPLOAD = 'POST /v1/workspaces/{workspace_id}/files';

/** The workspace that the files go to. */
interface Workspace {
  readonly id: string;
  readonly name: string;
}

/** The uploads to a workspace, as its page draws them. */
interface Uploading extends Pick<ReturnType<typeof useUploads>, 'underWay' | 'refused' | 'dismiss'> {
  /** What a press of a button `Upload file` does, which takes the button, or `null` where the person may upload no file. */
  readonly ask: ((button: Element) => void) | null;
  /** The dialog, open or not, which the page draws. */
  readonly dialog: ReactNode;
}

/** What the page does of the uploads. */
interface Does {
  /** Takes the number of an upload that began. */
  readonly onBegun: (transfer: number) => void;
  /** Takes the file that an upload ended with. */
  readonly onUploaded: (file: File) => void;
  /** Gives focus to the list's first control, as the dialog closes whose button has gone. */
  readonly giveFocus: () => void;
}

/** The uploads to `workspace`, of which the page does what the second parameter says. */
export function useUploading({ id, name }: Workspace, { onBegun, onUploaded, giveFocus }: Does): Uploading {
  const { underWay, refused, begin, dismiss } = useUploads(`workspace_files ${idOf(id)}`);
  const mayUpload = useMaySend()(UPLOAD);
  const [isOpen, setOpen] = useState(false);
  const opener = useRef<Element>(null);
  useGivesFocusOn(isOpen, opener, giveFocus);
  if (isOpen && !mayUpload) {
    // The dialog goes with the permission, and doesn't come back with it.
    setOpen(false);
  }
  const dialog = (
    <UploadDialog
      isOpen={isOpen}
      title={say.uploadTo(name)}
      privateLine={say.onlyMembers(name)}
      onClose={() => setOpen(false)}
      onUpload={(chosen, visibility) => {
        const request = { operation: UPLOAD, path: { workspace_id: id }, query: { visibility } } as const;
        onBegun(begin(request, chosen, ({ body }) => onUploaded(body)));
      }}
    />
  );
  const ask = (button: Element): void => {
    opener.current = button;
    setOpen(true);
  };
  return { underWay, refused, dismiss, ask: mayUpload ? ask : null, dialog };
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
