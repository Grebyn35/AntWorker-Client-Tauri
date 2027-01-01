// The rows of the person's own invitations, each with `Accept` and `Decline`, as the bell's popover and No
// workspace draw them (`Nav-04-Menus.dc.html`, `Dlg-09-Notifications.dc.html`, `App-11-No-workspace.dc.html`),
// with the search and the foot of a list that holds more than a page.

import { type RefObject, useId, useLayoutEffect, useRef, useState } from 'react';
import { Button, SearchField, Skeleton } from '../components';
import type { ReceivedInvitation, Role } from '../contract';
import {
  FailureNote,
  ListFoot,
  ListSearching,
  type LostFocus,
  NoneMatch,
  rowMotion,
  useListFocus,
  useLosesFocus,
  useLostFocus,
} from '../shell';
import { Tile } from '../workspaces';
import type { Answer } from './answers';
import type { Received } from './received';
import { useUntil } from './until';
import { say } from './words';

/** The words of each role, as what the person is invited as. */
const AS_ROLE: Readonly<Record<Role, string>> = {
  owner: say.anOwner,
  admin: say.anAdmin,
  member: say.aMember,
};

/** Where the rows stand: in the bell's popover, each with when it ends and over its buttons, or on the page No workspace, each in a card beside them. */
type Place = 'popover' | 'page';

/** What the buttons of a row take. */
interface ButtonsProps {
  readonly answer: Exclude<Answer, 'void'> | null;
  /** The ID of the words that say which invitation the buttons answer. */
  readonly of: string;
  readonly onAccept: () => void;
  readonly onDecline: () => void;
  readonly focus: LostFocus;
}

/** `Accept` and `Decline`, of which the one that was pressed works, and the other takes no press, until the answer has come. */
function Buttons({ answer, of, onAccept, onDecline, focus }: ButtonsProps) {
  return (
    <span className="flex shrink-0 gap-2">
      <Button
        ref={useLosesFocus(focus)}
        variant="primary"
        size="sm"
        aria-describedby={of}
        isPending={answer === 'accepting'}
        isDisabled={answer === 'declining'}
        onPress={onAccept}
      >
        {say.accept}
      </Button>
      <Button
        ref={useLosesFocus(focus)}
        variant="secondary"
        size="sm"
        aria-describedby={of}
        isPending={answer === 'declining'}
        isDisabled={answer === 'accepting'}
        onPress={onDecline}
      >
        {say.decline}
      </Button>
    </span>
  );
}

/** What a row takes. */
interface RowProps {
  readonly invitation: ReceivedInvitation;
  readonly received: Received;
  readonly place: Place;
  readonly focus: LostFocus;
  /** Takes the row, where it is the one that a page of the list added. */
  readonly added: ((row: HTMLElement | null) => void) | undefined;
}

/** Who invited the person, as what, and, in the popover, when that ends, while the device's clock says that it hasn't. */
function Words({
  invitation: { inviter_name, role, expires_at },
  place,
}: Pick<RowProps, 'invitation' | 'place'>) {
  const until = useUntil(expires_at);
  const invited = say.invitedYou(inviter_name ?? say.someone, AS_ROLE[role]);
  return (
    <span className="type-table text-ink-2">
      {place === 'page' || until === null ? invited : `${invited} ${say.expiresIn(until)}`}
    </span>
  );
}

/**
 * The row of `invitation`: its workspace, who invited the person and as what, and the buttons by which they
 * answer it, or that it is void, once the API said so. It moves as the list says, by its own height,
 * where a table's rows have one height for all.
 */
function Row({ invitation, received, place, focus, added }: RowProps) {
  const { id, workspace_name } = invitation;
  const words = useId();
  // It holds the focus itself once `Load more` brought it (SHELL-101).
  const row = useLosesFocus<HTMLLIElement>(focus);
  useLayoutEffect(() => {
    added?.(row.current);
    return () => added?.(null);
  }, [added, row]);
  const move = received.moving.get(id);
  useLayoutEffect(() => {
    if (move !== undefined) {
      row.current?.style.setProperty('--motion-row-height', `${row.current.scrollHeight}px`);
    }
  }, [move, row]);
  const answer = received.answerOf(invitation);
  const buttons =
    answer === 'void' ? (
      <span role="alert" className="type-meta text-red">
        {say.noLongerValid}
      </span>
    ) : (
      <Buttons
        answer={answer}
        of={words}
        onAccept={() => received.accept(invitation)}
        onDecline={() => received.decline(invitation)}
        focus={focus}
      />
    );
  const said = (
    <span id={words} className="flex min-w-0 flex-col [overflow-wrap:anywhere]">
      <span className="type-label-strong text-ink">{workspace_name}</span>
      <Words invitation={invitation} place={place} />
    </span>
  );
  const tile = <Tile name={workspace_name} picture_url={undefined} className="size-7 rounded-control" />;
  return place === 'popover' ? (
    <li ref={row} tabIndex={-1} className={`shrink-0 border-line not-first:border-t ${rowMotion(move)}`}>
      <div className="flex gap-2.5 px-2 py-2.5">
        {tile}
        <div className="flex min-w-0 flex-1 flex-col items-start gap-2.5">
          {said}
          {buttons}
        </div>
      </div>
    </li>
  ) : (
    <li ref={row} tabIndex={-1} className={`shrink-0 ${rowMotion(move)}`}>
      <div className="mx-0.5 my-1 flex flex-wrap items-center gap-3 rounded-card bg-surface px-3.5 py-3 shadow-card">
        {tile}
        <div className="min-w-[140px] flex-1">{said}</div>
        {buttons}
      </div>
    </li>
  );
}

