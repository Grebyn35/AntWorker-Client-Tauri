// The page Files of the open workspace: its title, the search, and the list of the workspace's
// files, a page at a time (`App-05-Files.dc.html`, `App-06-Files-states.dc.html`), which follows the
// frames of the stream.

import { useLayoutEffect, useRef, useState } from 'react';
import { EmptyState, Icons, SearchField, Skeleton, Table } from '../components';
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
  toastDone,
  useList,
  useListFocus,
  useLostFocus,
} from '../shell';
import { useCapabilities, useFrames } from '../startup';
import { useMaySend, useOpenWorkspace } from '../workspaces';
import { DELETE, DeleteFile } from './delete_file';
import { type Asks, FILES, idOf, Live } from './live';
import { Bars, Rows } from './table';
import { useUploaders } from './uploaders';
import { say } from './words';

/** What the list is asked for as the page shows: every file. */
const EVERY_FILE: Asks = { search: '' };

/** The files of a list that shows none. */
const NONE: readonly File[] = [];

/** What the page holds of the files: the list, how each row that moves does, and what takes a file off it. */
interface Files {
  readonly list: List<File, Asks>;
  readonly moving: Moving;
  readonly deleted: (file: File) => void;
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
  return { list, moving, deleted: ({ id }) => live.deleted(idOf(id)) };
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

/** What stands in the list's place where the workspace has no file (`App-06-Files-states.dc.html`, WORKSPACE_FILES-007). */
function NoFilesYet() {
  return (
    <EmptyState>
      <span className="mb-2 inline-flex size-10 items-center justify-center rounded-card bg-inset text-ink-2 shadow-hairline">
        <Icons.Folder />
      </span>
      <span role="status" className="flex flex-col items-center gap-1">
        <span className="type-label-strong text-ink">{say.noFilesYet}</span>
        <span>{say.showUpHere}</span>
      </span>
    </EmptyState>
  );
}

/** What the list's place shows but the bars: the note or the rows. */
type ShownOnceRead = Exclude<ListShown<File, Asks>, { readonly kind: 'bars' }>;

/** What stands in the list's place once the first page was read: what it takes. */
interface PlaceProps {
  readonly workspace: string;
  readonly list: List<File, Asks>;
  readonly shown: ShownOnceRead;
  readonly moving: Moving;
  readonly clearSearch: () => void;
  readonly onDelete: ((file: File) => void) | null;
  readonly focus: ListFocus;
  readonly rowFocus: LostFocus;
}

/**
 * What stands in the place of `list`, which shows `shown`: the note where the first page's read failed
 * (WORKSPACE_FILES-004), what says that there is no file, or none that the search finds
 * (WORKSPACE_FILES-007), or the table, over its foot (WORKSPACE_FILES-002, WORKSPACE_FILES-005).
 */
function Place({ workspace, list, shown, moving, clearSearch, onDelete, focus, rowFocus }: PlaceProps) {
  const files = shown.kind === 'rows' ? shown.rows : NONE;
  const uploaderOf = useUploaders(workspace, files);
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
  const { next_cursor, asks, added } = shown;
  if (files.length === 0 && next_cursor === null) {
    return (
      <ListCard>
        {asks.search === '' ? (
          <NoFilesYet />
        ) : (
          <NoneMatch title={say.noneMatch(asks.search)} onClear={clearSearch} />
        )}
      </ListCard>
    );
  }
  const foot = (
    <Table.Footer className="justify-center">
      <ListFoot list={list} focus={focus.foot} />
    </Table.Footer>
  );
  return (
    <Rows
      files={files}
      uploaderOf={uploaderOf}
      moving={moving}
      added={added}
      addedRow={focus.addedRow}
      onDelete={onDelete}
      focus={rowFocus}
      foot={next_cursor === null ? undefined : foot}
    />
  );
}

/** A file whose deletion the person was asked to confirm, whether they still are, and which ask it is. */
interface Asked {
  readonly file: File;
  readonly open: boolean;
  readonly ask: number;
}

/**
 * The page Files of the workspace whose ID is `id` and whose name is `name`: its title, over the
 * search field and the list of the workspace's files, which it reads as it is drawn. While the
 * list's place shows bars (SHELL-092), bars stand in the place of all but the title, so that nothing
 * on the page can be pressed (UI-08), and what takes their place fades in.
 */
function WorkspaceFiles({ id, name }: { readonly id: string; readonly name: string }) {
  const { list, moving, deleted } = useFiles(id);
  const [words, setWords] = useState('');
  const [asked, setAsked] = useState<Asked | null>(null);
  const mayDelete = useMaySend()(DELETE);
  const field = useRef<HTMLInputElement>(null);
  const focus = useListFocus(field);
  const rowFocus = useLostFocus(() => field.current?.focus());
  const searchFor = (next: string): void => {
    setWords(next);
    list.search(next);
  };
  const clearSearch = (): void => {
    searchFor('');
    // The button that clears goes with what it stood in, so focus goes to the list's first control.
    field.current?.focus();
  };
  const close = (): void => setAsked((asked) => asked && { ...asked, open: false });
  if (asked?.open === true && !mayDelete) {
    // The confirmation goes with the permission, and doesn't come back with it.
    close();
  }
  const { shown } = list;
  const title = (
    <header className="flex min-h-9 items-center">
      <h1 className="type-title m-0">{say.files}</h1>
    </header>
  );
  if (shown.kind === 'bars') {
    return (
      <>
        {title}
        <LoadingBars />
      </>
    );
  }
  return (
    <>
      {title}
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
        <Place
          workspace={id}
          list={list}
          shown={shown}
          moving={moving}
          clearSearch={clearSearch}
          onDelete={
            mayDelete ? (file) => setAsked((last) => ({ file, open: true, ask: (last?.ask ?? 0) + 1 })) : null
          }
          focus={focus}
          rowFocus={rowFocus}
        />
      </div>
      {asked === null ? null : (
        <DeleteFile
          // Each ask draws a confirmation of its own, also while the one before still fades out.
          key={asked.ask}
          workspace={{ id, name }}
          file={asked.file}
          isOpen={asked.open}
          onClose={close}
          onDeleted={() => {
            close();
            if (field.current !== null) {
              // The row whose menu opened the confirmation goes, so its button may not take focus back.
              rowFocus.lose(field.current);
            }
            deleted(asked.file);
            toastDone(say.fileDeleted);
          }}
        />
      )}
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
