// The table of the files of a list, a row for each, with the menu of its actions, and the still bars
// of its place (SHELL-092, FILE_LIST-001, FILE_LIST-002, `App-05-Files.dc.html`,
// `App-06-Files-states.dc.html`, `Acct-07-Your-files.dc.html`).

import { type ReactNode, useState } from 'react';
import {
  buttonVariants,
  Dropdown,
  formatDate,
  formatSize,
  Icons,
  Label,
  Skeleton,
  StatusPill,
  Table,
  Tooltip,
} from '../components';
import {
  CellBar,
  copyLink,
  FileName,
  type LostFocus,
  type Moving,
  rowMotion,
  type Upload,
  UploadName,
  useGivesFocusOn,
  useLosesFocus,
} from '../shell';
import type { Downloading } from './download_file';
import { idOf, type ListedFile, uploadRowOf } from './live';
import { say } from './words';

/** The column that an area adds to those of every list of files, between a file's size and the day of its upload. */
export interface AreaColumn<F> {
  readonly title: string;
  /** What the cell of a file's row shows. */
  readonly cell: (file: F) => ReactNode;
}

/** The classes that lay a table of files out. */
interface Layout {
  readonly row: string;
  /** The header's row, whose element is React Aria's, on the columns of `row`. */
  readonly header: string;
  /** The least width of the table, under which it scrolls sideways. */
  readonly least: string;
}

/**
 * The five columns of a row: the size's, the day's, the visibility's and the actions' at the 100, 140,
 * 120 and 96 pixels of `Acct-07-Your-files.dc.html`, of which the first three narrow with the page, and
 * the name's, which has the rest. Under their least widths, 452 pixels together, the table keeps them.
 */
const OF_FIVE: Layout = {
  row: 'grid grid-cols-[minmax(120px,1fr)_clamp(68px,12%,100px)_clamp(72px,16%,140px)_clamp(96px,14%,120px)_96px]',
  header:
    'block [&>tr]:grid [&>tr]:grid-cols-[minmax(120px,1fr)_clamp(68px,12%,100px)_clamp(72px,16%,140px)_clamp(96px,14%,120px)_96px]',
  least: 'min-w-[452px]',
};

/**
 * The six columns of a row with the area's: the size's, the day's, the visibility's and the actions'
 * at the 90, 120, 110 and 96 pixels of `App-05-Files.dc.html`, of which the first three narrow with the
 * page, and the name's and the area's, which share the rest, eight parts to five. Under their least
 * widths, 562 pixels together, the table keeps them.
 */
const OF_SIX: Layout = {
  row: 'grid grid-cols-[minmax(120px,1.6fr)_clamp(68px,11%,90px)_minmax(110px,1fr)_clamp(72px,14%,120px)_clamp(96px,13%,110px)_96px]',
  header:
    'block [&>tr]:grid [&>tr]:grid-cols-[minmax(120px,1.6fr)_clamp(68px,11%,90px)_minmax(110px,1fr)_clamp(72px,14%,120px)_clamp(96px,13%,110px)_96px]',
  least: 'min-w-[562px]',
};

/** The layout of a table that has the area's column `column`, or none where it is `null`. */
function layoutOf(column: AreaColumn<never> | null): Layout {
  return column === null ? OF_FIVE : OF_SIX;
}

/** A cell of a row, whose words wrap where the page is narrow, and never leave it. */
const CELL = 'flex h-auto min-h-[35px] min-w-0 items-center [overflow-wrap:anywhere]';

/** The table named `label`, with the header of its columns, the area's `column` among them, over `rows` and `foot`, where there is one. */
function FilesTable({
  label,
  column,
  rows,
  foot,
}: {
  readonly label: string;
  readonly column: AreaColumn<never> | null;
  readonly rows: ReactNode;
  readonly foot?: ReactNode;
}) {
  const { header, least } = layoutOf(column);
  return (
    <Table>
      <Table.ScrollContainer>
        <Table.Content aria-label={label} className={`type-table block ${least}`}>
          <Table.Header className={header}>
            <Table.Column isRowHeader={true} className="flex items-center">
              {say.name}
            </Table.Column>
            <Table.Column className="flex items-center">{say.size}</Table.Column>
            {column === null ? null : (
              <Table.Column className="flex items-center">{column.title}</Table.Column>
            )}
            <Table.Column className="flex items-center">{say.added}</Table.Column>
            <Table.Column className="flex items-center">{say.visibility}</Table.Column>
            <Table.Column className="flex items-center">
              <span className="sr-only">{say.actions}</span>
            </Table.Column>
          </Table.Header>
          <Table.Body className="block">{rows}</Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
      {foot}
    </Table>
  );
}

