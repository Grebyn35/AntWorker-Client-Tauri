// The download of a file of a list (`App-05-Files.dc.html`, `App-06-Files-states.dc.html`): how far
// each file's is, which the window holds, and the button that begins, stops and resumes it
// (FILE_LIST-017).

import { type ReactNode, useCallback } from 'react';
import type { DownloadRequest, Frame } from '../contract';
import { type Download, DownloadButton, type LostFocus, useDownloads, useFileGone } from '../shell';
import { useFrames } from '../startup';
import { type FileFrames, idOf, type ListedFile } from './live';

/** The request of the bytes of the file whose ID is `id`. */
export type RequestOfBytes = (id: string) => DownloadRequest;

/** The downloads of the files of a list, as its page draws them. */
export interface Downloading {
  /** The download of a file, while it is under way or broke, or `null` where there is none. */
  readonly downloadOf: (file: ListedFile) => Download | null;
  /** The button of a file's download, or `null` where the person may download no file. */
  readonly buttonOf: (file: ListedFile) => ReactNode;
}

/** What the page does of the downloads. */
interface Does {
  /** Takes the ID of a file of which the API says that it is gone. */
  readonly onGone: (id: string) => void;
  /** Holds the focus that the button of a row took with it as the row went. */
  readonly focus: LostFocus;
}

/** The downloads of the files whose bytes `requestOf` asks for, or none where it is `null`, of which the page does what the second parameter says. */
export function useDownloading(requestOf: RequestOfBytes | null, { onGone, focus }: Does): Downloading {
  const { downloads, begin, resume, stop } = useDownloads(onGone);
  const downloadOf = ({ id }: ListedFile): Download | null => downloads.get(idOf(id)) ?? null;
  const buttonOf = (file: ListedFile): ReactNode => {
    const id = idOf(file.id);
    return requestOf === null ? null : (
      <DownloadButton
        name={file.name}
        download={downloadOf(file)}
        focus={focus}
        onDownload={() => begin(id, { request: requestOf(file.id), name: file.name, size: file.size_bytes })}
        onStop={() => stop(id)}
        onResume={() => resume(id)}
      />
    );
  };
  return { downloadOf, buttonOf };
}

/**
 * Has the downloads hear of each file that a frame named `deleted` says was deleted, by the ID that
 * `names` gives of it, whichever page shows, since one whose connection breaks then has no row on which
 * it says so (FILE_LIST-017, SHELL-138). `names` is the same function at each drawing.
 */
export function useDeletionsOfDownloads({ deleted, names }: Pick<FileFrames, 'deleted' | 'names'>): void {
  const fileGone = useFileGone();
  const heard = useCallback(
    (frame: Frame): void => {
      const id = names(frame);
      if (id !== null) {
        fileGone(idOf(id));
      }
    },
    [fileGone, names],
  );
  useFrames(deleted, heard);
}
