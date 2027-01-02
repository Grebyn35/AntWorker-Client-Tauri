// The page Members of the open workspace: its title, the search and the role filter, and the list
// of the workspace's members, a page at a time (`App-01-Members.dc.html`,
// `App-02-Members-states.dc.html`, MEMBERS-001 to MEMBERS-009), which follows the frames of the
// stream, with what the person may do with each member, and the tab and the button that the window's
// composition file gives it beside them (MEMBERS-018).

import { type ComponentProps, type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';
import { SearchField, SegmentedControl, Skeleton, Table, Tabs } from '../components';
import type { Member, Role } from '../contract';
import type { Page } from '../navigation';
import {
  type Changes,
  FailureNote,
  type List,
  ListCard,
  type ListFocus,
  ListFoot,
  ListRows,
  ListSearching,
  type ListShown,
  type LostFocus,
  NoneMatch,
  NothingFound,
  PicturesWithin,
  useChanges,
  useListFocus,
  useLosesFocus,
  useLostFocus,
} from '../shell';
import { useSession } from '../startup';
import { useMaySend, useOpenWorkspace } from '../workspaces';
import { useActions } from './changes';
import { type Asks, idOf, MEMBERS, useMembers } from './live';
import { Bars, ROLE_WORDS, Rows } from './table';
import { say } from './words';

/** The roles that the filter offers, in its order, each with its words, and `null` for every one. */
const FILTERS: readonly (readonly [Role | null, string])[] = [
  [null, say.all],
  ['owner', ROLE_WORDS.owner],
  ['admin', ROLE_WORDS.admin],
  ['member', ROLE_WORDS.member],
];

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

/** What takes the place of the page's bars, which fades in as it does, as `fades` says then, and not where its tab draws it anew (UI-09). */
function OnceRead({ fades, children }: { readonly fades: boolean; readonly children: ReactNode }) {
  const [fade] = useState(fades);
  return <div className={`${fade ? 'motion-fade-in ' : ''}flex flex-col gap-5`}>{children}</div>;
}

/** What the list's place shows but the bars: the note or the rows. */
type ShownOnceRead = Exclude<ListShown<Member, Asks>, { readonly kind: 'bars' }>;

/** What stands in the list's place once the first page was read: what it takes. */
interface PlaceProps extends Pick<ComponentProps<typeof Rows>, 'you' | 'actionsOf' | 'moving' | 'giveFocus'> {
  readonly list: List<Member, Asks>;
  readonly shown: ShownOnceRead;
  readonly clearSearch: () => void;
  readonly clearFilter: () => void;
  readonly focus: ListFocus;
  /** What holds the focus that a row, or a menu's button in one, takes with it. */
  readonly rowFocus: LostFocus;
}

/**
 * What stands in the place of `list`, which shows `shown`: the note where the first page's read failed
 * (MEMBERS-004), what says that the search or the role finds nobody, with the button that clears
 * it (MEMBERS-008), or the table, over its foot (MEMBERS-002, MEMBERS-005).
 */
function Place({ list, shown, clearSearch, clearFilter, focus, rowFocus, ...props }: PlaceProps) {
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
  const { rows, next_cursor, asks, added } = shown;
  const nobody = rows.length === 0 && next_cursor === null;
  if (nobody && asks.search !== '') {
    return (
      <ListCard>
        <NoneMatch title={say.noneMatch(asks.search)} onClear={clearSearch} focus={focus} />
      </ListCard>
    );
  }
  if (nobody && asks.role !== null) {
    return (
      <ListCard>
        <NothingFound
          icon="Group"
          title={say.nothingOfRole}
          line={say.chooseAnother}
          clear={say.clearFilter}
          onClear={clearFilter}
          focus={focus}
        />
      </ListCard>
    );
  }
  const foot = (
    <Table.Footer className="justify-center">
      <ListFoot list={list} focus={focus.foot} />
    </Table.Footer>
  );
  return (
    <ListRows focus={rowFocus}>
      <Rows
        {...props}
        members={rows}
        added={added}
        addedRow={focus.addedRow}
        focus={rowFocus}
        foot={next_cursor === null ? undefined : foot}
      />
    </ListRows>
  );
}

/** A tab of the page beside the one of the members, which another area shows there. */
interface OtherTab {
  readonly words: string;
  /** What stands beside the words, such as how many it holds, or `null`. */
  readonly count: string | null;
  /** What shows while the tab is chosen. */
  readonly panel: ReactNode;
}

/** What another area shows on the page. */
interface Beside {
  /** Its tab, or `null` where it has none for the person. */
  readonly tab: OtherTab | null;
  /** The page's main button, or `null`. */
  readonly action: ReactNode;
}

/** What that area's part takes, which draws the page with what it has for it. */
interface BesideProps {
  readonly workspace: { readonly id: string; readonly name: string };
  /** Gives focus to the search field of the members, where it shows. */
  readonly giveFocus: () => void;
  readonly children: (beside: Beside) => ReactNode;
}

/** What draws the page Members with what another area shows on it, which the window's composition file gives (ARCH-12). */
type DrawsBeside = (props: BesideProps) => ReactNode;

/** The page alone, of a window in which no other area shows anything on it. */
const Alone: DrawsBeside = ({ children }) => children({ tab: null, action: null });

/** What the two tabs take. */
interface PageTabsProps {
  readonly other: OtherTab;
  /** What the tab of the members shows. */
  readonly children: ReactNode;
}

/** The tab of the members, which is chosen as the page shows, and the other, each over what it shows. */
function PageTabs({ other, children }: PageTabsProps) {
  return (
    <Tabs variant="secondary" defaultSelectedKey="members" className="gap-5">
      <Tabs.ListContainer>
        <Tabs.List aria-label={say.members}>
          <Tabs.Tab id="members" className="w-auto">
            {say.members}
            <Tabs.Indicator />
          </Tabs.Tab>
          <Tabs.Tab id="other" className="w-auto">
            {/* A space stands between the two, which a screen reader hears as one name. */}
            <span>
              {other.count === null ? other.words : `${other.words} `}
              {other.count === null ? null : <span className="text-ink-2 tabular-nums">{other.count}</span>}
            </span>
            <Tabs.Indicator />
          </Tabs.Tab>
        </Tabs.List>
      </Tabs.ListContainer>
      <Tabs.Panel id="members" className="p-0">
        {children}
      </Tabs.Panel>
      <Tabs.Panel id="other" className="p-0">
        {other.panel}
      </Tabs.Panel>
    </Tabs>
  );
}

/** What the page shows under its title, with the tabs or without, which draws it anew as they come or go: `focus` then takes the focus that a control of it held (UI-10). */
function UnderTitle({ focus, children }: { readonly focus: LostFocus; readonly children: ReactNode }) {
  return (
    <div ref={useLosesFocus<HTMLDivElement>(focus)} className="contents">
      {children}
    </div>
  );
}

/** What the search field and the role filter take, with the list that they ask. */
interface AskingProps {
  readonly list: List<Member, Asks>;
  /** Takes the search field, the list's first control. */
  readonly field: RefObject<HTMLInputElement | null>;
  readonly words: string;
  readonly onSearch: (words: string) => void;
  readonly role: Role | null;
  readonly onFilter: (role: Role | null) => void;
}

/** The search field and the role filter, beside what says that the list searches (MEMBERS-006, MEMBERS-007). */
function Asking({ list, field, words, onSearch, role, onFilter }: AskingProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <SearchField aria-label={say.searchMembers} value={words} onChange={onSearch} className="w-[280px]">
        <SearchField.Group>
          <SearchField.SearchIcon />
          <SearchField.Input ref={field} placeholder={say.searchMembers} />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>
      <RoleFilter role={role} onChoose={onFilter} />
      <ListSearching searching={list.searching} />
    </div>
  );
}

