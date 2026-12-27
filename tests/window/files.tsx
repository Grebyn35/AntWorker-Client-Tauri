// What the window tests of `workspace_files` share (TEST-07): the operations that read a workspace's
// files, one of them and a member, and that upload and delete a file, four files of Acme and one that is
// uploaded after them, the workspace Acme whose person may read, upload and delete its files, the page
// Files drawn, by `workspace_page.tsx`, on a stand-in whose reads of the list the test gives, and the
// frames that name a file. How a test reads and drives the list is `file_list.tsx`'s.

import type { File, Frame, WorkspaceItem } from '../../src/contract';
import { useWorkspaceFilesPage } from '../../src/workspace_files';
import { filesShown, SECOND, WITH_FILES } from './file_list';
import { ADAM, MEMBER, memberRead, OLIVIA } from './members';
import type { Reply, StandInShell } from './shell';
import { USER } from './start';
import { wordsIn } from './table';
import { type PageOfAnArea, pageDrawnFor, type Whose } from './workspace_page';
import { ACME, FILES, filesPage, filesRead, MIA } from './workspaces';

export { ADAM, MEMBER, memberFrame, memberRead, NO_SUCH, OLIVIA, readOf as readOfMember } from './members';
export { FILES, filesRead, MIA } from './workspaces';

/** The operation that reads one file of a workspace. */
export const FILE = 'GET /v1/workspaces/{workspace_id}/files/{file_id}';

/** The operation that deletes a file of a workspace. */
export const DELETE_FILE = 'DELETE /v1/workspaces/{workspace_id}/files/{file_id}';

/** The operation that uploads a file to a workspace. */
export const UPLOAD_FILE = 'POST /v1/workspaces/{workspace_id}/files';

/** Acme, whose person may read its files and its members, and upload and delete files. */
export const ACME_WITH_FILES: WorkspaceItem = {
  ...ACME,
  permissions: [...ACME.permissions, 'files.read', 'files.upload', 'files.delete'],
};

/** Acme, whose person is a member, who may read its files and its members and upload files, and delete no file. */
export const ACME_AS_A_MEMBER: WorkspaceItem = {
  ...ACME,
  role: 'member',
  permissions: [...ACME.permissions, 'files.read', 'files.upload'],
};

/** Olivia's private report, uploaded last, as the copy of the contract documents a file of a workspace. */
export const REPORT: File = {
  id: '3f2e1d0c-9b8a-4765-8432-1f0e9d8c7b6a',
  workspace_id: ACME.id,
  name: 'Q3 report.pdf',
  media_type: 'application/pdf',
  size_bytes: 1_200_000,
  visibility: 'private',
  content_url: '/v1/workspaces/w/files/f/content?expires=1',
  content_url_expires_at: '2026-12-25T11:00:00Z',
  created_at: '2026-12-02T10:00:00Z',
  uploader_id: USER,
};

/** Adam's public logo. */
export const LOGO: File = {
  ...REPORT,
  id: '6a5b4c3d-2e1f-4098-a7b6-c5d4e3f2a1b0',
  name: 'logo.png',
  media_type: 'image/png',
  size_bytes: 48_000,
  visibility: 'public',
  content_url: '/v1/public/workspace-files/6a5b4c3d-2e1f-4098-a7b6-c5d4e3f2a1b0',
  content_url_expires_at: null,
  created_at: '2026-11-28T10:00:00Z',
  uploader_id: ADAM.user_id,
};

/** Mia's notes. */
export const NOTES: File = {
  ...REPORT,
  id: '9d8c7b6a-5f4e-4d3c-8b2a-190807f6e5d4',
  name: 'notes.txt',
  media_type: 'text/plain',
  size_bytes: 2_000,
  created_at: '2026-11-20T10:00:00Z',
  uploader_id: MIA.user_id,
};

