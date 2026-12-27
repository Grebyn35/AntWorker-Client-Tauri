// The files of a list as its page reads and holds them (ARCH-13): the pages of the list, and what
// the frames of the stream change of it, row by row, as they arrive (FILE_LIST-006 to
// FILE_LIST-010). A file never changes, and one that was deleted never comes back, so what is held of
// one beside its row is that a read of it is under way, what one answered, or that it is gone.

import { useLayoutEffect, useState } from 'react';
import type { Frame, UserFile } from '../contract';
import { type List, type ListPage, type Moving, RowMoves, type SendFailure, useList } from '../shell';
import { useFrames } from '../startup';

/** What a list shows of a file, which the contract gives of a person's own file and of a workspace's alike. */
export type ListedFile = Pick<
  UserFile,
  'id' | 'name' | 'size_bytes' | 'visibility' | 'content_url' | 'created_at'
>;

/** What a page of a list of files is asked for with, as each operation that lists files takes it. */
interface PageQuery {
  readonly limit: number;
  readonly search?: string;
  readonly cursor?: string;
}

/** How an area reads its files. Each function rejects with a {@link SendFailure}. */
export interface FileReads<F extends ListedFile> {
  /** Reads a page of the files, the latest uploaded first. */
  readonly page: (query: PageQuery) => Promise<{ readonly body: ListPage<F> }>;
  /** Reads the file whose ID is `id`. */
  readonly file: (id: string) => Promise<{ readonly body: F }>;
}

/** The frames that name the files of an area. */
export interface FileFrames {
  /** The name of the frame that says that a file was uploaded. */
  readonly uploaded: Frame['event'];
  /** The name of the frame that says that a file was deleted. */
  readonly deleted: Frame['event'];
  /** The ID of the file that a frame of either name names, or `null` where the list holds no such files. */
  readonly names: (frame: Frame) => string | null;
}

/** How many files a page of a list holds: the contract's default for `limit`. */
const PAGE = 50;

/** What the list's pages are asked for: the search. */
interface Asks {
  readonly search: string;
}

/** What the list does for the frames. */
type Handle<F> = Pick<List<F, Asks>, 'change' | 'follow' | 'now'>;

/** What the list is asked for as the page shows: every file. */
const EVERY_FILE: Asks = { search: '' };

/** The files of a list that shows none. */
const NONE: readonly never[] = [];

/** The ID `id` in the form in which two texts of one universally unique identifier (UUID) are the same. */
export function idOf(id: string): string {
  return id.toLowerCase();
}

/** The ID of the row of the upload whose number is `transfer`, which no file's has. */
export function uploadRowOf(transfer: number): string {
  return `upload ${transfer}`;
}

/** Whether `rows` hold the file `id`. */
function holds(rows: readonly ListedFile[], id: string): boolean {
  return rows.some((row) => idOf(row.id) === id);
}

/** `rows` with `file` among them, by when it was uploaded, the latest first, as the API orders them. */
function withFile<F extends ListedFile>(rows: readonly F[], file: F): readonly F[] {
  const uploaded = Date.parse(file.created_at);
  const under = rows.findIndex((row) => Date.parse(row.created_at) <= uploaded);
  return under === -1 ? [...rows, file] : [...rows.slice(0, under), file, ...rows.slice(under)];
}

/** The files of one list: their reads, and what the frames change of the list that shows them. */
class Live<F extends ListedFile> {
  /** The files that a frame, or an answer, said are gone, by their ID. */
  private readonly gone = new Set<string>();
  /** The files that a read of one answered, by their ID, which a page that was asked for before may lack. */
  private readonly read = new Map<string, F>();
  /** The files whose read is under way, by their ID, of the reads sent since the stream last lost frames. */
  private reading = new Set<string>();
  /** How many reads of the list's pages are under way. */
  private underWay = 0;
  /**
   * The time in milliseconds at which the last file of the last page that the rows are of was
   * uploaded, down to which the list holds each file, `Infinity` until a page held one, or
   * `-Infinity` once it holds the last page, under which there is none.
   */
  private end = Infinity;
  /** The rows that come and go, by the file's ID, and those of uploads by {@link uploadRowOf}. */
  private readonly moves: RowMoves;
  /** The list, while the page is drawn. */
  private list: Handle<F> | null = null;