/** What the menu of a file takes. */
interface ActionsProps {
  readonly file: ListedFile;
  /** What `Delete` does, which takes the menu's button, or `null` where the person may not. */
  readonly onDelete: ((button: Element | null) => void) | null;
  /** Gives focus to the list's first control, as the row goes while the menu is open. */
  readonly giveFocus: () => void;
  /** What holds the focus that the menu's button takes with it as its row goes. */
  readonly focus: LostFocus;
}

/**
 * The menu of what the person may do with `file` beside its download, which its button opens: a public
 * file gives its link (FILE_LIST-018, FILE_LIST-019).
 */
function Actions({ file: { name, visibility, content_url }, onDelete, giveFocus, focus }: ActionsProps) {
  const button = useLosesFocus(focus);
  const [isOpen, setOpen] = useState(false);
  useGivesFocusOn(isOpen, button, giveFocus);
  const isPublic = visibility === 'public';
  return (
    <Dropdown isOpen={isOpen} onOpenChange={setOpen}>
      <Tooltip>
        <Dropdown.Trigger
          ref={button}
          className={buttonVariants({ variant: 'quiet', size: 'sm' })}
          aria-label={say.actionsFor(name)}
        >
          <Icons.MoreHoriz />
        </Dropdown.Trigger>
        <Tooltip.Content>{say.actions}</Tooltip.Content>
      </Tooltip>
      <Dropdown.Popover placement="bottom end">
        <Dropdown.Menu aria-label={say.actionsFor(name)}>
          {isPublic ? (
            <Dropdown.Item id="copy" textValue={say.copyPublicLink} onAction={() => copyLink(content_url)}>
              <Icons.Link />
              <Label>{say.copyPublicLink}</Label>
            </Dropdown.Item>
          ) : null}
          {isPublic && onDelete !== null ? <Dropdown.Separator /> : null}
          {onDelete === null ? null : (
            <Dropdown.Item
              id="delete"
              textValue={say.delete}
              variant="danger"
              onAction={() => onDelete(button.current)}
            >
              <Icons.Trash />
              <Label>{say.delete}</Label>
            </Dropdown.Item>
          )}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

/** The place of a button of a row, which the row keeps where it has no such button, as the board draws it. */
function ButtonPlace({ children }: { readonly children: ReactNode }) {
  return <span className="flex w-[34px] justify-center">{children}</span>;
}

/** The cells of the row of an upload that say nothing, by the column of each but the area's. */
const EMPTY_CELLS = ['day', 'visibility', 'actions'];

/** The row of `upload`, which is under way, in a table of the area's `column`: its file's name with how far it is, and its size (FILE_LIST-013). It moves as `moving` says. */
function uploadRow(upload: Upload, column: AreaColumn<never> | null, moving: Moving) {
  const { transfer, name, size } = upload;
  const row = uploadRowOf(transfer);
  return (
    <Table.Row
      key={row}
      id={row}
      textValue={name}
      className={`${layoutOf(column).row} ${rowMotion(moving.get(row))}`}
    >
      <Table.Cell className={CELL}>
        <UploadName upload={upload} />
      </Table.Cell>
      <Table.Cell className={CELL}>
        <span className="text-ink-2">{formatSize(size)}</span>
      </Table.Cell>
      {(column === null ? EMPTY_CELLS : ['area', ...EMPTY_CELLS]).map((cell) => (
        <Table.Cell key={cell} className={CELL}>
          {null}
        </Table.Cell>
      ))}
    </Table.Row>
  );
}

/** What the table of the files takes. */
interface RowsProps<F extends ListedFile> {
  /** The table's name. */
  readonly label: string;
  readonly column: AreaColumn<F> | null;
  /** The uploads that are under way, whose rows stand over the files'. */
  readonly uploads: readonly Upload[];
  readonly files: readonly F[];
  readonly downloading: Downloading;
  /** How each row that moves does, by the file's ID in small letters. */
  readonly moving: Moving;
  /** The file of the row that a page of the list added, where one did, with the ref of that row. */
  readonly added: F | null;
  readonly addedRow: (row: HTMLElement | null) => void;
  /** Asks to delete a file, by the menu that a button opened, or `null` where the person may not. */
  readonly onDelete: ((file: ListedFile, button: Element | null) => void) | null;
  /** Gives focus to the list's first control, as the row of an open menu goes. */
  readonly giveFocus: () => void;
  /** What holds the focus that the button of a row took with it as the row went. */
  readonly focus: LostFocus;
  readonly foot?: ReactNode;
}

/**
 * The table of `files`, in their order, under the rows of `uploads`: each one's name, with how far its
 * download is, its size, what the area's column says of it, the day it was uploaded, whether anyone may
 * download it, the button of its download, and the menu of what else the person may do with it
 * (FILE_LIST-001, FILE_LIST-017, FILE_LIST-019).
 */
export function Rows<F extends ListedFile>({ label, column, uploads, files, ...props }: RowsProps<F>) {
  const { downloading, moving, added, addedRow, onDelete, giveFocus, focus, foot } = props;
  const fileRows = files.map((file) => (
    <Table.Row
      key={file.id}
      ref={file.id === added?.id ? addedRow : undefined}
      id={file.id}
      textValue={file.name}
      className={`${layoutOf(column).row} ${rowMotion(moving.get(idOf(file.id)))}`}
    >
      <Table.Cell className={CELL}>
        <FileName name={file.name} download={downloading.downloadOf(file)} />
      </Table.Cell>
      <Table.Cell className={CELL}>
        <span className="text-ink-2">{formatSize(file.size_bytes)}</span>
      </Table.Cell>
      {column === null ? null : <Table.Cell className={CELL}>{column.cell(file)}</Table.Cell>}
      <Table.Cell className={CELL}>
        <span className="text-ink-2">{formatDate(new Date(file.created_at), 'date')}</span>
      </Table.Cell>
      <Table.Cell className={CELL}>
        {/* The pill's one word never breaks, where a cell's words may. */}
        <span className="whitespace-nowrap [overflow-wrap:normal]">
          {file.visibility === 'public' ? (
            <StatusPill tone="accent">{say.public}</StatusPill>
          ) : (
            <StatusPill>{say.private}</StatusPill>
          )}
        </span>
      </Table.Cell>
      <Table.Cell className={CELL}>
        <span className="ml-auto flex gap-0.5">
          <ButtonPlace>{downloading.buttonOf(file)}</ButtonPlace>
          <ButtonPlace>
            {onDelete === null && file.visibility !== 'public' ? null : (
              <Actions
                file={file}
                onDelete={onDelete && ((button) => onDelete(file, button))}
                giveFocus={giveFocus}
                focus={focus}
              />
            )}
          </ButtonPlace>
        </span>
      </Table.Cell>
    </Table.Row>
  ));
  return (
    <FilesTable
      label={label}
      column={column}
      foot={foot}
      rows={[...uploads.map((upload) => uploadRow(upload, column, moving)), ...fileRows]}
    />
  );
}

/** What the bars of the table's place take: the name of their table, and the area's column. */
interface BarsProps {
  readonly label: string;
  readonly column: AreaColumn<never> | null;
}

/**
 * The bars of the table's place (SHELL-092): three rows, in the shape of files', of which a screen
 * reader hears `Loading` (FILE_LIST-002).
 */
export function Bars({ label, column }: BarsProps) {
  return (
    <FilesTable
      label={label}
      column={column}
      rows={[0, 1, 2].map((bar) => (
        <Table.Row key={bar} id={bar} textValue={label} className={layoutOf(column).row}>
          <Table.Cell className={CELL}>
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="sr-only">{say.loading}</span>
              <Skeleton animationType="none" className="size-4 shrink-0 rounded-pill" />
              <CellBar width="w-[140px]" />
            </span>
          </Table.Cell>
          <Table.Cell className={CELL}>
            <CellBar width="w-11" />
          </Table.Cell>
          {column === null ? null : (
            <Table.Cell className={CELL}>
              <CellBar width="w-[96px]" />
            </Table.Cell>
          )}
          <Table.Cell className={CELL}>
            <CellBar width="w-[72px]" />
          </Table.Cell>
          <Table.Cell className={CELL}>
            <CellBar width="w-14" />
          </Table.Cell>
          <Table.Cell className={CELL}>{null}</Table.Cell>
        </Table.Row>
      ))}
    />
  );
}
