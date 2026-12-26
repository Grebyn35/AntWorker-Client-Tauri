// The files of a workspace as the page Files reads and holds them (ARCH-13): the pages of the list,
// and what the frames of the stream change of it, row by row, as they arrive (WORKSPACE_FILES-008 to
// WORKSPACE_FILES-012). A file never changes, and one that was deleted never comes back, so what is
// held of one beside its row is that it was read, or that it is gone.

import type { File, Frame } from '../contract';
import { type List, type ListPage, type Moving, RowMoves, type SendFailure, send } from '../shell';

/** The operation that reads the files of a workspace. */
export const FILES = 'GET /v1/workspaces/{workspace_id}/files';

/** How many files a page of the list holds: the contract's default for `limit`. */
const PAGE = 50;

/** What the list's pages are asked for: the search. */
export interface Asks {
  readonly search: string;
}

/** What the list does for the frames. */
type Handle = Pick<List<File, Asks>, 'change' | 'follow' | 'now'>;

/** The ID `id` in the form in which two texts of one universally unique identifier (UUID) are the same. */
export function idOf(id: string): string {
  return id.toLowerCase();
}

/** The ID of the row of the upload whose number is `transfer`, which no file's has. */
export function uploadRowOf(transfer: number): string {
  return `upload ${transfer}`;
}

/** Whether `rows` hold the file `id`. */
function holds(rows: readonly File[], id: string): boolean {
  return rows.some((row) => idOf(row.id) === id);
}

/** `rows` with `file` among them, by when it was uploaded, the latest first, as the API orders them. */
function withFile(rows: readonly File[], file: File): readonly File[] {
  const uploaded = Date.parse(file.created_at);
  const under = rows.findIndex((row) => Date.parse(row.created_at) <= uploaded);
  return under === -1 ? [...rows, file] : [...rows.slice(0, under), file, ...rows.slice(under)];
}

/** The files of one workspace: their reads, and what the frames change of the list that shows them. */
export class Live {
  /** The files that a frame, or an answer, said are gone, by their ID. */
  private readonly gone = new Set<string>();
  /** The files that a read of one answered, by their ID, which a page that was asked for before may lack. */
  private readonly read = new Map<string, File>();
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
  private list: Handle | null = null;

  constructor(
    private readonly workspace: string,
    draw: (moving: Moving) => void,
  ) {
    this.moves = new RowMoves(draw);
  }

  /**
   * Changes `list` as the frames ask, until the function that this gives is called, as the page
   * goes, which ends the wait of each row that moves too.
   */
  attach(list: Handle): () => void {
    this.list = list;
    return () => {
      this.list = null;
      this.moves.end();
    };
  }

  /**
   * Reads a page of the files, as `useList` asks, whose rows then show what came since it was asked
   * for too (WORKSPACE_FILES-012).
   */
  readonly readPage = async ({ search }: Asks, cursor: string | null): Promise<ListPage<File>> => {
    this.underWay += 1;
    try {
      const { body } = await send({
        operation: FILES,
        path: { workspace_id: this.workspace },
        query: {
          limit: PAGE,
          ...(search === '' ? {} : { search }),
          ...(cursor === null ? {} : { cursor }),
        },
      });
      return { ...body, settle: (rows) => this.settled(rows, body, search) };
    } finally {
      this.underWay -= 1;
    }
  };

  /**
   * Takes a frame that the page asked for: `file.uploaded` or `file.deleted` of the page's
   * workspace, whatever the case of the ID's letters, and `stream.opened`, which has the list read
   * its first page again where it says that the replay was cut short (WORKSPACE_FILES-011).
   */
  readonly frame = (frame: Frame): void => {
    switch (frame.event) {
      case 'stream.opened':
        if (frame.data.truncated) {
          // A file that was read, or is being read, may have been deleted by a frame that the replay lost.
          this.read.clear();
          this.reading = new Set();
          this.list?.follow();
        }
        break;
      case 'file.uploaded':
      case 'file.deleted':
        if (idOf(frame.data.workspace_id) === idOf(this.workspace)) {
          const id = idOf(frame.data.file_id);
          (frame.event === 'file.uploaded' ? this.uploaded : this.deleted)(id);
        }
        break;
    }
  };

  /** Holds that the file `id` is gone, and has its row go, where one shows it (WORKSPACE_FILES-009). */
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
   * Has the file `id` read, which was uploaded, or, where a search holds, has the list read its first
   * page again instead, since the API alone says whether it finds the file (UI-13). Where the note
   * shows and no page is read, and where a row shows the file, nothing is read (WORKSPACE_FILES-008,
   * WORKSPACE_FILES-010).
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
   * has the list read its first page again where a search holds (WORKSPACE_FILES-022).
   */
  readonly uploadedHere = (file: File): void => {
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
    send({
      operation: 'GET /v1/workspaces/{workspace_id}/files/{file_id}',
      path: { workspace_id: this.workspace, file_id: id },
    })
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
  private comes(id: string, file: File, awaited: boolean): void {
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
  private enters(file: File, search: string): boolean {
    return search === '' && Date.parse(file.created_at) >= this.end;
  }

  /**
   * The rows once `page`, which was read with `search`, came under `rows`, which are none for a first
   * page: each file that it holds and that isn't gone, and each that a read answered and that the
   * pages lack ({@link enters}). A row that is going stays until it has gone.
   */
  private settled(
    rows: readonly File[],
    { items, next_cursor }: ListPage<File>,
    search: string,
  ): readonly File[] {
    const last = items.at(-1);
    if (next_cursor === null) {
      this.end = -Infinity;
    } else if (last !== undefined) {
      this.end = Date.parse(last.created_at);
    }
    const all = [...rows, ...items.filter((item) => !this.gone.has(idOf(item.id)))];
    return [...this.read]
      .filter(([id, file]) => !holds(all, id) && this.enters(file, search))
      .reduce<readonly File[]>((held, [, file]) => withFile(held, file), all);
  }
}
