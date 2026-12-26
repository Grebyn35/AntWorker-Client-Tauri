// The download of a file of the workspace (`App-05-Files.dc.html`, `App-06-Files-states.dc.html`,
// `GET /v1/workspaces/{workspace_id}/files/{file_id}/content`): how far each file's is, which the
// window holds, and the button that begins, stops and resumes it (WORKSPACE_FILES-025).

import type { ReactNode } from 'react';
import type { File } from '../contract';
import { type Download, DownloadButton, type LostFocus, useDownloads } from '../shell';
import { useMaySend } from '../workspaces';
import { idOf } from './live';

/** The operation that reads the bytes of a file. */
const CONTENT = 'GET /v1/workspaces/{workspace_id}/files/{file_id}/content';

/** The downloads of the files of a workspace, as its page draws them. */
export interface Downloading {
  /** The download of a file, while it is under way or broke, or `null` where there is none. */
  readonly downloadOf: (file: File) => Download | null;
  /** The button of a file's download, or `null` where the person may download no file. */
  readonly buttonOf: (file: File) => ReactNode;
}

/** What the page does of the downloads. */
interface Does {
  /** Takes the ID of a file of which the API says that it is gone. */
  readonly onGone: (id: string) => void;
  /** Holds the focus that the button of a row took with it as the row went. */
  readonly focus: LostFocus;
}

/** The downloads of the files of the workspace whose ID is `workspace`, of which the page does what the second parameter says. */
export function useDownloading(workspace: string, { onGone, focus }: Does): Downloading {
  const { downloads, begin, resume, stop } = useDownloads(onGone);
  const mayDownload = useMaySend()(CONTENT);
  const downloadOf = ({ id }: File): Download | null => downloads.get(idOf(id)) ?? null;
  const buttonOf = (file: File): ReactNode => {
    const id = idOf(file.id);
    const request = {
      operation: CONTENT,
      path: { workspace_id: workspace, file_id: file.id },
    } as const;
    return mayDownload ? (
      <DownloadButton
        name={file.name}
        download={downloadOf(file)}
        focus={focus}
        onDownload={() => begin(id, { request, name: file.name, size: file.size_bytes })}
        onStop={() => stop(id)}
        onResume={() => resume(id)}
      />
    ) : null;
  };
  return { downloadOf, buttonOf };
}
