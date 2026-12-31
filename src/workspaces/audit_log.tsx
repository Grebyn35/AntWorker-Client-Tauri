// The page Audit log of the open workspace: who did what there, as `entry_list` draws a log
// (`App-07-Audit-log.dc.html`, `App-08-Audit-log-states.dc.html`), with who did it, and the filter of them
// (`Dlg-10-Filters.dc.html`).

import { type RefObject, useEffect, useRef, useState } from 'react';
import { EmptyState, Skeleton } from '../components';
import type { LoggedEntry } from '../contract';
import {
  Choice,
  ChosenFoot,
  EntriesPage,
  Filter,
  type Going,
  SearchChoices,
  useEntries,
} from '../entry_list';
import type { Page } from '../navigation';
import {
  CellBar,
  FailureNote,
  ListFoot,
  ListSearching,
  PersonPicture,
  PicturesWithin,
  send,
  useListFocus,
} from '../shell';
import { useCapabilities } from '../startup';
import { ACTIONS, sentenceOf } from './logged_actions';
import { MEMBERS, useMembersToChoose } from './members_page';
import { useMaySend, useOpenWorkspace } from './open';
import { type SomeoneNamed, usePeople } from './people';
import { say } from './words';

/** The operation that reads the workspace's log. */
const LOG = 'GET /v1/workspaces/{workspace_id}/audit-entries';

/** The IDs of the people whom an entry names: who did it, and who it was done to. */
const namedBy = ({ actor_user_id: by, target_user_id: to }: LoggedEntry): readonly (string | null)[] => [
  by,
  to,
];

/** Who did what an entry says: their picture and their name, or what is known of who can't be named. */
function Who({ someone }: { readonly someone: SomeoneNamed | null }) {
  if (someone === 'reading') {
    return <CellBar width="w-[96px]" />;
  }
  if (someone === null || typeof someone === 'string') {
    return <span className="text-ink-2">{nameOf(someone)}</span>;
  }
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <PersonPicture name={someone.name} avatar_url={someone.avatar_url} />
      <span className="min-w-0 text-ink">{someone.name}</span>
    </span>
  );
}

/** The name of `someone`, or what is said of who can't be named: nothing of who is read, or whose read failed, and that the account was deleted of `null`. */
function nameOf(someone: SomeoneNamed | null): string | null {
  switch (someone) {
    case null:
      return say.deletedAccount;
    case 'no_member':
      return say.noMember;
    case 'reading':
    case 'unknown':
      return null;
    default:
      return someone.name;
  }
}

/** What the filter of who did it takes. */
interface WhoFilterProps {
  readonly workspace: string;
  readonly chosen: ReadonlySet<string>;
  readonly onChoose: (chosen: ReadonlySet<string>) => void;
}

/** The filter of who did it: the workspace's members, of whom the person may choose several. */
function WhoFilter({ workspace, chosen, onChoose, going }: WhoFilterProps & { readonly going: Going }) {
  const words = chosen.size === 0 ? say.anyone : say.somePeople(chosen.size);
  return (
    <Filter words={words} name={say.members} going={going}>
      <Members workspace={workspace} chosen={chosen} onChoose={onChoose} />
    </Filter>
  );
}

/** What the filter of who did it holds: the search, the members, a page at a time, and how many are chosen. */
function Members({ workspace, chosen, onChoose }: WhoFilterProps) {
  const list = useMembersToChoose(workspace, () => false);
  const [words, setWords] = useState('');
  const field = useRef<HTMLInputElement>(null);
  return (
    <>
      <div className="flex flex-col gap-1">
        <SearchChoices
          name={say.searchMembers}
          words={words}
          onChange={(next) => {
            setWords(next);
            list.search(next);
          }}
          field={field}
        />
        <ListSearching searching={list.searching} />
      </div>
      <Found list={list} field={field} chosen={chosen} onChoose={onChoose} />
      <ChosenFoot count={chosen.size} onClear={() => onChoose(new Set())} />
    </>
  );
}

/** What the place of the members takes. */
interface FoundProps extends Omit<WhoFilterProps, 'workspace'> {
  readonly list: ReturnType<typeof useMembersToChoose>;
  readonly field: RefObject<HTMLInputElement | null>;
}

