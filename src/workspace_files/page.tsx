// The page Files of the open workspace: its title, the search, and the list of the workspace's
// files, a page at a time (`App-05-Files.dc.html`, `App-06-Files-states.dc.html`), which follows the
// frames of the stream.

import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { Button, EmptyState, Icons, SearchField, Skeleton, Table } from '../components';
import type { File } from '../contract';
import type { Page } from '../navigation';
import {
  FailureNote,
  type List,
  ListCard,
  type ListFocus,
  ListFoot,
  ListSearching,
  type ListShown,
  type LostFocus,
  type Moving,
  NoneMatch,
  PicturesWithin,
  RefusedUploads,
  toastDone,
  type Upload,
  useList,
  useListFocus,
  useLostFocus,
} from '../shell';
import { useCapabilities, useFrames } from '../startup';
import { useMaySend, useOpenWorkspace } from '../workspaces';
import { useDeletion } from './delete_file';
import { type Downloading, useDeletionsOfDownloads, useDownloading } from './download_file';
import { type Asks, FILES, idOf, Live } from './live';
import { Bars, Rows } from './table';
import { UploadFirst, useUploading } from './upload_file';
import { useUploaders } from './uploaders';
import { say } from './words';

/** What the list is asked for as the page shows: every file. */
const EVERY_FILE: Asks = { search: '' };

/** The files of a list that shows none. */
const NONE: readonly File[] = [];

/** What the page holds of the files: the list, how each row that moves does, and what takes a file off it and onto it. */
interface Files {
  readonly list: List<File, Asks>;
  readonly moving: Moving;
  /** What takes the ID of a file that is gone, in small letters. */
  readonly deleted: (id: string) => void;
  /** What takes the number of an upload of the person's that began. */
  readonly uploading: (transfer: number) => void;
  /** What takes the file that an upload of the person's ended with. */
  readonly uploaded: (file: File) => void;
}

/**
 * The list of the files of `workspace`, whose pages it reads as it is drawn, and which the frames of
 * the stream change as they arrive (ARCH-13, WORKSPACE_FILES-008 to WORKSPACE_FILES-012).
 */
function useFiles(workspace: string): Files {
  const [moving, draw] = useState<Moving>(new Map());
  const [live] = useState(() => new Live(workspace, draw));
  const list = useList(live.readPage, EVERY_FILE, ({ id }) => idOf(id));
  const { change, follow, now } = list;
  // Attached in the commit that draws the page, as its frames are asked for.
  useLayoutEffect(() => live.attach({ change, follow, now }), [live, change, follow, now]);
  useFrames('file.uploaded', live.frame);
  useFrames('file.deleted', live.frame);
  useFrames('stream.opened', live.frame);
  const { deleted, uploading, uploadedHere: uploaded } = live;
  return { list, moving, deleted, uploading, uploaded };
}

/** The bars of the search field and of the table, while the list's place shows bars (SHELL-092, WORKSPACE_FILES-004). */
function LoadingBars() {
  return (
    <>
      <Skeleton animationType="none" className="h-9 w-[280px] rounded-control" />
      <Bars />
    </>
  );
}

/**
 * What stands in the list's place where the workspace has no file (`App-06-Files-states.dc.html`,
 * WORKSPACE_FILES-007), over `children`, the button that uploads the first, where the person may.
 */
function NoFilesYet({ children }: { readonly children: ReactNode }) {
  return (
    <EmptyState>
      <span className="mb-2 inline-flex size-10 items-center justify-center rounded-card bg-inset text-ink-2 shadow-hairline">
        <Icons.Folder />
      </span>
      <span role="status" className="flex flex-col items-center gap-1">
        <span className="type-label-strong text-ink">{say.noFilesYet}</span>
        <span>{say.showUpHere}</span>
      </span>
      {children}
    </EmptyState>
  );
}

/** What the list's place shows but the bars: the note or the rows. */
type ShownOnceRead = Exclude<ListShown<File, Asks>, { readonly kind: 'bars' }>;

/** What stands in the list's place once the first page was read: what it takes. */
interface PlaceProps {
  readonly uploaderOf: ReturnType<typeof useUploaders>;
  readonly list: List<File, Asks>;
  readonly shown: ShownOnceRead;
  readonly moving: Moving;
  readonly uploads: readonly Upload[];
  readonly downloading: Downloading;
  readonly clearSearch: () => void;
  readonly onUpload: ((button: Element) => void) | null;
  readonly onDelete: ((file: File, button: Element | null) => void) | null;
  readonly giveFocus: () => void;
  readonly focus: ListFocus;
  readonly rowFocus: LostFocus;
}

/** What the note that stands in the list's place takes ({@link noteOf}). */
type NoteProps = Pick<
  PlaceProps,
  'list' | 'shown' | 'uploads' | 'clearSearch' | 'onUpload' | 'focus' | 'rowFocus'
>;

/**
 * The note in the place of `list`, which shows `shown`, or none, where the table shows alone: that the
 * first page's read failed (WORKSPACE_FILES-004), that the search finds no file, or that there is
 * none, but while one is on its way (WORKSPACE_FILES-007).
 */