  constructor(
    private readonly reads: FileReads<F>,
    private readonly frames: FileFrames,
    draw: (moving: Moving) => void,
  ) {
    this.moves = new RowMoves(draw);
  }

  /**
   * Changes `list` as the frames ask, until the function that this gives is called, as the page
   * goes, which ends the wait of each row that moves too.
   */
  attach(list: Handle<F>): () => void {
    this.list = list;
    return () => {
      this.list = null;
      this.moves.end();
    };
  }

  /**
   * Reads a page of the files, as `useList` asks, whose rows then show what came since it was asked
   * for too (FILE_LIST-010).
   */
  readonly readPage = async ({ search }: Asks, cursor: string | null): Promise<ListPage<F>> => {
    this.underWay += 1;
    try {
      const { body } = await this.reads.page({
        limit: PAGE,
        ...(search === '' ? {} : { search }),
        ...(cursor === null ? {} : { cursor }),
      });
      return { ...body, settle: (rows) => this.settled(rows, body, search) };
    } finally {
      this.underWay -= 1;
    }
  };

  /**
   * Takes a frame that the page asked for: one that says that a file of the list was uploaded, or
   * deleted, and `stream.opened`, which has the list read its first page again where it says that
   * the replay was cut short (FILE_LIST-009).
   */
  readonly frame = (frame: Frame): void => {
    if (frame.event === 'stream.opened') {
      if (frame.data.truncated) {
        // A file that was read, or is being read, may have been deleted by a frame that the replay lost.
        this.read.clear();
        this.reading = new Set();
        this.list?.follow();
      }
      return;
    }
    const id = this.frames.names(frame);
    if (id !== null) {
      (frame.event === this.frames.deleted ? this.deleted : this.uploaded)(idOf(id));
    }
  };

  /** Holds that the file `id` is gone, and has its row go, where one shows it (FILE_LIST-007). */
  readonly deleted = (id: string): void => {
    this.gone.add(id);
    this.read.delete(id);
    const { list } = this;
    const shown = list?.now().shown;
    if (list !== null && shown?.kind === 'rows' && holds(shown.rows, id)) {
      this.moves.goes(id, () => list.change(({ rows }) => rows.filter((row) => idOf(row.id) !== id)));
    }
  };

  /**
   * Has the file `id` read, which was uploaded (FILE_LIST-006), or, where a search holds, has the list
   * read its first page again instead, since the API alone says whether it finds the file (FILE_LIST-008,
   * UI-13). Where a row shows the file (FILE_LIST-006), and where the note shows and no page is read
   * (FILE_LIST-010), nothing is read.
   */
  private readonly uploaded = (id: string): void => {
    if (this.list === null) {
      return;
    }
    const { shown, asks } = this.list.now();
    const rows = shown.kind === 'rows' ? shown.rows : null;
    if ((rows === null && this.underWay === 0) || (rows !== null && holds(rows, id))) {
      return;
    }
    if (asks.search !== '') {
      this.list.follow();
    } else if (!this.reading.has(id)) {
      this.readFile(id);
    }
  };

  /** Has the row of the upload `transfer`, which began just now, come. */
  readonly uploading = (transfer: number): void => this.moves.comes(uploadRowOf(transfer));

  /**
   * Shows `file`, the answer to an upload of the person's, in the place where the upload waited, or
   * has the list read its first page again where a search holds (FILE_LIST-014).
   */
  readonly uploadedHere = (file: F): void => {
    if (this.list !== null && this.list.now().asks.search !== '') {
      this.list.follow();
    } else {
      this.comes(idOf(file.id), file, true);
    }
  };