/** The handbook of someone whose account was deleted. */
export const HANDBOOK: File = {
  ...REPORT,
  id: 'c1d2e3f4-a5b6-4c7d-8e9f-0a1b2c3d4e5f',
  name: 'handbook.pdf',
  size_bytes: 3_400_000,
  created_at: '2026-06-14T10:00:00Z',
  uploader_id: null,
};

/** Olivia's plan, which no list holds until it is uploaded, after the report. */
export const PLAN: File = {
  ...REPORT,
  id: 'e5f60718-293a-4b4c-9d5e-6f708192a3b4',
  name: 'plan.pdf',
  size_bytes: 210_000,
  created_at: '2026-12-22T10:00:00Z',
};

/** The read of a page of the files of the workspace `workspace`, Acme where none is given, with `asked` in its query. */
export function filesAsked(
  asked: { readonly search?: string; readonly cursor?: string } = {},
  workspace: string = ACME.id,
) {
  return { operation: FILES, path: { workspace_id: workspace }, query: { limit: 50, ...asked } };
}

/** The page Files, by its list, on a stand-in that answers each read of a member with Olivia. */
const FILES_PAGE: PageOfAnArea = {
  usePage: useWorkspaceFilesPage,
  list: FILES,
  prepare: (shell) => shell.replies(MEMBER, memberRead(OLIVIA)),
};

/**
 * Draws the page Files of `whose` workspace, for `whose` session, as `pageDrawnFor` of
 * `workspace_page.tsx` draws it: of {@link ACME_WITH_FILES}, in a deployment that offers files, where
 * `whose` says no other.
 */
export function filesDrawnFor(whose: Whose, ...replies: Reply[]): Promise<StandInShell> {
  return pageDrawnFor(
    FILES_PAGE,
    { workspace: ACME_WITH_FILES, capabilities: WITH_FILES, ...whose },
    ...replies,
  );
}

/** Draws the page Files of Acme, as {@link filesDrawnFor} does, for Olivia. */
export function filesDrawn(...replies: Reply[]): Promise<StandInShell> {
  return filesDrawnFor({}, ...replies);
}

/**
 * Draws the page Files of Acme, as {@link filesDrawn} does, whose first read answers `first`, with
 * no next page, and whose reads after it give `replies`, in turn, once it shows a row of each of
 * `first`.
 */
export async function filesOf(first: readonly File[], ...replies: Reply[]): Promise<StandInShell> {
  const shell = await filesDrawn(filesRead(...first), ...replies);
  await filesShown(first.length);
  return shell;
}

/** Draws the list of the report and the logo, as {@link filesOf} does, whose reads after the first give `replies`, in turn. */
export function filesOfTwo(...replies: Reply[]): Promise<StandInShell> {
  return filesOf([REPORT, LOGO], ...replies);
}

/**
 * Draws the page Files of Acme, as {@link filesOf} does, where the first read's answer holds the
 * cursor of the next page, {@link SECOND}.
 */
export async function filesWithNextPage(first: readonly File[], ...replies: Reply[]): Promise<StandInShell> {
  const shell = await filesDrawn(filesPage(SECOND, ...first), ...replies);
  await filesShown(first.length);
  return shell;
}

/** What the column `Added by` says in each row that shows now, in their order. */
export function uploadersNow(): (string | undefined)[] {
  return wordsIn('Files').map(([, , uploader]) => uploader);
}

/** The request of `operation` of `file` of Acme, as the stand-in takes it. */
export function askedOf(operation: typeof FILE | typeof DELETE_FILE, { id }: File) {
  return { operation, path: { workspace_id: ACME.id, file_id: id } };
}

/** The ID of each frame of an event that the tests give. */
const FRAME_ID = '4b5c6d7e-8f90-4a1b-8c2d-3e4f5a6b7c8d';

/** The frame `event` that names `file` in the workspace `workspace`, Acme where none is given. */
export function fileFrame(
  event: 'file.uploaded' | 'file.deleted',
  { id }: Pick<File, 'id'>,
  workspace: string = ACME.id,
): Frame {
  return { event, id: FRAME_ID, data: { workspace_id: workspace, file_id: id }, trace_id: null };
}
