// The page of a list of files, which an area draws of its own files: its title, the search, and the
// list, a page at a time (`App-05-Files.dc.html`, `App-06-Files-states.dc.html`,
// `Acct-07-Your-files.dc.html`, `Acct-08-Your-files-states.dc.html`).

import { type ReactNode, useRef, useState } from 'react';
import { Button, EmptyState, Icons, SearchField, Skeleton, Table } from '../components';
import {
  FailureNote,
  ListCard,
  type ListFocus,
  ListFoot,
  ListSearching,
  type LostFocus,
  NoneMatch,
  RefusedUploads,
  toastDone,
  type Upload,
  useListFocus,
  useLostFocus,
  type useUploads,
} from '../shell';
import { type DeleteFile, useDeletion } from './delete_file';
import { type Downloading, type RequestOfBytes, useDownloading } from './download_file';
import { type FileList, idOf, type ListedFile } from './live';
import { type AreaColumn, Bars, Rows } from './table';
import { type UploadFile, UploadFirst, useUploading } from './upload_file';
import { say } from './words';

/** The words of a list of files that are its area's (UI-03). */
export interface FilesWords {
  /** The page's title, which names the table too. */
  readonly title: string;
  /** The name of the table of the still bars. */
  readonly loading: string;
  /** The name of the search field, which stands in it while it is empty. */
  readonly search: string;
  readonly couldntLoad: string;
  /** What will show in the place of a list that has no file yet. */
  readonly showUpHere: string;
  /** The title of the dialog that uploads a file. */
  readonly uploadTo: string;
  /** Who can download a private file. */
  readonly whoDownloads: string;
  /** What is lost with a private file that is deleted. */
  readonly whatIsLost: string;
}

/** What an area gives the page of its files. */
interface FilesPageProps<F extends ListedFile> {
  readonly files: FileList<F>;
  readonly words: FilesWords;
  /** The column that the area adds between a file's size and the day of its upload, or `null`. */
  readonly column: AreaColumn<F> | null;
  /** The uploads to the place of the area's files. */
  readonly uploads: Pick<ReturnType<typeof useUploads>, 'underWay' | 'refused' | 'dismiss'>;
  /** What uploads a file there, or `null` where the person may upload none (UI-04). */
  readonly uploadFile: UploadFile<F> | null;
  /** The request of a file's bytes, or `null` where the person may download none. */
  readonly bytesOf: RequestOfBytes | null;
  /** What deletes a file, or `null` where the person may delete none. */
  readonly deleteFile: DeleteFile | null;
}

/** What stands in the place of a list that has no file yet: what will show there, and the button that uploads the first. */
interface NoFilesYetProps {
  readonly showUpHere: string;
  readonly children: ReactNode;
}

/**
 * What stands in the list's place where it has no file (`App-06-Files-states.dc.html`,
 * FILE_LIST-005), over `children`, the button that uploads the first, where the person may.
 */
function NoFilesYet({ showUpHere, children }: NoFilesYetProps) {
  return (
    <EmptyState>
      <span className="mb-2 inline-flex size-10 items-center justify-center rounded-card bg-inset text-ink-2 shadow-hairline">
        <Icons.Folder />
      </span>
      <span role="status" className="flex flex-col items-center gap-1">
        <span className="type-label-strong text-ink">{say.noFilesYet}</span>
        <span>{showUpHere}</span>
      </span>
      {children}
    </EmptyState>
  );
}

/** What stands in the list's place once the first page was read: what it takes. */
interface PlaceProps<F extends ListedFile> extends Pick<FilesPageProps<F>, 'files' | 'words' | 'column'> {
  readonly uploads: readonly Upload[];
  readonly downloading: Downloading;
  readonly clearSearch: () => void;
  readonly onUpload: ((button: Element) => void) | null;
  readonly onDelete: ((file: ListedFile, button: Element | null) => void) | null;
  readonly giveFocus: () => void;
  readonly focus: ListFocus;
  readonly rowFocus: LostFocus;
}

/** What the note that stands in the list's place takes ({@link noteOf}). */
type NoteProps<F extends ListedFile> = Pick<
  PlaceProps<F>,
  'files' | 'words' | 'uploads' | 'clearSearch' | 'onUpload' | 'focus' | 'rowFocus'
