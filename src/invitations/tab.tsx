// The tab Invitations of the page Members: the search, and the list of the workspace's invitations, a page at a
// time (`App-03-Invitations.dc.html`, `App-04-Invitations-states.dc.html`), which follows the frames of the
// stream.

import { type Ref, useCallback, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { Button, EmptyState, Icons, SearchField, Skeleton, Table } from '../components';
import type { Invitation } from '../contract';
import {
  FailureNote,
  ListCard,
  type ListFocus,
  ListFoot,
  ListRows,
  ListSearching,
  type ListShown,
  type LiveList,
  type LostFocus,
  NoneMatch,
  useListFocus,
  useLosesFocus,
  useLostFocus,
} from '../shell';
import { usePeople } from '../workspaces';
import { useActions } from './changes';
import { type Asks, useInvitations } from './live';
import { Bars, Rows } from './table';
import { say } from './words';

/** What the tab gives what stands around it, while it shows. */
export interface ShownList {
  /** The number of a request that is about to be sent, with what takes the invitation that it was answered with (SHELL-159). */
  readonly sends: () => number;
  readonly answered: (invitation: Invitation, at: number) => void;
}

/** What the tab takes. */
interface TabProps {
  /** The ID of the workspace. */
  readonly workspace: string;
  /** What opens the dialog that invites someone, by the button that was pressed, or `null` where the person may invite nobody. */
  readonly onInvite: ((button: Element) => void) | null;
  /** Counts the invitations again. */
  readonly countAgain: () => void;
  /** Takes the search field, the list's first control, as it comes and as it goes. It is the same at each drawing. */
  readonly takesField: (field: HTMLInputElement | null) => void;
  /** Gives focus on, to the search field of the tab, or of the members once the tab has gone. */
  readonly giveFocus: () => void;
  /** Takes what the tab gives while it shows. */
  readonly ref: Ref<ShownList>;
}

/** The IDs of who invited the person whom an invitation is to. */
const inviterOf = ({ inviter_id: id }: Invitation): readonly (string | null)[] => [id];

/** No invitations, of a list that shows none. */
const NONE: readonly never[] = [];

/** What stands in the list's place where no invitation waits: what will show there, and the button that invites the first, where the person may (`App-04`, "None waiting"). */
function NoneWaiting({ onInvite, focus }: Pick<TabProps, 'onInvite'> & { readonly focus: LostFocus }) {
  return (
    <EmptyState>
      <span className="mb-2 inline-flex size-10 items-center justify-center rounded-card bg-inset text-ink-2 shadow-hairline">
        <Icons.MailOut />
      </span>
      <span role="status" className="flex flex-col items-center gap-1">
        <span className="type-label-strong text-ink">{say.noneWaiting}</span>
        {onInvite === null ? null : <span>{say.showHere}</span>}
      </span>
      {onInvite === null ? null : <InviteFirst onInvite={onInvite} focus={focus} />}
    </EmptyState>
  );
}

/** The button that invites the first, which goes as an invitation comes. */
function InviteFirst({
  onInvite,
  focus,
}: {
  readonly onInvite: (button: Element) => void;
  readonly focus: LostFocus;
}) {
  return (
    <span className="mt-3 flex">
      <Button
        ref={useLosesFocus(focus)}
        variant="primary"
        size="sm"
        onPress={({ target }) => onInvite(target)}
      >
        {say.invitePeople}
      </Button>
    </span>
  );
}

/** What the list's place shows but the bars: the note or the rows. */
type ShownOnceRead = Exclude<ListShown<Invitation, Asks>, { readonly kind: 'bars' }>;

/** What stands in the list's place once the first page was read: what it takes. */
interface PlaceProps extends Pick<TabProps, 'workspace' | 'onInvite' | 'countAgain'> {
  readonly held: LiveList<Invitation, Asks>;
  readonly shown: ShownOnceRead;
  readonly clearSearch: () => void;
  readonly giveFocus: () => void;
  readonly focus: ListFocus;
  readonly rowFocus: LostFocus;
}

/**
 * What stands in the place of the list: the note where the first page's read failed, what says that the search
 * finds none or that none waits, or the table, over its foot, with the confirmation of one that is cancelled.
 */
function Place({
  workspace,
  onInvite,
  countAgain,
  held: { list, live, moving },
  shown,
  clearSearch,
  giveFocus,
  focus,
  rowFocus,
}: PlaceProps) {
  const rows = shown.kind === 'rows' ? shown.rows : NONE;
  const personOf = usePeople(workspace, rows, inviterOf);
  const { actionsOf, dialog } = useActions({ workspace, live, countAgain, giveFocus });
  let place = null;
  if (shown.kind === 'failed') {
    place = (
      <ListCard>
        <FailureNote
          title={say.couldntLoad}
          failure={shown.failure}
          onTryAgain={list.again}
          focus={focus.note}
        />
      </ListCard>
    );
  } else if (rows.length > 0 || shown.next_cursor !== null) {
    const foot = (
      <Table.Footer className="justify-center">
        <ListFoot list={list} focus={focus.foot} />
      </Table.Footer>
    );
    place = (
      <ListRows focus={rowFocus}>
        <Rows
          invitations={rows}
          actionsOf={actionsOf}
          personOf={personOf}
          moving={moving}
          added={shown.added}
          addedRow={focus.addedRow}
          giveFocus={giveFocus}
          focus={rowFocus}
          foot={shown.next_cursor === null ? undefined : foot}
        />
      </ListRows>
    );
  } else {
    place = (
      <ListCard>
        {shown.asks.search === '' ? (
          <NoneWaiting onInvite={onInvite} focus={focus.note} />
        ) : (
          <NoneMatch title={say.noneMatch(shown.asks.search)} onClear={clearSearch} focus={focus} />
        )}
      </ListCard>
    );
  }
  return (
    <>
      {place}
      {dialog}
    </>
  );
}

/**
 * The tab: the search field over the list of the invitations of `workspace`, which it reads as it is drawn.
 * While the list's place shows bars (SHELL-092), a bar stands in the search field's place, and what takes
 * their place fades in.
 */
export function InvitationsTab({ workspace, onInvite, countAgain, takesField, giveFocus, ref }: TabProps) {
  const held = useInvitations(workspace);
  const { list, live } = held;
  const [words, setWords] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const focus = useListFocus(field);
  const toField = (): void => field.current?.focus();
  const rowFocus = useLostFocus(toField);
  const isLost = focus.note.lost || focus.foot.lost || rowFocus.lost;
  /** What gives on the focus that the list still holds for its next control, as `Try again` leaves it while its read goes on, as the tab goes. */
  const goes = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    goes.current = isLost ? giveFocus : null;
  });
  useLayoutEffect(() => () => goes.current?.(), []);
  useImperativeHandle(ref, () => ({ sends: live.sends, answered: live.answered }));
  const fieldComes = useCallback(
    (input: HTMLInputElement | null): void => {
      field.current = input;
      takesField(input);
    },
    [takesField],
  );
  const searchFor = (next: string): void => {
    setWords(next);
    list.search(next);
  };
  const { shown } = list;
  if (shown.kind === 'bars') {
    return (
      <div className="flex flex-col gap-5">
        <Skeleton animationType="none" className="h-9 w-[280px] rounded-control" />
        <ListRows focus={rowFocus}>
          <Bars />
        </ListRows>
      </div>
    );
  }
  return (
    <div className="motion-fade-in flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <SearchField
          aria-label={say.searchInvitations}
          value={words}
          onChange={searchFor}
          className="w-[280px]"
        >
          <SearchField.Group>
            <SearchField.SearchIcon />
            <SearchField.Input ref={fieldComes} placeholder={say.searchInvitations} />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>
        <ListSearching searching={list.searching} />
      </div>
      <Place
        workspace={workspace}
        onInvite={onInvite}
        countAgain={countAgain}
        held={held}
        shown={shown}
        clearSearch={() => {
          searchFor('');
          // The button that clears goes with what it stood in, so focus goes to the list's first control.
          toField();
        }}
        giveFocus={giveFocus}
        focus={focus}
        rowFocus={rowFocus}
      />
    </div>
  );
}
