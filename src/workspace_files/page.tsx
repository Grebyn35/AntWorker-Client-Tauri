// The page Files of the open workspace: the list of the workspace's files, which `file_list` draws
// (`App-05-Files.dc.html`, `App-06-Files-states.dc.html`), with who added each.

import type { File } from '../contract';
import { type FileFrames, FilesPage, idOf, useDeletionsOfDownloads, useFileList } from '../file_list';
import type { Page } from '../navigation';
import { CellBar, PersonPicture, PicturesWithin, send, useUploads } from '../shell';
import { useCapabilities } from '../startup';
import { type SomeoneNamed, useMaySend, useOpenWorkspace, usePeople } from '../workspaces';
import { say } from './words';

/** The operations of a workspace's files. */
const FILES = 'GET /v1/workspaces/{workspace_id}/files';
const FILE = 'GET /v1/workspaces/{workspace_id}/files/{file_id}';
const CONTENT = 'GET /v1/workspaces/{workspace_id}/files/{file_id}/content';
const UPLOAD = 'POST /v1/workspaces/{workspace_id}/files';
const DELETE = 'DELETE /v1/workspaces/{workspace_id}/files/{file_id}';

/** The frame that says that a file was deleted, of whichever workspace, since a download goes on while another is open. */
const DELETIONS: Pick<FileFrames, 'deleted' | 'names'> = {
  deleted: 'file.deleted',
  names: (frame) => (frame.event === 'file.deleted' ? frame.data.file_id : null),
};

/** The ID of who added a file, or `null` where the file names nobody, as once their account was deleted. */
const uploaderOf = ({ uploader_id: id }: Pick<File, 'uploader_id'>): readonly (string | null)[] => [id];

/** Who added a file: their picture and their name, that they left, a bar while they are read, or nothing. */
function AddedBy({ uploader }: { readonly uploader: SomeoneNamed }) {
  switch (uploader) {
    case 'reading':
      return <CellBar width="w-[96px]" />;
    case 'no_member':
      return <span className="text-ink-2">{say.someoneWhoLeft}</span>;
    case 'unknown':
      return null;
    default:
      return (
        <span className="flex min-w-0 items-center gap-2.5">
          <PersonPicture name={uploader.name} avatar_url={uploader.avatar_url} />
          <span className="min-w-0 text-ink">{uploader.name}</span>
        </span>
      );
  }
}

/** The list of the files of the workspace `id`, which the frames that name one of them change (WORKSPACE_FILES-002, WORKSPACE_FILES-018). */
function useFiles(id: string) {
  const path = { workspace_id: id };
  return useFileList(
    {
      page: (query) => send({ operation: FILES, path, query }),
      file: (fileId) => send({ operation: FILE, path: { ...path, file_id: fileId } }),
    },
    {
      uploaded: 'file.uploaded',
      deleted: 'file.deleted',
      names: (frame) =>
        (frame.event === 'file.uploaded' || frame.event === 'file.deleted') &&
        idOf(frame.data.workspace_id) === idOf(id)
          ? frame.data.file_id
          : null,
    },
  );
}

/** The page Files of the workspace whose ID is `id` and whose name is `name`. */
function WorkspaceFiles({ id, name }: { readonly id: string; readonly name: string }) {
  const path = { workspace_id: id };
  const files = useFiles(id);
  const personOf = usePeople(id, files.rows, uploaderOf);
  const maySend = useMaySend();
  const { begin, ...uploads } = useUploads(`workspace_files ${idOf(id)}`);
  return (
    <FilesPage
      files={files}
      words={{
        title: say.files,
        loading: say.filesLoading,
        search: say.searchFiles,
        couldntLoad: say.couldntLoad,
        showUpHere: say.showUpHere,
        uploadTo: say.uploadTo(name),
        whoDownloads: say.onlyMembers(name),
        whatIsLost: say.deletedForEveryone(name),
      }}
      column={{
        title: say.addedBy,
        cell: ({ uploader_id: by }) => <AddedBy uploader={by === null ? 'no_member' : personOf(by)} />,
      }}
      uploads={uploads}
      uploadFile={
        maySend(UPLOAD)
          ? (chosen, visibility, done) =>
              begin({ operation: UPLOAD, path, query: { visibility } }, chosen, ({ body }) => done(body))
          : null
      }
      bytesOf={
        maySend(CONTENT) ? (fileId) => ({ operation: CONTENT, path: { ...path, file_id: fileId } }) : null
      }
      deleteFile={
        maySend(DELETE) ? (fileId) => send({ operation: DELETE, path: { ...path, file_id: fileId } }) : null
      }
    />
  );
}

/**
 * The page Files of the open workspace, for the window's frame's section `Workspace`, or `null`
 * where the deployment offers no files, where no workspace is open, or where its permissions don't
 * let the person read its files (WORKSPACE_FILES-001). The page of another workspace is another
 * page: its list, its search and the pictures that its rows show go as another workspace opens
 * (WORKSPACE_FILES-013, ARCH-13).
 */
export function useWorkspaceFilesPage(): Page | null {
  const read = useOpenWorkspace();
  const { features } = useCapabilities();
  const maySend = useMaySend();
  useDeletionsOfDownloads(DELETIONS);
  if (!features.files || read.state !== 'read' || read.open === null || !maySend(FILES)) {
    return null;
  }
  const { id, name } = read.open;
  return {
    key: 'workspace_files',
    icon: 'Folder',
    words: say.files,
    page: (
      <PicturesWithin key={id}>
        <WorkspaceFiles id={id} name={name} />
      </PicturesWithin>
    ),
  };
}
