// The parts that every list draws alike, of what `useList` holds: its foot, with `Load more`, the
// line `Searching`, what tells where the focus of its rows goes, the card and the bars of its place, and
// what stands there where nothing was found (`App-02-Members-states.dc.html`, UI-08, ADR-0060).

import { type ReactNode, useCallback, useState } from 'react';
import { Button, EmptyState, type IconName, Icons, Skeleton, Spinner } from '../components';
import { type ListFocus, type LostFocus, useLosesFocus } from './focus';
import type { List, ListAsks, ListMore } from './list';
import { WaitLine } from './wait';
import { say } from './words';

/** What the foot of a list takes: the list, and what the list holds of the focus of the foot's button (the foot's of `useListFocus`). */
interface ListFootProps<Item, Asks extends ListAsks> {
  readonly list: List<Item, Asks>;
  readonly focus: LostFocus;
}

/**
 * The foot of `list`: `Load more`, where there is a next page, working while it reads, with the
 * line of its wait under it, or `Couldn't load more.` with `Try again` where its read failed, and
 * nothing where there is no next page. Its button tells `focus` where it goes with focus.
 */
export function ListFoot<Item, Asks extends ListAsks>({ list, focus }: ListFootProps<Item, Asks>) {
  const { shown } = list;
  return shown.kind === 'rows' && shown.next_cursor !== null ? <Foot list={list} focus={focus} /> : null;
}

/** The words of the foot's button, where the read of the next page is as {@link ListMore} says. */
const FOOT_WORDS: Readonly<Record<ListMore, string>> = {
  idle: say.loadMore,
  reading: say.loading,
  failed: say.tryAgainButton,
};

/** The foot of a list that has a next page: one button, whose words change, so that it keeps the focus that it holds. */
function Foot<Item, Asks extends ListAsks>({ list, focus }: ListFootProps<Item, Asks>) {
  const { more, waitsUntil } = list;
  const button = useLosesFocus(focus);
  return (
    <div className="flex flex-col items-center gap-1 py-0.5">
      <span className="flex items-center justify-center gap-1">
        {more === 'failed' ? (
          <p role="alert" className="type-meta m-0 text-red">
            {say.couldntLoadMore}
          </p>
        ) : null}
        <Button
          ref={button}
          variant="quiet"
          size="sm"
          isPending={more === 'reading'}
          isWaiting={waitsUntil !== null}
          onPress={list.loadMore}
        >
          {FOOT_WORDS[more]}
        </Button>
      </span>
      {waitsUntil === null ? null : <WaitLine until={waitsUntil} words={say.tooManyTries} />}
    </div>
  );
}

/**
 * The status of a list that searches: `Searching` beside the spinner while `searching` is true,
 * which a screen reader hears by its words alone, and a status with nothing in it otherwise.
 */
export function ListSearching({ searching }: { readonly searching: boolean }) {
  return (
    <span role="status" className="type-meta flex items-center gap-2 text-ink-2">
      {searching ? (
        <>
          <Spinner aria-hidden={true} size="sm" />
          {say.searching}
        </>
      ) : null}
    </span>
  );
}

/** What holds the table of a list's rows, or of its bars, `children`, and tells `focus` where it goes while a row, or what stands in one, holds the focus, as where the last row goes or a note takes its place (SHELL-161). The foot's button, which stands in the table too, tells its own (SHELL-101). */
export function ListRows({
  focus: { lost, lose },
  children,
}: {
  readonly focus: LostFocus;
  readonly children: ReactNode;
}) {
  const ofRow = useCallback(
    (stood: Element | null): void => {
      if (document.activeElement?.closest('[role="grid"]')) {
        lose(stood);
      }
    },
    [lose],
  );
  return (
    <div ref={useLosesFocus<HTMLDivElement>({ lost, lose: ofRow })} className="contents">
      {children}
    </div>
  );
}

/** The card that stands in the place of a list's table, around `children`, such as the note of its failure. */
export function ListCard({ children }: { readonly children: ReactNode }) {
  return <div className="flex justify-center rounded-card bg-surface py-4 shadow-card">{children}</div>;
}

/** A still bar of the width `width`, a class, in the shape of a line of a cell, in a row that loads. */
export function CellBar({ width }: { readonly width: string }) {
  return <Skeleton animationType="none" className={`h-2.5 max-w-full rounded-pill ${width}`} />;
}

/**
 * `value`, a text of a row, which fades in each time that it takes the place of another
 * (`Motion-02-Moments.dc.html`), also where it moves as it does, as onto the button of a menu, which
 * `isOnButton` says, and not where it moves alone.
 */
export function useChangingText(value: string, isOnButton = false): ReactNode {
  const [shown, setShown] = useState({ value, isOnButton, changed: false });
  if (value !== shown.value || isOnButton !== shown.isOnButton) {
    setShown({ value, isOnButton, changed: value !== shown.value });
  }
  return (
    <span key={value} className={shown.changed ? 'motion-fade-in' : undefined}>
      {value}
    </span>
  );
}

/** A text of a row, as {@link useChangingText} gives it. */
export function ChangingText({ value }: { readonly value: string }) {
  return useChangingText(value);
}

/** What a list says in its place where nothing was found, with the button that goes back. */
interface NothingFoundProps {
  readonly icon: IconName;
  /** What was asked for, such as `No workspaces match “zoe”`. */
  readonly title: string;
  /** What the person can do, such as `Check the spelling, or clear the search.` */
  readonly line: string;
  /** The words of the button. */
  readonly clear: string;
  /** What a press of the button does, such as emptying the search. */
  readonly onClear: () => void;
  /** What the list holds of the focus of its buttons, of which the button's goes with the note's as it goes, as where a frame brings an item (SHELL-103). */
  readonly focus: ListFocus;
}

/**
 * What stands in a list's place where nothing was found: the icon in its tile, the title and the
 * line, as a status, since they are what came of a search or of a filter (UI-11), and the button.
 */
export function NothingFound({ icon, title, line, clear, onClear, focus }: NothingFoundProps) {
  const Shown = Icons[icon];
  return (
    <EmptyState>
      <span className="mb-2 inline-flex size-10 items-center justify-center rounded-card bg-inset text-ink-2 shadow-hairline">
        <Shown />
      </span>
      <span role="status" className="flex flex-col items-center gap-1">
        <span className="type-label-strong text-ink">{title}</span>
        <span>{line}</span>
      </span>
      <span className="mt-3 flex gap-2">
        <Button ref={useLosesFocus(focus.note)} variant="secondary" size="sm" onPress={onClear}>
          {clear}
        </Button>
      </span>
    </EmptyState>
  );
}

/**
 * What stands in a list's place where the search that it was read with found nothing: `title`,
 * which is the area's, over the line and the button `Clear search`, a press of which calls
 * `onClear`.
 */
export function NoneMatch(props: Pick<NothingFoundProps, 'title' | 'onClear' | 'focus'>) {
  return <NothingFound icon="Search" line={say.checkSpelling} clear={say.clearSearch} {...props} />;
}
