// The download of a file of the workspace (`App-05-Files.dc.html`, `App-06-Files-states.dc.html`,
// `GET /v1/workspaces/{workspace_id}/files/{file_id}/content`): how far each file's is, which the
// window holds, and the button that begins, stops and resumes it (WORKSPACE_FILES-025).

import type { ReactNode } from 'react';
import type { File } from '../contract';
import { type Download, DownloadButton, useDownloads } from '../shell';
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

/** The downloads of the files of the workspace whose ID is `workspace`. `onGone` takes a file of which the API says that it is gone. */
export function useDownloading(workspace: string, onGone: (file: File) => void): Downloading {
  const { downloads, begin, resume, stop } = useDownloads();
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
        onDownload={() =>
          begin(id, { request, name: file.name, size: file.size_bytes, onGone: () => onGone(file) })
        }
        onStop={() => stop(id)}
        onResume={() => resume(id)}
      />
    ) : null;
  };
  return { downloadOf, buttonOf };
}