/** What the page Members takes. */
interface MembersProps {
  /** The workspace whose members it shows. */
  readonly workspace: BesideProps['workspace'];
  /** The ID of the person who reads it. */
  readonly you: string;
  /** What draws it with what another area shows there. */
  readonly draws: DrawsBeside;
  /** What the person asked of a member that is under way, also since before the page showed. */
  readonly changes: Changes;
}

/**
 * The page Members: its title, over the search field and the role filter, and over the list of the
 * members of `workspace`, which it reads as it is drawn. While the list's place shows bars
 * (SHELL-092), bars stand in the place of the field and the filter too, so that nothing of the list can be
 * pressed (UI-08), and what takes their place fades in. The tab and the button that another area gives the page
 * stay, also over such bars, from the first time on that the members' place showed something else. What asks
 * before something is done with a member stands beside the tabs, and stays as they come or go.
 */
function Members({ workspace, you, draws: Draws, changes }: MembersProps) {
  const { list, live, moving } = useMembers(workspace.id);
  const [words, setWords] = useState('');
  const [role, setRole] = useState<Role | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const focus = useListFocus(field);
  const giveFocus = (): void => field.current?.focus();
  const underFocus = useLostFocus(giveFocus);
  const { actionsOf, dialog } = useActions({ workspace, you, live, moving, changes, giveFocus });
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
    giveFocus();
  };
  const { shown } = list;
  const [hasShown, setHasShown] = useState(false);
  if (!hasShown && shown.kind !== 'bars') {
    setHasShown(true);
  }
  const [fades, setFades] = useState(true);
  useEffect(() => setFades(shown.kind === 'bars'), [shown.kind]);
  const content =
    shown.kind === 'bars' ? (
      <ListRows focus={underFocus}>
        <LoadingBars />
      </ListRows>
    ) : (
      <OnceRead fades={fades}>
        <Asking
          list={list}
          field={field}
          words={words}
          onSearch={searchFor}
          role={role}
          onFilter={filterBy}
        />
        <Place
          list={list}
          shown={shown}
          you={you}
          actionsOf={actionsOf}
          moving={moving}
          giveFocus={giveFocus}
          clearSearch={cleared(() => searchFor(''))}
          clearFilter={cleared(() => filterBy(null))}
          focus={focus}
          rowFocus={underFocus}
        />
      </OnceRead>
    );
  return (
    <Draws workspace={workspace} giveFocus={giveFocus}>
      {({ tab, action }) => (
        <>
          <header className="flex min-h-9 items-center justify-between gap-4">
            <h1 className="type-title m-0">{say.members}</h1>
            {/* Fades in with the page's content, and not where the permission comes later. */}
            {hasShown ? <span className="motion-fade-in flex">{action}</span> : null}
          </header>
          {tab === null || !hasShown ? (
            <UnderTitle key="alone" focus={underFocus}>
              {content}
            </UnderTitle>
          ) : (
            <UnderTitle key="tabs" focus={underFocus}>
              <PageTabs other={tab}>{content}</PageTabs>
            </UnderTitle>
          )}
          {dialog}
        </>
      )}
    </Draws>
  );
}

/**
 * The page Members of the open workspace, for the window's frame's section `Workspace`, or `null`
 * where no workspace is open, or where its permissions don't let the person read its members
 * (MEMBERS-001). The page of another workspace is another page: its list, its search, its filter and
 * the pictures of its members go as another workspace opens (MEMBERS-009, ARCH-13). `draws`, where it is
 * given, draws it with what another area shows there (MEMBERS-018). What the person asked of a member goes on
 * while they look at another page, and the page says so as they come back (MEMBERS-022).
 */
export function useMembersPage(draws: DrawsBeside = Alone): Page | null {
  const read = useOpenWorkspace();
  const session = useSession();
  const maySend = useMaySend();
  const changes = useChanges();
  if (read.state !== 'read' || read.open === null || session.kind !== 'signed_in' || !maySend(MEMBERS)) {
    return null;
  }
  const { id, name } = read.open;
  return {
    key: 'members',
    icon: 'Group',
    words: say.members,
    page: (
      <PicturesWithin key={id}>
        <Members
          workspace={{ id, name }}
          you={idOf(session.session.user_id)}
          draws={draws}
          changes={changes}
        />
      </PicturesWithin>
    ),
  };
}
