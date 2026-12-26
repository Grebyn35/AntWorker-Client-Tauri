// The upload of a file to the workspace (`Dlg-08-Upload.dc.html`, `App-06-Files-states.dc.html`,
// `POST /v1/workspaces/{workspace_id}/files`): the button that opens its dialog, the dialog, and the
// uploads to the workspace that the window holds (WORKSPACE_FILES-020 to WORKSPACE_FILES-024).

import { type ReactNode, useRef, useState } from 'react';
import { Button } from '../components';
import type { File } from '../contract';
import { type LostFocus, UploadDialog, useLosesFocus, useUploads } from '../shell';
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
  /** What a press of `Upload file` does, or `null` where the person may upload no file. */
  readonly ask: (() => void) | null;
  /** The dialog, open or not, which the page draws. */
  readonly dialog: ReactNode;
}

/** What the page does of the uploads. */
interface Does {
  /** Takes the number of an upload that began. */
  readonly onBegun: (transfer: number) => void;
  /** Takes the file that an upload ended with. */
  readonly onUploaded: (file: File) => void;
}

/** The uploads to `workspace`, of which the page does what the second parameter says. */
export function useUploading({ id, name }: Workspace, { onBegun, onUploaded }: Does): Uploading {
  const { underWay, refused, begin, dismiss } = useUploads(`workspace_files ${idOf(id)}`);
  const mayUpload = useMaySend()(UPLOAD);
  const [asked, setAsked] = useState({ open: false, ask: 0 });
  const close = (): void => setAsked(({ ask }) => ({ open: false, ask }));
  if (asked.open && !mayUpload) {
    // The dialog goes with the permission, and doesn't come back with it.
    close();
  }
  const dialog = (
    <UploadDialog
      // Each ask draws a dialog of its own, also while the one before still fades out.
      key={asked.ask}
      isOpen={asked.open}
      title={say.uploadTo(name)}
      privateLine={say.onlyMembers(name)}
      onClose={close}
      onUpload={(chosen, visibility) => {
        const request = { operation: UPLOAD, path: { workspace_id: id }, query: { visibility } } as const;
        onBegun(begin(request, chosen, ({ body }) => onUploaded(body)));
      }}
    />
  );
  const ask = mayUpload ? () => setAsked(({ ask }) => ({ open: true, ask: ask + 1 })) : null;
  return { underWay, refused, dismiss, ask, dialog };
}

/** The button `Upload file` of the place where there is no file yet, which goes with the place as a file comes. */
export function UploadFirst({ onPress, focus }: { readonly onPress: () => void; readonly focus: LostFocus }) {
  const opened = useRef(false);
  const button = useLosesFocus(focus, opened);
  return (
    <Button
      ref={button}
      variant="primary"
      size="sm"
      onPress={() => {
        opened.current = true;
        onPress();
      }}
      onFocus={() => {
        opened.current = false;
      }}
    >
      {say.uploadFile}
    </Button>
  );
}
