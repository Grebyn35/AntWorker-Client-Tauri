// The table of the files, a row for each, with the menu of its actions, and the still bars of its
// place (SHELL-092, WORKSPACE_FILES-002, WORKSPACE_FILES-004, `App-05-Files.dc.html`,
// `App-06-Files-states.dc.html`).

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
import type { File } from '../contract';
import {
  CellBar,
  copyLink,
  FileName,
  type LostFocus,
  type Moving,
  PersonPicture,
  rowMotion,
  type Upload,
  UploadName,
  useGivesFocusOn,
  useLosesFocus,
} from '../shell';
import type { Downloading } from './download_file';
import { idOf, uploadRowOf } from './live';
import type { Uploader } from './uploaders';
import { say } from './words';

/**
 * The six columns of a row: the size's, the day's, the visibility's and the actions' at the boards'
 * 90, 120, 110 and 96 pixels, of which the first three narrow with the page, and the name's and the
 * uploader's, which share the rest, eight parts to five. Under their least widths, 562 pixels
 * together, the table keeps them and scrolls sideways.
 */
const ROW =
  'grid grid-cols-[minmax(120px,1.6fr)_clamp(68px,11%,90px)_minmax(110px,1fr)_clamp(72px,14%,120px)_clamp(96px,13%,110px)_96px]';

/** The header's row, whose element is React Aria's, on the columns of {@link ROW}. */
const HEADER =
  'block [&>tr]:grid [&>tr]:grid-cols-[minmax(120px,1.6fr)_clamp(68px,11%,90px)_minmax(110px,1fr)_clamp(72px,14%,120px)_clamp(96px,13%,110px)_96px]';

/** A cell of a row, whose words wrap where the page is narrow, and never leave it. */
const CELL = 'flex h-auto min-h-[35px] min-w-0 items-center [overflow-wrap:anywhere]';

/** The table named `label`, with the header of its columns, over `rows` and `foot`, where there is one. */
function FilesTable({
  label,
  rows,
  foot,
}: {
  readonly label: string;
  readonly rows: ReactNode;
  readonly foot?: ReactNode;
}) {
  return (
    <Table>
      <Table.ScrollContainer>
        <Table.Content aria-label={label} className="type-table block min-w-[562px]">
          <Table.Header className={HEADER}>
            <Table.Column isRowHeader={true} className="flex items-center">
              {say.name}
            </Table.Column>
            <Table.Column className="flex items-center">{say.size}</Table.Column>
            <Table.Column className="flex items-center">{say.addedBy}</Table.Column>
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

/** Who added a file: their picture and their name, that they left, a bar while they are read, or nothing. */
function AddedBy({ uploader }: { readonly uploader: Uploader }) {
  switch (uploader) {
    case 'reading':
      return <CellBar width="w-[96px]" />;
    case 'left':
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

/** What the menu of a file takes. */
interface ActionsProps {
  readonly file: File;
  /** What `Delete` does, which takes the menu's button, or `null` where the person may not. */
  readonly onDelete: ((button: Element | null) => void) | null;
  /** Gives focus to the list's first control, as the row goes while the menu is open. */
  readonly giveFocus: () => void;
  /** What holds the focus that the menu's button takes with it as its row goes. */
  readonly focus: LostFocus;
}

/**
 * The menu of what the person may do with `file` beside its download, which its button opens: a public
 * file gives its link (WORKSPACE_FILES-014, WORKSPACE_FILES-026).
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

/** The row of `upload`, which is under way: its file's name with how far it is, and its size (WORKSPACE_FILES-021). It moves as `moving` says. */
function uploadRow(upload: Upload, moving: Moving) {
  const { transfer, name, size } = upload;
  const row = uploadRowOf(transfer);
  return (
    <Table.Row key={row} id={row} textValue={name} className={`${ROW} ${rowMotion(moving.get(row))}`}>
      <Table.Cell className={CELL}>
        <UploadName upload={upload} />
      </Table.Cell>
      <Table.Cell className={CELL}>
        <span className="text-ink-2">{formatSize(size)}</span>
      </Table.Cell>
      {['uploader', 'day', 'visibility', 'actions'].map((cell) => (
        <Table.Cell key={cell} className={CELL}>
          {null}
        </Table.Cell>
      ))}
    </Table.Row>
  );
}

/** What the table of the files takes. */
interface RowsProps {
  /** The uploads that are under way, whose rows stand over the files'. */
  readonly uploads: readonly Upload[];
  readonly files: readonly File[];
  readonly downloading: Downloading;
  /** Who added a file. */
  readonly uploaderOf: (file: File) => Uploader;
  /** How each row that moves does, by the file's ID in small letters. */
  readonly moving: Moving;
  /** The file of the row that a page of the list added, where one did, with the ref of that row. */
  readonly added: File | null;
  readonly addedRow: (row: HTMLElement | null) => void;
  /** Asks to delete a file, by the menu that a button opened, or `null` where the person may not. */
  readonly onDelete: ((file: File, button: Element | null) => void) | null;
  /** Gives focus to the list's first control, as the row of an open menu goes. */
  readonly giveFocus: () => void;
  /** What holds the focus that the button of a row took with it as the row went. */
  readonly focus: LostFocus;
  readonly foot?: ReactNode;
}

/**
 * The table of `files`, in their order, under the rows of `uploads`: each one's name, with how far its
 * download is, its size, who added it, the day it was uploaded, whether anyone may download it, the
 * button of its download, and the menu of what else the person may do with it (WORKSPACE_FILES-002,
 * WORKSPACE_FILES-003, WORKSPACE_FILES-014, WORKSPACE_FILES-025).
 */
export function Rows({ uploads, files, ...props }: RowsProps) {
  const { downloading, uploaderOf, moving, added, addedRow, onDelete, giveFocus, focus, foot } = props;
  const fileRows = files.map((file) => (
    <Table.Row
      key={file.id}
      ref={file.id === added?.id ? addedRow : undefined}
      id={file.id}
      textValue={file.name}
      className={`${ROW} ${rowMotion(moving.get(idOf(file.id)))}`}
    >
      <Table.Cell className={CELL}>
        <FileName name={file.name} download={downloading.downloadOf(file)} />
      </Table.Cell>
      <Table.Cell className={CELL}>
        <span className="text-ink-2">{formatSize(file.size_bytes)}</span>
      </Table.Cell>
      <Table.Cell className={CELL}>
        <AddedBy uploader={uploaderOf(file)} />
      </Table.Cell>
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
      label={say.files}
      foot={foot}
      rows={[...uploads.map((upload) => uploadRow(upload, moving)), ...fileRows]}
    />
  );
}

/**
 * The bars of the table's place (SHELL-092): three rows, in the shape of files', of which a screen
 * reader hears `Loading` (WORKSPACE_FILES-004).
 */
export function Bars() {
  return (
    <FilesTable
      label={say.filesLoading}
      rows={[0, 1, 2].map((bar) => (
        <Table.Row key={bar} id={bar} textValue={say.filesLoading} className={ROW}>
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
          <Table.Cell className={CELL}>
            <CellBar width="w-[96px]" />
          </Table.Cell>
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
