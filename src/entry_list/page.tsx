// The page of a log's entries, which an area draws of its own log: its title, the filters, and the list, a
// page at a time (`App-07-Audit-log.dc.html`, `App-08-Audit-log-states.dc.html`,
// `Acct-11-Activity.dc.html`, `Acct-12-Activity-states.dc.html`).

import { type ReactNode, useRef } from 'react';
import { type IconName, Skeleton, Table } from '../components';
import type { LoggedEntry } from '../contract';
import {
  FailureNote,
  ListCard,
  ListFoot,
  ListRows,
  ListSearching,
  type LostFocus,
  NothingFound,
  useListFocus,
  useLostFocus,
} from '../shell';
import type { Entries, LoggedAction, LoggedActions } from './entries';
import { ActionFilter, type Going, WhenFilter } from './filters';
import { Bars, type DetailLine, Rows, type WhoColumn } from './table';
import { say } from './words';

/** The words of a log that are its area's (UI-03). */
interface EntriesWords {
  /** The page's title, which names the table too. */
  readonly title: string;
  /** The name of the table of the still bars. */
  readonly loading: string;
  readonly couldntLoad: string;
}

/** What the page takes. */
interface EntriesPageProps {
  readonly entries: Entries;
  readonly words: EntriesWords;
  /** The icon of the log, which stands over the words that no entry matches the filters. */
  readonly icon: IconName;
  /** What the area says of each action that its log may hold, which are those that `useEntries` was given. */
  readonly actions: LoggedActions;
  /** Whether the filter offers an action of those, by its name. */
  readonly offers: (action: string) => boolean;
  readonly sentenceOf: (entry: LoggedEntry) => string | null;
  /** The column of who did it, with the filter of them, where the log has one. */
  readonly who?: WhoColumn & { readonly filter: ((going: Going) => ReactNode) | null };
  readonly linesOf?: (entry: LoggedEntry) => readonly DetailLine[];
}

/** The page's title. */
function Title({ children }: { readonly children: string }) {
  return (
    <header className="flex min-h-9 items-center">
      <h1 className="type-title m-0">{children}</h1>
    </header>
  );
}

/**
 * The page: its title, over the filters and the list of the log's entries. While the list's place shows bars
 * (SHELL-092), bars stand in the place of all but the title, so that nothing on the page can be pressed
 * (UI-08), and what takes their place fades in.
 */
export function EntriesPage(props: EntriesPageProps) {
  const { entries, words, actions, offers, who } = props;
  const first = useRef<HTMLDivElement>(null);
  const focus = useListFocus(first);
  const rowFocus = useLostFocus(() => first.current?.focus());
  const { list, filters, choose, clear } = entries;
  if (list.shown.kind === 'bars') {
    return (
      <>
        <Title>{words.title}</Title>
        <div className="flex flex-wrap gap-2">
          {['w-24', 'w-20', 'w-20'].slice(who?.filter ? 0 : 1).map((width, at) => (
            <Skeleton key={String(at)} animationType="none" className={`h-8 rounded-pill ${width}`} />
          ))}
        </div>
        <ListRows focus={rowFocus}>
          <Bars label={words.loading} who={who?.title ?? null} />
        </ListRows>
      </>
    );
  }
  const offered = Object.fromEntries(Object.entries(actions).filter(([name]) => offers(name)));
  return (
    <>
      <Title>{words.title}</Title>
      <div className="motion-fade-in flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-2">
          <ActionFilter
            actions={offered}
            chosen={filters.actions}
            onChoose={(actions) => choose({ actions })}
            button={first}
          />
          {who?.filter?.({ focus: focus.note, giveFocus: () => first.current?.focus() })}
          <WhenFilter when={filters.when} onChoose={(when) => choose({ when })} />
          <ListSearching searching={list.searching} />
        </div>
        <Place
          {...props}
          focus={focus}
          rowFocus={rowFocus}
          onClear={() => {
            clear();
            // At once, and not once the button goes with what it stands in, which the read decides.
            first.current?.focus();
          }}
        />
      </div>
    </>
  );
}

/** What stands in the list's place once its first page was read. */
interface PlaceProps extends EntriesPageProps {
  readonly focus: ReturnType<typeof useListFocus>;
  /** What holds the focus that a row takes with it. */
  readonly rowFocus: LostFocus;
  readonly onClear: () => void;
}

/** The note where the read of the first page failed, that nothing matches the filters, or the table over its foot. */
function Place({
  entries,
  words,
  icon,
  actions,
  sentenceOf,
  who,
  linesOf,
  focus,
  rowFocus,
  onClear,
}: PlaceProps) {
  const { list, rows, isFiltered } = entries;
  const { shown } = list;
  if (shown.kind === 'failed') {
    return (
      <ListCard>
        <FailureNote
          title={words.couldntLoad}
          failure={shown.failure}
          onTryAgain={list.again}
          focus={focus.note}
        />
      </ListCard>
    );
  }
  const read = shown.kind === 'rows' ? shown : null;
  const hasNext = (read?.next_cursor ?? null) !== null;
  if (rows.length === 0 && !hasNext && isFiltered) {
    return (
      <ListCard>
        <NothingFound
          icon={icon}
          title={say.nothingMatches}
          line={say.tryFewer}
          clear={say.clearFilters}
          onClear={onClear}
          focus={focus}
        />
      </ListCard>
    );
  }
  return (
    <ListRows focus={rowFocus}>
      <Rows
        entries={rows}
        sentenceOf={sentenceOf}
        // The list holds no entry of an action that the area has no words for.
        actionOf={({ action }) => actions[action] as LoggedAction}
        who={who ?? null}
        linesOf={linesOf ?? (() => [])}
        added={read?.added ?? null}
        addedRow={focus.addedRow}
        label={words.title}
        {...(hasNext
          ? {
              foot: (
                <Table.Footer className="justify-center">
                  <ListFoot list={list} focus={focus.foot} />
                </Table.Footer>
              ),
            }
          : {})}
      />
    </ListRows>
  );
}
