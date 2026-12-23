// The page Members of the open workspace: its title, the search and the role filter, and the list
// of the workspace's members, a page at a time (`App-01-Members.dc.html`,
// `App-02-Members-states.dc.html`, MEMBERS-001 to MEMBERS-009), which follows the frames of the
// stream.

import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { SearchField, SegmentedControl, Skeleton, Table } from '../components';
import type { Member, Role } from '../contract';
import type { Page } from '../navigation';
import {
  FailureNote,
  type List,
  type ListFocus,
  ListFoot,
  ListSearching,
  type ListShown,
  NoneMatch,
  NothingFound,
  PicturesWithin,
  useList,
  useListFocus,
} from '../shell';
import { useFrames, useSession } from '../startup';
import { useMaySend, useOpenWorkspace } from '../workspaces';
import { type Asks, idOf, Live, MEMBERS, type Move } from './live';
import { Bars, ROLE_WORDS, Rows } from './table';
import { say } from './words';

/** What the list is asked for as the page shows: every member. */
const EVERYONE: Asks = { search: '', role: null };

/** The roles that the filter offers, in its order, each with its words, and `null` for every one. */
const FILTERS: readonly (readonly [Role | null, string])[] = [
  [null, say.all],
  ['owner', ROLE_WORDS.owner],
  ['admin', ROLE_WORDS.admin],
  ['member', ROLE_WORDS.member],
];

/**
 * The list of the members of `workspace`, whose pages it reads as it is drawn, and which the frames
 * of the stream change as they arrive, with how each row that moves does (ARCH-13, MEMBERS-010 to
 * MEMBERS-017).
 */
function useMembers(workspace: string): readonly [List<Member, Asks>, ReadonlyMap<string, Move>] {
  const [moves, draw] = useState<ReadonlyMap<string, Move>>(new Map());
  const [live] = useState(() => new Live(workspace, draw));
  const list = useList(live.readPage, EVERYONE, ({ user_id }) => idOf(user_id));
  const { change, follow, now } = list;
  // Attached in the commit that draws the page, as its frames are asked for.
  useLayoutEffect(() => live.attach({ change, follow, now }), [live, change, follow, now]);
  useFrames('member.joined', live.frame);
  useFrames('member.left', live.frame);
  useFrames('member.removed', live.frame);
  useFrames('member.role_changed', live.frame);
  useFrames('member.updated', live.frame);
  useFrames('workspace.transferred', live.frame);
  useFrames('stream.opened', live.frame);
  return [list, moves];
}

/** The card that stands in the table's place, around `children`. */
function Card({ children }: { readonly children: ReactNode }) {
  return <div className="flex justify-center rounded-card bg-surface py-4 shadow-card">{children}</div>;
}

/** The role filter, of which `role` is chosen, and a press of another calls `onChoose` with it (MEMBERS-007). */
function RoleFilter({
  role,
  onChoose,
}: {
  readonly role: Role | null;
  readonly onChoose: (role: Role | null) => void;
}) {
  const choose = (words: string): void => {
    const chosen = FILTERS.find(([, each]) => each === words)?.[0] ?? null;
    if (chosen !== role) {
      onChoose(chosen);
    }
  };
  return (
    <fieldset aria-label={say.role} className="m-0 min-w-0 border-0 p-0">
      <SegmentedControl
        options={FILTERS.map(([, words]) => words)}
        value={role === null ? say.all : ROLE_WORDS[role]}
        onChange={choose}
      />
    </fieldset>
  );
}

/** The bars of the search field, of the role filter and of the table, while the list's place shows bars (SHELL-092, MEMBERS-004). */
function LoadingBars() {
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Skeleton animationType="none" className="h-9 w-[280px] rounded-control" />
        <Skeleton animationType="none" className="h-8 w-[300px] rounded-pill" />
      </div>
      <Bars />
    </>
  );
}

/** What the list's place shows but the bars: the note or the rows. */
type ShownOnceRead = Exclude<ListShown<Member, Asks>, { readonly kind: 'bars' }>;

/** What stands in the list's place once the first page was read: what it takes. */
interface PlaceProps {
  readonly list: List<Member, Asks>;
  readonly shown: ShownOnceRead;
  readonly you: string;
  readonly moves: ReadonlyMap<string, Move>;
  readonly clearSearch: () => void;
  readonly clearFilter: () => void;
  readonly focus: ListFocus;
}