  /** Reads the file `id`, whose row comes once its answer does, where the file isn't gone since, or goes where a page brought it meanwhile and the API says that it is gone. */
  private readFile(id: string): void {
    const { reading } = this;
    reading.add(id);
    this.reads
      .file(id)
      .then(
        ({ body }) => {
          // The page that was asked for since the stream lost frames holds the file, where it is there.
          if (reading === this.reading) {
            this.comes(id, body, false);
          }
        },
        (failure: SendFailure) => {
          // After any other failure, the rows stay as they were.
          if (failure.kind === 'refusal' && failure.code === 'files.not_found') {
            this.deleted(id);
          }
        },
      )
      .finally(() => reading.delete(id));
  }

  /**
   * Holds that `file`, whose ID is `id`, was read, and has its row come, where the list holds it
   * ({@link enters}), as the one that an upload waited for where `awaited`.
   */
  private comes(id: string, file: F, awaited: boolean): void {
    if (this.list === null || this.gone.has(id)) {
      return;
    }
    this.read.set(id, file);
    const { shown } = this.list.now();
    if (shown.kind === 'rows' && !holds(shown.rows, id) && this.enters(file, shown.asks.search)) {
      if (awaited) {
        this.moves.takesOver(id);
      } else {
        this.moves.comes(id);
      }
      this.list.change(({ rows }) => withFile(rows, file));
    }
  }

  /**
   * Whether a list that was read with `search` holds `file`, which a read of it answered: not while
   * it holds a search, since the API alone says which files that finds (UI-13), and only down to the
   * end of the pages that it read, since the read of the next gives the others.
   */
  private enters(file: F, search: string): boolean {
    return search === '' && Date.parse(file.created_at) >= this.end;
  }

  /**
   * The rows once `page`, which was read with `search`, came under `rows`, which are none for a first
   * page: each file that it holds and that isn't gone, and each that a read answered and that the
   * pages lack ({@link enters}). A row that is going stays until it has gone.
   */
  private settled(rows: readonly F[], { items, next_cursor }: ListPage<F>, search: string): readonly F[] {
    const last = items.at(-1);
    if (next_cursor === null) {
      this.end = -Infinity;
    } else if (last !== undefined) {
      this.end = Date.parse(last.created_at);
    }
    const all = [...rows, ...items.filter((item) => !this.gone.has(idOf(item.id)))];
    return [...this.read]
      .filter(([id, file]) => !holds(all, id) && this.enters(file, search))
      .reduce<readonly F[]>((held, [, file]) => withFile(held, file), all);
  }
}

/** A list of an area's files, which its page draws. */
export interface FileList<F extends ListedFile> {
  readonly list: List<F, Asks>;
  /** The files that the rows show now, none while no row shows. */
  readonly rows: readonly F[];
  /** How each row that moves does, by the file's ID in small letters. */
  readonly moving: Moving;
  /** What takes the ID of a file that is gone, in small letters. */
  readonly deleted: (id: string) => void;
  /** What takes the number of an upload of the person's that began. */
  readonly uploading: (transfer: number) => void;
  /** What takes the file that an upload of the person's ended with. */
  readonly uploaded: (file: F) => void;
}

/**
 * The list of the files that `reads` reads, whose pages it reads as it is drawn, and which the frames
 * of the stream that `frames` names change as they arrive (ARCH-13). It keeps to the `reads` and the
 * `frames` that it is first drawn with: an area draws the list of other files, such as another
 * workspace's, as another.
 */
export function useFileList<F extends ListedFile>(reads: FileReads<F>, frames: FileFrames): FileList<F> {
  const [moving, draw] = useState<Moving>(new Map());
  const [live] = useState(() => new Live(reads, frames, draw));
  const list = useList(live.readPage, EVERY_FILE, ({ id }) => idOf(id));
  const { change, follow, now, shown } = list;
  // Attached in the commit that draws the page, as its frames are asked for.
  useLayoutEffect(() => live.attach({ change, follow, now }), [live, change, follow, now]);
  useFrames(frames.uploaded, live.frame);
  useFrames(frames.deleted, live.frame);
  useFrames('stream.opened', live.frame);
  const { deleted, uploading, uploadedHere: uploaded } = live;
  const rows = shown.kind === 'rows' ? shown.rows : NONE;
  return { list, rows, moving, deleted, uploading, uploaded };
}