function noteOf({ list, shown, uploads, clearSearch, onUpload, focus, rowFocus }: NoteProps): ReactNode {
  if (shown.kind === 'failed') {
    return (
      <ListCard>
        <FailureNote
          title={say.couldntLoad}
          failure={shown.failure}
          onTryAgain={list.again}
          focus={focus.note}
        />
      </ListCard>
    );
  }
  const { rows, next_cursor, asks } = shown;
  if (rows.length > 0 || next_cursor !== null) {
    return null;
  }
  if (asks.search !== '') {
    return (
      <ListCard>
        <NoneMatch title={say.noneMatch(asks.search)} onClear={clearSearch} />
      </ListCard>
    );
  }
  return uploads.length > 0 ? null : (
    <ListCard>
      <NoFilesYet>
        {onUpload === null ? null : (
          <span className="mt-3 flex">
            <UploadFirst onPress={onUpload} focus={rowFocus} />
          </span>
        )}
      </NoFilesYet>
    </ListCard>
  );
}

/**
 * What stands in the place of the list: the table, of the uploads that are under way and of the
 * files, over its foot (WORKSPACE_FILES-002, WORKSPACE_FILES-005, WORKSPACE_FILES-021), but where a
 * note ({@link noteOf}) has nothing to stand under, the note alone.
 */
function Place({ uploaderOf, moving, downloading, onDelete, giveFocus, ...of }: PlaceProps) {
  const { list, shown, uploads, focus, rowFocus } = of;
  const read = shown.kind === 'rows' ? shown : null;
  const files = read?.rows ?? NONE;
  const note = noteOf(of);
  const foot = (
    <Table.Footer className="justify-center">
      <ListFoot list={list} focus={focus.foot} />
    </Table.Footer>
  );
  return (
    <>
      {note !== null && uploads.length === 0 ? null : (
        <Rows
          uploads={uploads}
          files={files}
          downloading={downloading}
          uploaderOf={uploaderOf}
          moving={moving}
          added={read?.added ?? null}
          addedRow={focus.addedRow}
          onDelete={onDelete}
          giveFocus={giveFocus}
          focus={rowFocus}
          foot={(read?.next_cursor ?? null) === null ? undefined : foot}
        />
      )}
      {note}
    </>
  );
}

/** The page's title, beside `children`. */
function Title({ children }: { readonly children?: ReactNode }) {
  return (
    <header className="flex min-h-9 items-center justify-between gap-4">
      <h1 className="type-title m-0">{say.files}</h1>
      {children}
    </header>
  );
}

/**
 * The page Files of the workspace whose ID is `id` and whose name is `name`: its title, over the
 * search field and the list of the workspace's files, which it reads as it is drawn. While the
 * list's place shows bars (SHELL-092), bars stand in the place of all but the title, so that nothing
 * on the page can be pressed (UI-08), and what takes their place fades in.
 */
function WorkspaceFiles(workspace: { readonly id: string; readonly name: string }) {
  const { list, moving, ...files } = useFiles(workspace.id);
  const [words, setWords] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const focus = useListFocus(field);
  const giveFocus = (): void => field.current?.focus();
  const rowFocus = useLostFocus(giveFocus);
  const uploading = useUploading(workspace, {
    onBegun: files.uploading,
    onUploaded: files.uploaded,
    giveFocus,
  });
  const downloading = useDownloading(workspace.id, { onGone: files.deleted, focus: rowFocus });
  const deletion = useDeletion(workspace, {
    onDeleted: (file) => {
      if (field.current !== null) {
        // The row whose menu opened the confirmation goes, so its button may not take focus back.
        rowFocus.lose(field.current);
      }
      files.deleted(idOf(file.id));
      toastDone(say.fileDeleted);
    },
    giveFocus,
  });
  const searchFor = (next: string): void => {
    setWords(next);
    list.search(next);
  };
  const clearSearch = (): void => {
    searchFor('');
    // The button that clears goes with what it stood in, so focus goes to the list's first control.
    giveFocus();
  };
  const { shown } = list;
  // Held here, and not in the list's place, which goes while its bars show.
  const uploaderOf = useUploaders(workspace.id, shown.kind === 'rows' ? shown.rows : NONE);
  if (shown.kind === 'bars') {
    return (
      <>
        <Title />
        <LoadingBars />
      </>
    );
  }
  return (
    <>
      <Title>
        {/* Fades in with the page's content, and not where the permission comes later. */}
        <span className="motion-fade-in flex">
          {uploading.ask === null ? null : (
            <Button variant="primary" onPress={({ target }) => uploading.ask?.(target)}>
              {say.uploadFile}
            </Button>
          )}
        </span>
      </Title>
      <div className="motion-fade-in flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-3">
          <SearchField aria-label={say.searchFiles} value={words} onChange={searchFor} className="w-[280px]">
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input ref={field} placeholder={say.searchFiles} />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
          <ListSearching searching={list.searching} />
        </div>
        <RefusedUploads refused={uploading.refused} onDismiss={uploading.dismiss} focus={rowFocus} />
        <Place
          uploaderOf={uploaderOf}
          list={list}
          shown={shown}
          moving={moving}
          uploads={uploading.underWay}
          downloading={downloading}
          clearSearch={clearSearch}
          onUpload={uploading.ask}
          onDelete={deletion.ask}
          giveFocus={giveFocus}
          focus={focus}
          rowFocus={rowFocus}
        />
      </div>
      {uploading.dialog}
      {deletion.dialog}
    </>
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
  useDeletionsOfDownloads();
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
