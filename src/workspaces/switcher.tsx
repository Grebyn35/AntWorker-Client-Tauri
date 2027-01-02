// The switcher, which the workspace's control opens over the page: the search field, and the list
// of the person's workspaces, a page at a time, a press of whose row opens its workspace, which
// follows the frames that change them (`Nav-04-Menus.dc.html`, WORKSPACES-004 to WORKSPACES-010,
// WORKSPACES-019).

import { useCallback, useRef, useState } from 'react';
import { Button, EmptyState, Header, Icons, ListBox, SearchField, Skeleton } from '../components';
import type { Frame, WorkspaceItem } from '../contract';
import {
  FailureNote,
  ListFoot,
  ListSearching,
  NoneMatch,
  type ReadPage,
  send,
  useList,
  useListFocus,
} from '../shell';
import { useFrames } from '../startup';
import type { OpenWorkspace } from './held';
import { sameWorkspace } from './kept';
import { Tile } from './tile';
import { say } from './words';

/** How many workspaces a page of the list holds: the contract's default for `limit`. */
const PAGE = 50;

/** What the list is asked for as the switcher opens: every workspace of the person's. */
const EVERY_ONE = { search: '' };

/**
 * Reads the page of the person's workspaces, `GET /v1/workspaces`, after `cursor`, or the first
 * where it is `null`, of those whose names hold `search`, where it holds words.
 */
const readPage: ReadPage<WorkspaceItem, typeof EVERY_ONE> = async ({ search }, cursor) => {
  const { body } = await send({
    operation: 'GET /v1/workspaces',
    query: {
      limit: PAGE,
      ...(search === '' ? {} : { search }),
      ...(cursor === null ? {} : { cursor }),
    },
  });
  return body;
};

/**
 * Whether `frame` may change the person's workspaces, as the switcher's list shows them: a
 * workspace's name, the person's role in one, or a membership that starts or ends, and a replay
 * cut short, which may have lost such a frame (WORKSPACES-019).
 */
function changesTheList(frame: Frame): boolean {
  switch (frame.event) {
    case 'stream.closed':
      return frame.data.reason === 'access_changed';
    case 'stream.opened':
      return frame.data.truncated;
    default:
      return true;
  }
}

/**
 * Whether `frame`, one of those that {@link changesTheList} names, may have changed the workspace
 * `id`: one that names it, or that names none.
 */
function mayChange(frame: Frame, id: string): boolean {
  return !('workspace_id' in frame.data) || sameWorkspace(frame.data.workspace_id, id);
}

/** What the switcher takes: the open workspace, or `null`, what opens another, what closes it, and what creates one, where the deployment lets the person. */
interface SwitcherProps {
  readonly open: OpenWorkspace | null;
  /**
   * Opens `workspace` in the open one's place, which a frame may have changed since the switcher
   * opened where `changed` is true, so that its row may be older than the frame (WORKSPACES-005).
   */
  readonly onOpen: (workspace: WorkspaceItem, changed: boolean) => void;
  /** Closes the switcher, with focus back on the workspace's control. */
  readonly close: () => void;
  /** Closes the switcher and opens the dialog that creates a workspace, or `null` where the deployment lets nobody create one. */
  readonly onCreate: (() => void) | null;
}

/** The ID of a row's workspace in the form in which the area holds that of the open one, whatever the letters in which an answer gave it. */
const idOf = ({ id }: Pick<WorkspaceItem, 'id'>): string => id.toLowerCase();

/** The bars of the list's place (SHELL-092): three, in the shape of rows (WORKSPACES-006). */
function Bars() {
  return (
    <div className="flex flex-col gap-px">
      {[0, 1, 2].map((bar) => (
        <div key={bar} className="flex h-10 items-center gap-2 px-2">
          <Skeleton animationType="none" className="size-6 shrink-0 rounded-chip" />
          <Skeleton animationType="none" className="h-3.5 w-3/5 rounded-pill" />
        </div>
      ))}
    </div>
  );
}

/**
 * What the rows of the switcher take: those that show, and the one that the list says a page added,
 * where one came, with its ref.
 */
interface RowsProps extends Omit<SwitcherProps, 'onOpen' | 'onCreate'> {
  readonly onOpen: (workspace: WorkspaceItem) => void;
  readonly rows: readonly WorkspaceItem[];
  readonly added: WorkspaceItem | null;
  readonly addedRow: (row: HTMLElement | null) => void;
}

/**
 * The rows of `rows`, a list box of one choice, the open workspace, a press of whose row opens its
 * workspace, and a press of the open one's changes nothing but closing the switcher (WORKSPACES-005).
 */
