// What the window tests of a list whose pages `shell`'s `useList` reads share (TEST-07): a
// failure of each kind of its reads, the cursors of its pages, the queries of its first and its second page and of a read with a search, how a test
// changes the search or types in it while the search waits, and a list of the names of the person's
// workspaces, which `shell`'s own tests draw and which shows what `useList` holds, on a stand-in
// whose reads of the list the test gives. This file uses `shell` and `components` alone, so that the
// tests of `shell` reach no other area through it.

import { screen, waitFor, within } from '@testing-library/dom';
import type userEvent from '@testing-library/user-event';
import { act, type ReactElement, useEffect, useRef, useState } from 'react';
import { afterEach, expect, vi } from 'vitest';
import type { WorkspaceItem } from '../../src/contract';
import {
  FailureNote,
  type List,
  ListFoot,
  ListSearching,
  NoneMatch,
  type ReadPage,
  send,
  useList,
  useListFocus,
} from '../../src/shell';
import { failuresOfEachKind, INTERNAL_ERROR } from './answers';
import { moveClock, personWithClock } from './clock';
import { draw } from './draw';
import { type Reply, type StandInShell, shellTakingLines } from './shell';
import { ACME, LIST, SIDE_PROJECT, workspacesPage, workspacesRead } from './workspaces';

/**
 * A failure of each kind that ARCH-05 names, as `failuresOfEachKind` gives them, of a read of the
 * person's workspaces, of a workspace by its ID, of its members or its files, or of one of either, for
 * each of which the copy documents the refusal `request.second_factor_setup_required` that an area answers.
 */
export const FAILURES = failuresOfEachKind('request.second_factor_setup_required');

/** The cursor of the list's second page, of the 38 characters that the contract's `cursor` takes. */
export const SECOND = 'cursor_of_the_second_page_of_the_list1';

/** The cursor of the list's third page. */
export const THIRD = 'cursor_of_the_third_page_of_the_list12';

/** The query of a read of the list's first page with no search. */
export const FIRST_PAGE = { operation: LIST, query: { limit: 50 } };

/** The query of a read of the list's second page with no search. */
export const NEXT_PAGE = { operation: LIST, query: { ...FIRST_PAGE.query, cursor: SECOND } };

/**
 * The query of a read of the list's first page with the search `words`, or, where `cursor` is
 * given, of the page that it names, with that search.
 */
export function searchOf(words: string, cursor?: string) {
  return {
    operation: LIST,
    query: { ...FIRST_PAGE.query, search: words, ...(cursor === undefined ? {} : { cursor }) },
  };
}

/**
 * Has `change`, what a person whose timers the test moves ({@link personWithClock}) does to a
 * list's search field, such as typing in it, change its words, then moves the clock by the 300
 * milliseconds that the search waits, so that the read of the field's words is sent (SHELL-095),
 * and gives the real clock back.
 */
export async function changeTheSearch(
  change: (person: ReturnType<typeof userEvent.setup>) => Promise<void>,
): Promise<void> {
  const person = personWithClock();
  try {
    await change(person);
    moveClock(300);
  } finally {
    vi.useRealTimers();
  }
}

/**
 * Has a person whose timers the test moves ({@link personWithClock}) type `words` in `field`, a
 * list's search field, then moves the clock by 100 milliseconds, less than the 300 that the search
 * waits after a change (SHELL-095), so that the read of the field's words is not sent yet: gives
 * the person. The test gives the real clock back.
 */
export async function typeInWhileTheSearchWaits(
  field: HTMLElement,
  words: string,
): Promise<ReturnType<typeof userEvent.setup>> {
  const person = personWithClock();
  await person.type(field, words);
  moveClock(100);
  return person;
}

/** What the list of the names is asked for: the search, and how many a page holds, which its filter chooses. */
interface NamesAsks {
  readonly search: string;
  readonly limit: number;
}

/** What the list of the names is asked for as it is drawn. */
const EVERY_NAME: NamesAsks = { search: '', limit: 50 };

/** Reads a page of the names, as an area gives `useList` its operation. */
const readPage: ReadPage<WorkspaceItem, NamesAsks> = async ({ search, limit }, cursor) => {
  const { body } = await send({
    operation: LIST,
    query: { limit, ...(search === '' ? {} : { search }), ...(cursor === null ? {} : { cursor }) },
  });
  const settles = settle;
  return settles === undefined ? body : { ...body, settle: (rows) => settles([...rows, ...body.items]) };
};