/**
 * What stands in the place of `list`, which shows `shown`: the note where the first page's read failed
 * (MEMBERS-004), what says that the search or the role finds nobody, with the button that clears
 * it (MEMBERS-008), or the table, over its foot (MEMBERS-002, MEMBERS-005).
 */
function Place({ list, shown, clearSearch, clearFilter, focus, ...props }: PlaceProps) {
  if (shown.kind === 'failed') {
    return (
      <Card>
        <FailureNote
          title={say.couldntLoad}
          failure={shown.failure}
          onTryAgain={list.again}
          focus={focus.note}
        />
      </Card>
    );
  }
  const { rows, next_cursor, asks, added } = shown;
  const nobody = rows.length === 0 && next_cursor === null;
  if (nobody && asks.search !== '') {
    return (
      <Card>
        <NoneMatch title={say.noneMatch(asks.search)} onClear={clearSearch} />
      </Card>
    );
  }
  if (nobody && asks.role !== null) {
    return (
      <Card>
        <NothingFound
          icon="Group"
          title={say.nothingOfRole}
          line={say.chooseAnother}
          clear={say.clearFilter}
          onClear={clearFilter}
        />
      </Card>
    );
  }
  const foot = (
    <Table.Footer className="justify-center">
      <ListFoot list={list} focus={focus.foot} />
    </Table.Footer>
  );
  return (
    <Rows
      {...props}
      members={rows}
      added={added}
      addedRow={focus.addedRow}
      foot={next_cursor === null ? undefined : foot}
    />
  );
}

/** What the page Members takes: the ID of the workspace whose members it shows, and the ID of the person who reads it. */
interface MembersProps {
  readonly workspace: string;
  readonly you: string;
}

/**
 * The page Members: its title, over the search field and the role filter, and over the list of the
 * members of `workspace`, which it reads as it is drawn. While the list's place shows bars
 * (SHELL-092), bars stand in the place of all but the title, so that nothing on the page can be pressed (UI-08), and what takes
 * their place fades in.
 */
function Members({ workspace, you }: MembersProps) {
  const [list, moves] = useMembers(workspace);
  const [words, setWords] = useState('');
  const [role, setRole] = useState<Role | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const focus = useListFocus(field);
  const searchFor = (next: string): void => {
    setWords(next);
    list.search(next);
  };
  const filterBy = (next: Role | null): void => {
    setRole(next);
    list.filter({ role: next });
  };
  // The button that clears goes with what it stood in, so focus goes to the list's first control.
  const cleared = (clear: () => void) => () => {
    clear();
    field.current?.focus();
  };
  const { shown } = list;
  const title = (
    <header className="flex min-h-9 items-center">
      <h1 className="type-title m-0">{say.members}</h1>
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
          <SearchField
            aria-label={say.searchMembers}
            value={words}
            onChange={searchFor}
            className="w-[280px]"
          >
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input ref={field} placeholder={say.searchMembers} />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
          <RoleFilter role={role} onChoose={filterBy} />
          <ListSearching searching={list.searching} />
        </div>
        <Place
          list={list}
          shown={shown}
          you={you}
          moves={moves}
          clearSearch={cleared(() => searchFor(''))}
          clearFilter={cleared(() => filterBy(null))}
          focus={focus}
        />
      </div>
    </>
  );
}

/**
 * The page Members of the open workspace, for the window's frame's section `Workspace`, or `null`
 * where no workspace is open, or where its permissions don't let the person read its members
 * (MEMBERS-001). The page of another workspace is another page: its list, its search, its filter and
 * the pictures of its members go as another workspace opens (MEMBERS-009, ARCH-13).
 */
export function useMembersPage(): Page | null {
  const read = useOpenWorkspace();
  const session = useSession();
  const maySend = useMaySend();
  if (read.state !== 'read' || read.open === null || session.kind !== 'signed_in' || !maySend(MEMBERS)) {
    return null;
  }
  const { id } = read.open;
  return {
    key: 'members',
    icon: 'Group',
    words: say.members,
    page: (
      <PicturesWithin key={id}>
        <Members workspace={id} you={session.session.user_id} />
      </PicturesWithin>
    ),
  };
}
