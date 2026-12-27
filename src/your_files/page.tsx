// The page Your files of the account: the list of the person's own files, which `file_list` draws
// (`Acct-07-Your-files.dc.html`, `Acct-08-Your-files-states.dc.html`).

import type { UserFile } from '../contract';
import {
  type FileFrames,
  type FileReads,
  FilesPage,
  type FilesWords,
  useDeletionsOfDownloads,
  useFileList,
} from '../file_list';
import type { Page } from '../navigation';
import { send, useUploads } from '../shell';
import { useCapabilities } from '../startup';
import { say } from './words';

/** The operations of a person's own files. */
const FILES = 'GET /v1/users/me/files';
const FILE = 'GET /v1/users/me/files/{file_id}';
const CONTENT = 'GET /v1/users/me/files/{file_id}/content';
const UPLOAD = 'POST /v1/users/me/files';
const DELETE = 'DELETE /v1/users/me/files/{file_id}';

/** The words of the list that are the area's. */
const WORDS: FilesWords = {
  title: say.yourFiles,
  loading: say.yourFilesLoading,
  search: say.searchYourFiles,
  couldntLoad: say.couldntLoad,
  showUpHere: say.belongToYou,
  uploadTo: say.uploadToYourFiles,
  whoDownloads: say.onlyYou,
  whatIsLost: say.deletedFromYourFiles,
};

/** How the area reads the person's own files. */
const READS: FileReads<UserFile> = {
  page: (query) => send({ operation: FILES, query }),
  file: (fileId) => send({ operation: FILE, path: { file_id: fileId } }),
};

/** The frames that name one of them, each of which is of the person's own. */
const FRAMES: FileFrames = {
  uploaded: 'user_file.uploaded',
  deleted: 'user_file.deleted',
  names: (frame) =>
    frame.event === 'user_file.uploaded' || frame.event === 'user_file.deleted' ? frame.data.file_id : null,
};

/** The page Your files. */
function YourFiles() {
  const files = useFileList(READS, FRAMES);
  const { begin, ...uploads } = useUploads('your_files');
  return (
    <FilesPage
      files={files}
      words={WORDS}
      column={null}
      uploads={uploads}
      uploadFile={(chosen, visibility, done) =>
        begin({ operation: UPLOAD, query: { visibility } }, chosen, ({ body }) => done(body))
      }
      bytesOf={(fileId) => ({ operation: CONTENT, path: { file_id: fileId } })}
      deleteFile={(fileId) => send({ operation: DELETE, path: { file_id: fileId } })}
    />
  );
}

/**
 * The page Your files, for the window's frame's section `Account`, or `null` where the deployment
 * offers no files (YOUR_FILES-001).
 */
export function useYourFilesPage(): Page | null {
  const { features } = useCapabilities();
  useDeletionsOfDownloads(FRAMES);
  return features.files
    ? { key: 'your_files', icon: 'Folder', words: say.yourFiles, page: <YourFiles /> }
    : null;
}