/** What `useList` last gave the list of the names, while it is drawn. */
let held: List<WorkspaceItem, NamesAsks> | null = null;

/** What an area makes of the names once a page's came under those that showed. */
type Settles = (names: readonly WorkspaceItem[]) => readonly WorkspaceItem[];

/** What a test has the list of the names make of its names as a page comes, or `undefined` for nothing. */
let settle: Settles | undefined;

/** Has each page of the list of the names that is read from here on, until the test ends, settle the names by `settles`. */
export function settleNames(settles: Settles): void {
  settle = settles;
}

afterEach(() => {
  settle = undefined;
});

/** The list of the names, as `useList` gives it to the area that draws it. Throws where none is drawn. */
export function namesHeld(): List<WorkspaceItem, NamesAsks> {
  if (held === null) {
    throw new Error('no list of the names is drawn');
  }
  return held;
}

/**
 * The list of the names, as an area draws one of what `useList` holds: its search field, `Searching`,
 * and in its place `Bars`, the note `Couldn't load the names`, the names, `No names` or what `shell`
 * shows where a search finds nothing, over its foot, with a button that has it follow a frame, and
 * one that chooses its filter, pages of 100. Where `fieldWaits` is true, the search field shows with
 * no `Bars`, as on a page whose bars stand in the place of all but its title.
 */
function Names({ fieldWaits = false }: { readonly fieldWaits?: boolean }) {
  const list = useList(readPage, EVERY_NAME, ({ id }) => id);
  held = list;
  useEffect(
    () => () => {
      held = null;
    },
    [],
  );
  const field = useRef<HTMLInputElement>(null);
  const focus = useListFocus(field);
  const [words, setWords] = useState('');
  const searchFor = (next: string): void => {
    setWords(next);
    list.search(next);
  };
  const { shown } = list;
  let place = null;
  if (shown.kind === 'bars') {
    place = <p>Bars</p>;
  } else if (shown.kind === 'failed') {
    place = (
      <FailureNote
        title="Couldn't load the names"
        failure={shown.failure}
        onTryAgain={list.again}
        focus={focus.note}
      />
    );
  } else if (shown.rows.length > 0) {
    place = (
      <ul aria-label="Names">
        {shown.rows.map(({ id, name }) => (
          <li key={id} ref={id === shown.added?.id ? focus.addedRow : undefined} tabIndex={-1}>
            {name}
          </li>
        ))}
      </ul>
    );
  } else if (shown.asks.search === '') {
    place = <p>No names</p>;
  } else {
    place = (
      <NoneMatch
        title={`No names match “${shown.asks.search}”`}
        onClear={() => searchFor('')}
        focus={focus.note}
      />
    );
  }
  return (
    <main>
      <h1>Names</h1>
      {fieldWaits && shown.kind === 'bars' ? null : (
        <input
          ref={field}
          aria-label="Search names"
          value={words}
          onChange={(event) => searchFor(event.target.value)}
        />
      )}
      <ListSearching searching={list.searching} />
      {place}
      <ListFoot list={list} focus={focus.foot} />
      <button type="button" onClick={list.follow}>
        Follow
      </button>
      <button type="button" onClick={() => list.filter({ limit: 100 })}>
        Filter
      </button>
    </main>
  );
}

/** The button named `name` on the page of the list of the names. */
export function button(name: string): HTMLElement {
  return screen.getByRole('button', { name });
}

/** The search field of the list of the names. */
export function namesField(): HTMLInputElement {
  return screen.getByRole('textbox', { name: 'Search names' }) as HTMLInputElement;
}

/** The names that the list shows, in their order, once it shows `count` of them. */
export async function namesShown(count: number): Promise<(string | null)[]> {
  const list = await screen.findByRole('list', { name: 'Names' });
  await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(count));
  return within(list)
    .getAllByRole('listitem')
    .map((name) => name.textContent);
}

/** Draws `names`, a list of the names, on a stand-in whose reads of the list give `replies`, in turn, and gives the stand-in. */
function drawnOn(names: ReactElement, replies: Reply[]): StandInShell {
  const shell = shellTakingLines();
  shell.replies(LIST, ...replies);
  draw(names);
  return shell;
}

/** Draws the list of the names on a stand-in whose reads of the list give `replies`, in turn, and gives the stand-in. */
export function namesDrawn(...replies: Reply[]): StandInShell {
  return drawnOn(<Names />, replies);
}