>;

/**
 * The note in the place of the list of `files`, or none, where the table shows alone: that the first
 * page's read failed (FILE_LIST-002), that the search finds no file, or that there is none, but while
 * one is on its way (FILE_LIST-005).
 */
function noteOf<F extends ListedFile>({
  files: { list },
  words,
  uploads,
  clearSearch,
  onUpload,
  focus,
  rowFocus,
}: NoteProps<F>): ReactNode {
  const { shown } = list;
  if (shown.kind === 'failed') {
    return (
      <ListCard>
        <FailureNote
          title={words.couldntLoad}
          failure={shown.failure}
          onTryAgain={list.again}
          focus={focus.note}
        />
      </ListCard>
    );
  }
  if (shown.kind === 'bars' || shown.rows.length > 0 || shown.next_cursor !== null) {
    return null;
  }
  if (shown.asks.search !== '') {
    return (
      <ListCard>
        <NoneMatch title={say.noneMatch(shown.asks.search)} onClear={clearSearch} />
      </ListCard>
    );
  }
  return uploads.length > 0 ? null : (
    <ListCard>
      <NoFilesYet showUpHere={words.showUpHere}>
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
 * files, over its foot (FILE_LIST-001, FILE_LIST-003, FILE_LIST-013), but where a note
 * ({@link noteOf}) has nothing to stand under, the note alone.
 */
function Place<F extends ListedFile>({ column, downloading, onDelete, giveFocus, ...of }: PlaceProps<F>) {
  const { files, words, uploads, focus, rowFocus } = of;
  const { list, rows, moving } = files;
  const read = list.shown.kind === 'rows' ? list.shown : null;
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
          label={words.title}
          column={column}
          uploads={uploads}
          files={rows}
          downloading={downloading}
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

/** What the page's title takes: its words, and what stands beside it. */
interface TitleProps {
  readonly title: string;
  readonly children?: ReactNode;
}

/** The page's title, beside `children`. */
function Title({ title, children }: TitleProps) {
  return (
    <header className="flex min-h-9 items-center justify-between gap-4">
      <h1 className="type-title m-0">{title}</h1>
      {children}
    </header>
  );
}

/**
 * The page of an area's `files`: its title, over the search field and the list. While the list's
 * place shows bars (SHELL-092), bars stand in the place of all but the title, so that nothing on the
 * page can be pressed (UI-08), and what takes their place fades in.
 */
export function FilesPage<F extends ListedFile>({
  files,
  words,
  column,
  uploads,
  ...does
}: FilesPageProps<F>) {
  const { list } = files;
  const [searched, setSearched] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const focus = useListFocus(field);
  const giveFocus = (): void => field.current?.focus();
  const rowFocus = useLostFocus(giveFocus);
  const uploading = useUploading(does.uploadFile, {
    title: words.uploadTo,
    privateLine: words.whoDownloads,
    onBegun: files.uploading,
    onUploaded: files.uploaded,
    giveFocus,
  });
  const downloading = useDownloading(does.bytesOf, { onGone: files.deleted, focus: rowFocus });
  const deletion = useDeletion(does.deleteFile, {
    privateLine: words.whatIsLost,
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
    setSearched(next);
    list.search(next);
  };
  const clearSearch = (): void => {
    searchFor('');
    // The button that clears goes with what it stood in, so focus goes to the list's first control.
    giveFocus();
  };
  if (list.shown.kind === 'bars') {
    return (
      <>
        <Title title={words.title} />
        <Skeleton animationType="none" className="h-9 w-[280px] rounded-control" />
        <Bars label={words.loading} column={column} />
      </>
    );
  }
  return (
    <>
      <Title title={words.title}>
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
          <SearchField aria-label={words.search} value={searched} onChange={searchFor} className="w-[280px]">
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input ref={field} placeholder={words.search} />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
          <ListSearching searching={list.searching} />
        </div>
        <RefusedUploads refused={uploads.refused} onDismiss={uploads.dismiss} focus={rowFocus} />
        <Place
          files={files}
          words={words}
          column={column}
          uploads={uploads.underWay}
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
