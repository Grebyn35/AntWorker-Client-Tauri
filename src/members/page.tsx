// The page Members of the open workspace: its title, the search and the role filter, and the list
// of the workspace's members, a page at a time (`App-01-Members.dc.html`,
// `App-02-Members-states.dc.html`, MEMBERS-001 to MEMBERS-009).

import { type ReactNode, useRef, useState } from 'react';
import { SearchField, SegmentedControl, Skeleton, Table } from '../components';
import type { Member, Role } from '../contract';
import type { Page } from '../navigation';
import {
  FailureNote,
  type List,
  ListFoot,
  ListSearching,
  NoneMatch,
  NothingFound,
  PicturesWithin,
  type ReadPage,
  send,
  useList,
} from '../shell';
import { useSession } from '../startup';
import { useMaySend, useOpenWorkspace } from '../workspaces';
import { Bars, ROLE_WORDS, Rows } from './table';
import { say } from './words';

/** The operation that reads the members of a workspace. */
const MEMBERS = 'GET /v1/workspaces/{workspace_id}/members';

/** How many members a page of the list holds: the contract's default for `limit`. */
const PAGE = 50;

/** What the list's pages are asked for: the search, and the role that the filter chose, or `null` for every one. */
interface Asks {
  readonly search: string;
  readonly role: Role | null;
}

/** What the list is asked for as the page shows: every member. */
const EVERYONE: Asks = { search: '', role: null };

/** The roles that the filter offers, in its order, each with its words, and `null` for every one. */
const FILTERS: readonly (readonly [Role | null, string])[] = [
  [null, say.all],
  ['owner', ROLE_WORDS.owner],
  ['admin', ROLE_WORDS.admin],
  ['member', ROLE_WORDS.member],
];

/** What reads a page of the members of the workspace `workspace`. */
function readerOf(workspace: string): ReadPage<Member, Asks> {
  return async ({ search, role }, cursor) => {
    const { body } = await send({
      operation: MEMBERS,
      path: { workspace_id: workspace },
      query: {
        limit: PAGE,
        ...(search === '' ? {} : { search }),
        ...(role === null ? {} : { role }),
        ...(cursor === null ? {} : { cursor }),
      },
    });
    return body;
  };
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

/** The bars of the search field, of the role filter and of the table, while the first page is read (MEMBERS-004). */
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

/** What stands in the list's place once the first page was read: what it takes. */
interface PlaceProps {
  readonly list: List<Member, Asks>;
  readonly you: string;
  readonly clearSearch: () => void;
  readonly clearFilter: () => void;
}

/**
 * What stands in the place of `list` once its first page was read: the note where that failed
 * (MEMBERS-004), what says that the search or the role finds nobody, with the button that clears
 * it (MEMBERS-008), or the table, over its foot (MEMBERS-002, MEMBERS-005).
 */
function Place({ list, you, clearSearch, clearFilter }: PlaceProps) {
  const { shown } = list;
  if (shown.kind === 'bars') {
    return null;
  }
  if (shown.kind === 'failed') {
    return (
      <Card>
        <FailureNote title={say.couldntLoad} failure={shown.failure} onTryAgain={list.again} />
      </Card>
    );
  }
  const { rows, next_cursor, asks } = shown;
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
      <ListFoot list={list} />
    </Table.Footer>
  );
  return <Rows members={rows} you={you} foot={next_cursor === null ? undefined : foot} />;
}

/** What the page Members takes: the ID of the workspace whose members it shows, and the ID of the person who reads it. */
interface MembersProps {
  readonly workspace: string;
  readonly you: string;
}

/**
 * The page Members: its title, over the search field and the role filter, and over the list of the
 * members of `workspace`, which it reads as it is drawn. While the first page is read, bars stand in
 * the place of all but the title, so that nothing on the page can be pressed (UI-08), and what takes
 * their place fades in.
 */
function Members({ workspace, you }: MembersProps) {
  const [read] = useState(() => readerOf(workspace));
  const list = useList(read, EVERYONE);
  const [words, setWords] = useState('');
  const [role, setRole] = useState<Role | null>(null);
  const field = useRef<HTMLInputElement>(null);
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
          you={you}
          clearSearch={cleared(() => searchFor(''))}
          clearFilter={cleared(() => filterBy(null))}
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