function Rows({ rows, added, addedRow, open, onOpen, close }: RowsProps) {
  return (
    <ListBox
      aria-label={say.workspaces}
      selectionMode="single"
      selectedKeys={open === null ? [] : [open.id]}
      onSelectionChange={(keys) => {
        // React Aria's list box takes the press of the chosen row as no choice.
        const chosen = keys === 'all' ? undefined : rows.find((row) => keys.has(idOf(row)));
        close();
        if (chosen !== undefined && idOf(chosen) !== open?.id) {
          onOpen(chosen);
        }
      }}
      className="p-0"
    >
      {rows.map((row) => (
        <ListBox.Item
          key={idOf(row)}
          ref={row.id === added?.id ? addedRow : undefined}
          id={idOf(row)}
          textValue={row.name}
          className="h-10 gap-2 px-2"
        >
          <Tile name={row.name} picture_url={row.picture_url} className="size-6" />
          <span className="type-label-strong min-w-0 flex-1 truncate">{row.name}</span>
          <ListBox.ItemIndicator />
        </ListBox.Item>
      ))}
    </ListBox>
  );
}

/**
 * What the switcher's dialog holds: the search field, whose focus it starts with, the label
 * `Workspaces`, with `Searching` while the list searches, the list's place, with its foot, and, where
 * `onCreate` is given, the button that creates a workspace (WORKSPACES-046). It reads the list's first page as it is drawn, each time the switcher opens
 * (WORKSPACES-004), and again where a frame may have changed the person's workspaces
 * (WORKSPACES-019).
 */
export function Switcher(props: SwitcherProps) {
  const list = useList(readPage, EVERY_ONE, idOf);
  const { follow } = list;
  /** The frames that may have changed the person's workspaces since the switcher opened. */
  const came = useRef<Frame[]>([]);
  const follows = useCallback(
    (frame: Frame) => {
      if (changesTheList(frame)) {
        came.current.push(frame);
        follow();
      }
    },
    [follow],
  );
  useFrames('workspace.updated', follows);
  useFrames('workspace.transferred', follows);
  useFrames('membership.created', follows);
  useFrames('stream.closed', follows);
  useFrames('stream.opened', follows);
  const [words, setWords] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const focus = useListFocus(field);
  const searchFor = (next: string): void => {
    setWords(next);
    list.search(next);
  };
  const { shown } = list;
  let place = null;
  if (shown.kind === 'bars') {
    place = <Bars />;
  } else if (shown.kind === 'failed') {
    place = (
      <FailureNote
        title={say.couldntLoad}
        failure={shown.failure}
        onTryAgain={list.again}
        focus={focus.note}
      />
    );
  } else if (shown.rows.length > 0) {
    place = (
      <Rows
        open={props.open}
        close={props.close}
        onOpen={(row) =>
          props.onOpen(
            row,
            came.current.some((frame) => mayChange(frame, row.id)),
          )
        }
        rows={shown.rows}
        added={shown.added}
        addedRow={focus.addedRow}
      />
    );
  } else if (shown.asks.search === '') {
    place = <EmptyState>{say.notInWorkspace}</EmptyState>;
  } else {
    place = (
      <NoneMatch
        title={say.noneMatch(shown.asks.search)}
        onClear={() => {
          searchFor('');
          field.current?.focus();
        }}
        focus={focus}
      />
    );
  }
  return (
    <>
      <SearchField
        aria-label={say.searchWorkspaces}
        value={words}
        onChange={searchFor}
        autoFocus={true}
        className="mb-1"
      >
        <SearchField.Group>
          <SearchField.SearchIcon />
          <SearchField.Input ref={field} placeholder={say.searchWorkspaces} />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>
      <div className="flex items-center justify-between gap-2 px-2 pt-1.5 pb-1">
        <Header aria-hidden={true} className="w-auto p-0">
          {say.workspaces}
        </Header>
        <ListSearching searching={list.searching} />
      </div>
      {place}
      <ListFoot list={list} focus={focus.foot} />
      {props.onCreate === null ? null : (
        <>
          <div className="mx-2 my-1 border-line border-t" />
          <Button
            variant="quiet"
            size="sm"
            className="h-10 w-full justify-start gap-2 rounded-control px-2"
            onPress={props.onCreate}
          >
            <span className="inline-flex size-6 items-center justify-center text-ink-2">
              <Icons.Plus width={15} height={15} />
            </span>
            <span className="type-ui text-ink">{say.createWorkspace}</span>
          </Button>
        </>
      )}
    </>
  );
}
