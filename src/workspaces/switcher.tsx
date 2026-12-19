// The switcher, which the workspace's control opens over the page: the search field, and the list
// of the person's workspaces, a page at a time, a press of whose row opens its workspace, which
// follows the frames that change them (`Nav-04-Menus.dc.html`, WORKSPACES-004 to WORKSPACES-010,
// WORKSPACES-019).

import { useCallback, useRef, useState } from 'react';
import { Button, EmptyState, Icons, ListBox, SearchField, Skeleton, Spinner } from '../components';
import type { Frame, WorkspaceItem } from '../contract';
import { FailureNote, usePicture, WaitLine } from '../shell';
import { useFrames } from '../startup';
import { type List, useList } from './list';
import { say } from './words';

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

/** What the switcher takes: the open workspace, or `null`, what opens another, and what closes it. */
export interface SwitcherProps {
  readonly open: WorkspaceItem | null;
  /** Opens `workspace` in the open one's place. */
  readonly onOpen: (workspace: WorkspaceItem) => void;
  /** Closes the switcher, with focus back on the workspace's control. */
  readonly close: () => void;
}

/**
 * The tile of a workspace's row: the picture of `picture`, the workspace's `picture_url`, once the
 * window holds it (SHELL-088), and its name's first letter, in capitals, until then and where it has
 * none.
 */
function Tile({ name, picture }: { readonly name: string; readonly picture: string | undefined }) {
  const shown = usePicture(picture);
  return (
    <span
      aria-hidden={true}
      className="flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-[7px] bg-ink font-semibold text-[11px] text-surface leading-none"
    >
      {shown === undefined ? (
        name.trim().charAt(0).toUpperCase()
      ) : (
        <img src={shown} alt="" className="size-full object-cover" />
      )}
    </span>
  );
}

/** The bars that stand in the list's place while its first page is read: three, in the shape of rows (WORKSPACES-006). */
function Bars() {
  return (
    <div className="flex flex-col gap-px">
      {[0, 1, 2].map((bar) => (
        <div key={bar} className="flex h-10 items-center gap-2 px-2">
          <Skeleton animationType="none" className="size-6 shrink-0 rounded-[7px]" />
          <Skeleton animationType="none" className="h-3.5 w-3/5 rounded-pill" />
        </div>
      ))}
    </div>
  );
}

/**
 * The rows of `rows`, a list box of one choice, the open workspace, a press of whose row opens its
 * workspace, and a press of the open one's changes nothing but closing the switcher (WORKSPACES-005).
 */
function Rows({ rows, ...props }: SwitcherProps & { readonly rows: readonly WorkspaceItem[] }) {
  const { open, onOpen, close } = props;
  return (
    <ListBox
      aria-label={say.workspaces}
      selectionMode="single"
      selectedKeys={open === null ? [] : [open.id]}
      onSelectionChange={(keys) => {
        // React Aria's list box takes the press of the chosen row as no choice.
        const chosen = keys === 'all' ? undefined : rows.find((row) => keys.has(row.id));
        close();
        if (chosen !== undefined && chosen.id !== open?.id) {
          onOpen(chosen);
        }
      }}
      className="p-0"
    >
      {rows.map((row) => (
        <ListBox.Item key={row.id} id={row.id} textValue={row.name} className="h-10 gap-2 px-2">
          <Tile name={row.name} picture={row.picture_url} />
          <span className="type-label-strong min-w-0 flex-1 truncate">{row.name}</span>
          <ListBox.ItemIndicator />
        </ListBox.Item>
      ))}
    </ListBox>
  );
}

/**
 * The foot of the rows: `Load more`, where there is a next page, working while it reads, with the
 * line of its wait under it, or `Couldn't load more.` with `Try again` where its read failed
 * (WORKSPACES-007, WORKSPACES-008).
 */
function Foot({ list }: { readonly list: List }) {
  const { shown, more, waitsUntil } = list;
  if (shown.kind !== 'rows' || shown.next === null) {
    return null;
  }
  const button =
    more === 'failed' ? (
      <span className="flex items-center justify-center gap-1">
        <p role="alert" className="type-meta m-0 text-red">
          {say.couldntLoadMore}
        </p>
        <Button variant="quiet" size="sm" isDisabled={waitsUntil !== null} onPress={list.loadMore}>
          {say.tryAgain}
        </Button>
      </span>
    ) : (
      <Button
        variant="quiet"
        size="sm"
        isPending={more === 'reading'}
        isDisabled={waitsUntil !== null}
        onPress={list.loadMore}
      >
        {more === 'reading' ? say.loading : say.loadMore}
      </Button>
    );
  return (
    <div className="flex flex-col items-center gap-1 py-0.5">
      {button}
      {waitsUntil === null ? null : <WaitLine until={waitsUntil} words={say.tooManyTries} />}
    </div>
  );
}

/**
 * What the switcher's dialog holds: the search field, whose focus it starts with, the label
 * `Workspaces`, with `Searching` while a search is read, and the list's place, with its foot. It
 * reads the list's first page as it is drawn, each time the switcher opens (WORKSPACES-004), and
 * again where a frame may have changed the person's workspaces (WORKSPACES-019).
 */
export function Switcher(props: SwitcherProps) {
  const list = useList();
  const { follow } = list;
  const follows = useCallback(
    (frame: Frame) => {
      if (changesTheList(frame)) {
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
  const searchFor = (next: string): void => {
    setWords(next);
    list.search(next);
  };
  const { shown } = list;
  let place = null;
  if (shown.kind === 'bars') {
    place = <Bars />;
  } else if (shown.kind === 'failed') {
    place = <FailureNote title={say.couldntLoad} failure={shown.failure} onTryAgain={list.again} />;
  } else if (shown.rows.length > 0) {
    place = <Rows {...props} rows={shown.rows} />;
  } else if (shown.search === '') {
    place = <EmptyState>{say.notInWorkspace}</EmptyState>;
  } else {
    place = (
      <EmptyState>
        <span
          aria-hidden={true}
          className="mb-2 inline-flex size-10 items-center justify-center rounded-card bg-inset text-ink-2 shadow-hairline"
        >
          <Icons.Search />
        </span>
        <span className="type-label-strong text-ink">{say.noneMatch(shown.search)}</span>
        <span>{say.checkSpelling}</span>
        <span className="mt-3 flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            onPress={() => {
              searchFor('');
              field.current?.focus();
            }}
          >
            {say.clearSearch}
          </Button>
        </span>
      </EmptyState>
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
        <span aria-hidden={true} className="type-meta font-medium text-ink-2">
          {say.workspaces}
        </span>
        <span role="status" className="type-meta flex items-center gap-2 text-ink-2">
          {list.searching ? (
            <>
              <Spinner aria-hidden={true} size="sm" />
              {say.searching}
            </>
          ) : null}
        </span>
      </div>
      {place}
      <Foot list={list} />
    </>
  );
}