/** Draws the list of the names, as {@link namesDrawn} does, whose search field shows with no `Bars`. */
export function namesWhoseFieldWaits(...replies: Reply[]): StandInShell {
  return drawnOn(<Names fieldWaits={true} />, replies);
}

/** Draws the list of the names, as {@link namesDrawn} does, in a dialog, as the switcher holds its own. */
export function namesInDialog(...replies: Reply[]): StandInShell {
  return drawnOn(
    <div role="dialog" aria-label="The names">
      <Names />
    </div>,
    replies,
  );
}

/**
 * Draws the list of the names, as {@link namesDrawn} does, whose first read waits, and whose reads
 * after it give `replies`, in turn, or wait too where none is given, once the first read is sent.
 */
export async function namesFirstReadUnderWay(...replies: Reply[]): Promise<StandInShell> {
  const shell = namesDrawn({ kind: 'waits' }, ...replies);
  await waitFor(() => expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE]));
  return shell;
}

/**
 * Draws the list of the names, as {@link namesDrawn} does, whose first read is refused with
 * {@link INTERNAL_ERROR}, and whose reads after it give `replies`, in turn, once the note shows.
 */
export async function namesFailed(...replies: Reply[]): Promise<StandInShell> {
  const shell = namesDrawn(INTERNAL_ERROR, ...replies);
  await screen.findByText("Couldn't load the names");
  return shell;
}

/**
 * Draws the list of the names, as {@link namesDrawn} does, whose first read answers `first`, with no
 * next page, and whose reads after it give `replies`, in turn, once it shows the names of `first`.
 */
export async function namesOf(first: readonly WorkspaceItem[], ...replies: Reply[]): Promise<StandInShell> {
  const shell = namesDrawn(workspacesRead(...first), ...replies);
  expect(await namesShown(first.length)).toEqual(first.map(({ name }) => name));
  return shell;
}

/** Draws the list of Acme and Side Project, as {@link namesOf} does, whose reads after the first give `replies`, in turn. */
export function namesOfTwo(...replies: Reply[]): Promise<StandInShell> {
  return namesOf([ACME, SIDE_PROJECT], ...replies);
}

/**
 * Draws the list of the names, as {@link namesOf} does, whose first read answers `first` with the
 * cursor of the next page, {@link SECOND}.
 */
export async function namesWithNextPage(
  first: readonly WorkspaceItem[],
  ...replies: Reply[]
): Promise<StandInShell> {
  const shell = namesDrawn(workspacesPage(SECOND, ...first), ...replies);
  expect(await namesShown(first.length)).toEqual(first.map(({ name }) => name));
  return shell;
}

/** Has a person type `words` in the list's search field, as {@link changeTheSearch} changes it. */
export function searchNames(words: string): Promise<void> {
  return changeTheSearch((person) => person.type(namesField(), words));
}

/**
 * Draws the list of Acme and Side Project, as {@link namesOfTwo} does, whose next read waits, and
 * has a person search for `words`: gives the stand-in, which then holds two reads of the list.
 */
export async function namesSearchUnderWay(words: string): Promise<StandInShell> {
  const shell = await namesOfTwo({ kind: 'waits' });
  await searchNames(words);
  expect(shell.requestsOf(LIST)).toHaveLength(2);
  return shell;
}

/** Has the list of the names on `shell` read its first page again as a frame asks, and waits until that read is sent. */
export async function namesFollow(shell: StandInShell): Promise<void> {
  const reads = shell.requestsOf(LIST).length;
  await act(async () => button('Follow').click());
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(reads + 1));
}

/** Presses the button that chooses the filter of the list of the names, which asks for pages of 100. */
export async function filterNames(): Promise<void> {
  await act(async () => button('Filter').click());
}

/** The query of a read of the list's first page with the filter chosen, or, where `more` is given, with that too. */
export function filteredBy(more: { readonly search?: string; readonly cursor?: string } = {}) {
  return { operation: LIST, query: { limit: 100, ...more } };
}

/** Fails unless the list shows its bars, and no note, until the read that waits is answered, and then the one name. */
export async function expectBarsUntilAnswered(shell: StandInShell): Promise<void> {
  expect(screen.getByText('Bars')).toBeDefined();
  expect(screen.queryByText("Couldn't load the names")).toBeNull();
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME)));
  expect(await namesShown(1)).toEqual(['Acme']);
}