/** The members of the list to choose from, over its foot, or what stands in their place. */
function Found({ list, field, chosen, onChoose }: FoundProps) {
  const focus = useListFocus(field);
  const { shown } = list;
  if (shown.kind === 'bars') {
    return [0, 1, 2].map((bar) => (
      <div key={bar} className="flex h-9 items-center gap-2.5">
        <Skeleton animationType="none" className="size-6 shrink-0 rounded-pill" />
        <Skeleton animationType="none" className="h-3 w-2/5 rounded-pill" />
      </div>
    ));
  }
  if (shown.kind === 'failed') {
    return (
      <FailureNote
        title={say.couldntLoadMembers}
        failure={shown.failure}
        onTryAgain={list.again}
        focus={focus.note}
      />
    );
  }
  if (shown.rows.length === 0 && shown.next_cursor === null) {
    return (
      <EmptyState>
        <span role="status">{say.noMembersMatch(shown.asks.search)}</span>
      </EmptyState>
    );
  }
  return (
    <fieldset
      aria-label={say.members}
      className="m-0 flex max-h-[280px] min-w-0 flex-col gap-2.5 overflow-y-auto border-0 p-0"
    >
      {shown.rows.map(({ user_id: id, name, email, avatar_url }) => (
        <Choice
          key={id}
          id={id}
          chosen={chosen}
          onChoose={onChoose}
          row={id === shown.added?.user_id ? focus.addedRow : undefined}
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <PersonPicture name={name} avatar_url={avatar_url} />
            <span className="flex min-w-0 flex-col [overflow-wrap:anywhere]">
              <span>{name}</span>
              <span className="type-meta text-ink-2">{email}</span>
            </span>
          </span>
        </Choice>
      ))}
      <ListFoot list={list} focus={focus.foot} />
    </fieldset>
  );
}

/** The page Audit log of the workspace whose ID is `id`. */
function AuditLog({ id }: { readonly id: string }) {
  const { features } = useCapabilities();
  const maySend = useMaySend();
  const entries = useEntries((query) => send({ operation: LOG, path: { workspace_id: id }, query }), ACTIONS);
  const { filters, choose } = entries;
  const mayFilter = maySend(MEMBERS);
  // Who was chosen goes with the filter, which nothing on the page would say otherwise.
  useEffect(() => {
    if (!mayFilter && filters.people.size > 0) {
      choose({ people: new Set() });
    }
  }, [mayFilter, filters, choose]);
  const personOf = usePeople(id, entries.rows, namedBy);
  const someoneOf = (named: string | null) => (named === null ? null : personOf(named));
  /** The name of who an entry was done to, `null` where they can't be named, and `undefined` while they are read. */
  const targetOf = ({ target_user_id: to }: LoggedEntry): string | null | undefined => {
    const someone = someoneOf(to);
    if (someone === 'reading') {
      return undefined;
    }
    return someone === null || typeof someone === 'string' ? null : someone.name;
  };
  return (
    <EntriesPage
      entries={entries}
      words={{ title: say.auditLog, loading: say.auditLogLoading, couldntLoad: say.couldntLoadLog }}
      icon="ClipboardCheck"
      actions={ACTIONS}
      offers={(action) => {
        const [of] = action.split('.');
        const isOfFiles = of === 'file' || of === 'picture';
        return isOfFiles ? features.files === true : of !== 'invitation' || features.invitations === true;
      }}
      sentenceOf={(entry) => sentenceOf(entry, targetOf(entry))}
      who={{
        title: say.who,
        cell: ({ actor_user_id: by }) => <Who someone={someoneOf(by)} />,
        // The filter lists the members, whom a role that reads the log may not read.
        filter: mayFilter
          ? (going) => (
              <WhoFilter
                workspace={id}
                chosen={filters.people}
                onChoose={(people) => choose({ people })}
                going={going}
              />
            )
          : null,
      }}
      linesOf={({ actor_user_id: by, target_user_id: to }) => {
        const lines = [
          [say.doneBy, nameOf(someoneOf(by))],
          [say.doneTo, to === null ? null : nameOf(someoneOf(to))],
        ] as const;
        return lines.filter(([, name]) => name !== null);
      }}
    />
  );
}

/**
 * The page Audit log of the open workspace, for the window's frame's section `Workspace`, or `null` where no
 * workspace is open, or where its permissions don't let the person read its log. The page of another workspace
 * is another page: its list, its filters and the pictures of its people go as another opens (ARCH-13).
 */
export function useAuditLogPage(): Page | null {
  const read = useOpenWorkspace();
  const maySend = useMaySend();
  if (read.state !== 'read' || read.open === null || !maySend(LOG)) {
    return null;
  }
  const { id } = read.open;
  return {
    key: 'workspace_audit_log',
    icon: 'ClipboardCheck',
    words: say.auditLog,
    page: (
      <PicturesWithin key={id}>
        <AuditLog id={id} />
      </PicturesWithin>
    ),
  };
}