/** The bars of two rows, in their shape (SHELL-092). */
function Bars() {
  return [0, 1].map((bar) => (
    <div key={bar} className="flex gap-2.5 px-2 py-2.5">
      <Skeleton animationType="none" className="size-7 shrink-0 rounded-control" />
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 pt-1">
        <Skeleton animationType="none" className="h-2.5 w-2/5 rounded-pill" />
        <Skeleton animationType="none" className="h-2.5 w-4/5 rounded-pill" />
      </div>
    </div>
  ));
}

/** The search field of `list`, whose `words` a change gives `onChange`, over what says that it is read, with `field`, its ref. */
function Search({
  list,
  words,
  onChange,
  field,
  focus,
}: {
  readonly list: Received['list'];
  readonly words: string;
  readonly onChange: (words: string) => void;
  readonly field: RefObject<HTMLInputElement | null>;
  readonly focus: LostFocus;
}) {
  return (
    <div ref={useLosesFocus<HTMLDivElement>(focus)} className="flex flex-col gap-1">
      <SearchField aria-label={say.searchReceived} value={words} onChange={onChange}>
        <SearchField.Group>
          <SearchField.SearchIcon />
          <SearchField.Input ref={field} placeholder={say.searchByWorkspace} />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>
      <ListSearching searching={list.searching} />
    </div>
  );
}

/** What the list takes. */
interface ReceivedListProps {
  readonly received: Received;
  readonly place: Place;
  /** Gives focus on where the last control of the list on a page went with it. The popover takes it itself (SHELL-160). */
  readonly giveFocus?: () => void;
}

/**
 * The list of `received`: still bars while its first page is read, the note where that failed, and then the rows,
 * over the foot that reads the next page, or what says that a search finds none. The search field stands over
 * them from the first page on that has a next one (`Dlg-09-Notifications.dc.html`, "More than fit"). Where no
 * invitation waits, the popover says so, and the page shows nothing of them. In the popover, focus goes to the
 * list's first control as it first shows.
 */
export function ReceivedList({ received, place, giveFocus }: ReceivedListProps) {
  const { list, rows, isNone } = received;
  const { shown } = list;
  const [hasSearch, setHasSearch] = useState(false);
  const [words, setWords] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  /** Gives focus to the list's first control that takes it, the search field or the first button of the rows, once it shows one. */
  const giveOn = (): void => {
    if (shown.kind !== 'bars') {
      const first = field.current ?? holder.current?.querySelector<HTMLElement>('li button:not(:disabled)');
      if (first) {
        first.focus();
      } else {
        giveFocus?.();
      }
    }
  };
  // Where the list shows no control, as where its one row is void, the focus that one held stays where it is.
  const hasNoControl =
    shown.kind === 'rows' && !hasSearch && rows.every((row) => received.answerOf(row) === 'void');
  const focus = useListFocus(giveOn, hasNoControl);
  const rowFocus = useLostFocus(giveOn, hasNoControl);
  const opened = useRef(place === 'popover');
  useLayoutEffect(() => {
    if (opened.current && shown.kind !== 'bars') {
      // The popover itself holds it until then: it closes as the focus leaves it.
      opened.current = false;
      giveOn();
    }
  });
  if (!hasSearch && shown.kind === 'rows' && shown.next_cursor !== null) {
    setHasSearch(true);
  }
  const searchFor = (next: string): void => {
    setWords(next);
    list.search(next);
  };
  let content = null;
  if (shown.kind === 'bars') {
    content = <Bars />;
  } else if (shown.kind === 'failed') {
    content = (
      <FailureNote
        title={say.couldntLoadYours}
        failure={shown.failure}
        onTryAgain={list.again}
        focus={focus.note}
      />
    );
  } else if (isNone) {
    content = (
      <p role="status" className="type-ui m-0 px-2 pb-2.5 text-ink-2">
        {say.nothingWaits}
      </p>
    );
  } else if (rows.length === 0 && shown.next_cursor === null) {
    content = (
      <NoneMatch
        title={say.noneMatch(shown.asks.search)}
        onClear={() => {
          searchFor('');
          // The button that clears goes with what it stood in, so focus goes to the list's first control.
          field.current?.focus();
        }}
        focus={focus}
      />
    );
  } else {
    content = (
      <ul aria-label={say.invitations} className="m-0 flex list-none flex-col p-0">
        {rows.map((invitation) => (
          <Row
            key={invitation.id}
            invitation={invitation}
            received={received}
            place={place}
            focus={rowFocus}
            added={invitation.id === shown.added?.id ? focus.addedRow : undefined}
          />
        ))}
      </ul>
    );
  }
  // Where none waits, the page shows nothing of them but the field of a search that is typed or read.
  const isLeftOut = place === 'page' && isNone;
  return isLeftOut && !list.searching ? null : (
    <div ref={holder} className="flex w-full flex-col gap-1 text-left">
      {place === 'page' && !isNone ? (
        <h2 className="type-table m-0 mt-1 text-ink-2">{say.invitations}</h2>
      ) : null}
      {hasSearch && shown.kind !== 'bars' ? (
        <Search list={list} words={words} onChange={searchFor} field={field} focus={rowFocus} />
      ) : null}
      {isLeftOut ? null : content}
      <ListFoot list={list} focus={focus.foot} />
    </div>
  );
}
