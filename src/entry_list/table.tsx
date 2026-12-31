// The table of the entries of a log, a row for each, with what an entry holds under its row once the person
// opens it, and the still bars of its place (`App-07-Audit-log.dc.html`, `App-08-Audit-log-states.dc.html`,
// `Acct-11-Activity.dc.html`, `Acct-12-Activity-states.dc.html`).

import { Fragment, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, Chip, formatDate, Icons, reducesMotion, Table, Tooltip } from '../components';
import type { LoggedEntry } from '../contract';
import { CellBar, CopyButton } from '../shell';
import { clientOf } from './client';
import type { LoggedAction } from './entries';
import { say } from './words';

/** The column that an area adds to those of every log, between when and what: who did it. */
export interface WhoColumn {
  readonly title: string;
  /** What the cell of an entry's row shows. */
  readonly cell: (entry: LoggedEntry) => ReactNode;
}

/** A line of what an entry holds, which an area adds: what it is of, and what the entry says. */
export type DetailLine = readonly [name: string, says: ReactNode];

/** The classes that lay a table of entries out. */
interface Layout {
  readonly row: string;
  /** The header's row, whose element is React Aria's, on the columns of `row`. */
  readonly header: string;
  /** The least width of the table, under which it scrolls sideways. */
  readonly least: string;
}

/**
 * The columns of a row, by which of the two that a log may lack stand in it: the time's and the button's at the
 * 172 and 52 pixels of the boards, of which the first narrows with the page, and the others', which share the
 * rest as the boards have them. Under their least widths, the table keeps them, and scrolls sideways.
 */
const LAYOUTS = {
  all: {
    row: 'grid grid-cols-[clamp(96px,18%,172px)_minmax(110px,0.9fr)_minmax(190px,1.6fr)_minmax(110px,1fr)_52px]',
    header:
      'block [&>tr]:grid [&>tr]:grid-cols-[clamp(96px,18%,172px)_minmax(110px,0.9fr)_minmax(190px,1.6fr)_minmax(110px,1fr)_52px]',
    least: 'min-w-[558px]',
  },
  withoutFrom: {
    row: 'grid grid-cols-[clamp(96px,18%,172px)_minmax(110px,0.9fr)_minmax(190px,1.6fr)_52px]',
    header:
      'block [&>tr]:grid [&>tr]:grid-cols-[clamp(96px,18%,172px)_minmax(110px,0.9fr)_minmax(190px,1.6fr)_52px]',
    least: 'min-w-[448px]',
  },
  withoutWho: {
    row: 'grid grid-cols-[clamp(96px,18%,172px)_minmax(190px,1.6fr)_minmax(110px,1fr)_52px]',
    header:
      'block [&>tr]:grid [&>tr]:grid-cols-[clamp(96px,18%,172px)_minmax(190px,1.6fr)_minmax(110px,1fr)_52px]',
    least: 'min-w-[448px]',
  },
  withoutBoth: {
    row: 'grid grid-cols-[clamp(96px,18%,172px)_minmax(190px,1fr)_52px]',
    header: 'block [&>tr]:grid [&>tr]:grid-cols-[clamp(96px,18%,172px)_minmax(190px,1fr)_52px]',
    least: 'min-w-[338px]',
  },
} as const satisfies Record<string, Layout>;

/** The layout of a table that has the column of who did it where `hasWho`, and that of the client where `hasFrom`. */
function layoutOf(hasWho: boolean, hasFrom: boolean): Layout {
  if (hasWho) {
    return hasFrom ? LAYOUTS.all : LAYOUTS.withoutFrom;
  }
  return hasFrom ? LAYOUTS.withoutWho : LAYOUTS.withoutBoth;
}

/** A cell of a row, whose words wrap where the page is narrow, and never leave it. */
const CELL = 'flex h-auto min-h-[35px] min-w-0 items-center [overflow-wrap:anywhere]';

/** What the frame of the table takes. */
interface EntryTableProps {
  readonly label: string;
  readonly who: string | null;
  readonly hasFrom: boolean;
  readonly rows: ReactNode;
  readonly foot?: ReactNode;
}

/** The table named `label`, with the header of its columns, over `rows` and `foot`, where there is one. */
function EntryTable({ label, who, hasFrom, rows, foot }: EntryTableProps) {
  const layout = layoutOf(who !== null, hasFrom);
  return (
    <Table>
      <Table.ScrollContainer>
        <Table.Content aria-label={label} className={`type-table block ${layout.least}`}>
          <Table.Header className={layout.header}>
            <Table.Column className="flex items-center">{say.when}</Table.Column>
            {who === null ? null : <Table.Column className="flex items-center">{who}</Table.Column>}
            <Table.Column isRowHeader={true} className="flex items-center">
              {say.what}
            </Table.Column>
            {hasFrom ? <Table.Column className="flex items-center">{say.from}</Table.Column> : null}
            <Table.Column className="flex items-center">
              <span className="sr-only">{say.details}</span>
            </Table.Column>
          </Table.Header>
          <Table.Body className="block">{rows}</Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
      {foot}
    </Table>
  );
}

/** How many milliseconds the details of an entry take to fold up, the time of the class `motion-open` (`Motion-02-Moments.dc.html`). */
const FOLDING = 260;

/** The entries whose details show, by their IDs: `true` while they are open, and `false` while they fold up. */
type Opened = ReadonlyMap<string, boolean>;

/** The entries whose details show, and what opens those of an entry, or folds them up, and then takes them away. */
function useOpenedEntries(): readonly [Opened, (id: string) => void] {
  const [opened, setOpened] = useState<Opened>(new Map());
  const waits = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const held = waits.current;
    return () => held.forEach(clearTimeout);
  }, []);
  const toggle = (id: string): void => {
    clearTimeout(waits.current.get(id));
    const goes = (): void => setOpened((before) => new Map([...before].filter(([each]) => each !== id)));
    if (opened.get(id) !== true) {
      setOpened((before) => new Map(before).set(id, true));
    } else if (reducesMotion()) {
      goes();
    } else {
      setOpened((before) => new Map(before).set(id, false));
      waits.current.set(id, setTimeout(goes, FOLDING));
    }
  };
  return [opened, toggle];
}

/** What stands under a row that is open, which grows out from under it, and folds up as `isOpen` ends. */
function Unfolding({ isOpen, children }: { readonly isOpen: boolean; readonly children: ReactNode }) {
  const [unfolded, setUnfolded] = useState(false);
  const fold = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Laid out folded once, so that the class has a height to grow from.
    fold.current?.getBoundingClientRect();
    setUnfolded(isOpen);
  }, [isOpen]);
  return (
    <div ref={fold} className="motion-open w-full" data-open={unfolded}>
      <div>{children}</div>
    </div>
  );
}

/** What the table takes of the log that it shows. */
interface RowsProps {
  readonly entries: readonly LoggedEntry[];
  /** What the entry says that happened, in a sentence, or `null` while someone whom it names is read. */
  readonly sentenceOf: (entry: LoggedEntry) => string | null;
  /** What the area says of the entry's action. */
  readonly actionOf: (entry: LoggedEntry) => LoggedAction;
  readonly who: WhoColumn | null;
  /** The lines that the area adds to what an entry holds, after its details. */
  readonly linesOf: (entry: LoggedEntry) => readonly DetailLine[];
  /** The entry of the row that a page of the list added, where one did, with the ref of that row. */
  readonly added: LoggedEntry | null;
  readonly addedRow: (row: HTMLElement | null) => void;
  readonly label: string;
  readonly foot?: ReactNode;
}

/**
 * The table of `entries`, in their order: when each was recorded, who did it, where the area gives that, what
 * happened, over the contract's name of the action, and from where, where any entry holds its client, and the
 * button that shows everything that the entry holds under its row.
 */
export function Rows({
  entries,
  sentenceOf,
  actionOf,
  who,
  linesOf,
  added,
  addedRow,
  label,
  foot,
}: RowsProps) {
  const [opened, toggle] = useOpenedEntries();
  const hasFrom = entries.some(({ client }) => client !== null);
  const layout = layoutOf(who !== null, hasFrom);
  const columns = 3 + (who === null ? 0 : 1) + (hasFrom ? 1 : 0);
  return (
    <EntryTable
      label={label}
      who={who?.title ?? null}
      hasFrom={hasFrom}
      foot={foot}
      rows={entries.map((entry) => {
        const { id, action, created_at, client } = entry;
        const sentence = sentenceOf(entry);
        const isOpen = opened.get(id) === true;
        return (
          <Fragment key={id}>
            <Table.Row
              ref={id === added?.id ? addedRow : undefined}
              id={id}
              textValue={sentence ?? action}
              className={layout.row}
            >
              <Table.Cell className={CELL}>
                <span className="text-ink-2">{formatDate(new Date(created_at), 'dateTime')}</span>
              </Table.Cell>
              {who === null ? null : <Table.Cell className={CELL}>{who.cell(entry)}</Table.Cell>}
              <Table.Cell className={CELL}>
                <span className="flex min-w-0 flex-col py-2">
                  {sentence === null ? (
                    <span className="flex h-[18px] items-center">
                      <CellBar width="w-[180px]" />
                    </span>
                  ) : (
                    <span className="text-ink">{sentence}</span>
                  )}
                  <span className="type-code text-ink-2">{action}</span>
                </span>
              </Table.Cell>
              {hasFrom ? (
                <Table.Cell className={CELL}>
                  <span className="text-ink-2">{client === null ? null : clientOf(client)}</span>
                </Table.Cell>
              ) : null}
              <Table.Cell className={CELL}>
                <ShowsAll isOpen={isOpen} onPress={() => toggle(id)} />
              </Table.Cell>
            </Table.Row>
            {opened.has(id) ? (
              <Table.Row id={`${id} details`} textValue={say.details} className="block">
                <Table.Cell colSpan={columns} className="block h-auto border-0 p-0">
                  <Unfolding isOpen={isOpen}>
                    <Everything entry={entry} action={actionOf(entry)} lines={linesOf(entry)} />
                  </Unfolding>
                </Table.Cell>
              </Table.Row>
            ) : null}
          </Fragment>
        );
      })}
    />
  );
}

/** The button of a row that shows what its entry holds, or hides it, whose arrow turns. */
function ShowsAll({ isOpen, onPress }: { readonly isOpen: boolean; readonly onPress: () => void }) {
  return (
    <Tooltip>
      <Button
        variant="quiet"
        size="sm"
        className="px-1.5"
        aria-label={say.showEverything}
        aria-expanded={isOpen}
        onPress={onPress}
      >
        <span className="motion-turn" data-open={isOpen}>
          <Icons.NavArrowDown />
        </span>
      </Button>
      <Tooltip.Content>{isOpen ? say.hideDetails : say.showDetails}</Tooltip.Content>
    </Tooltip>
  );
}

/** What {@link Everything} takes. */
interface EverythingProps {
  readonly entry: LoggedEntry;
  readonly action: LoggedAction;
  readonly lines: readonly DetailLine[];
}

/** The fields of `entry`'s details that the action's have words for, each with its value as the API gave it, where it is one text, number or truth. */
function detailsOf({ details }: LoggedEntry, words: LoggedAction['details']): [string, string][] {
  return Object.entries(words).flatMap(([field, word]): [string, string][] => {
    const value = Object.hasOwn(details, field) ? details[field] : undefined;
    return ['string', 'number', 'boolean'].includes(typeof value) ? [[word, String(value)]] : [];
  });
}

/** Everything that `entry` holds: its action, with what it means, its details, the area's lines, its time, its client and its trace ID. */
function Everything({ entry, action, lines }: EverythingProps) {
  const { client, trace_id: traceId } = entry;
  const details = detailsOf(entry, action.details);
  const held: DetailLine[] = [
    [
      say.action,
      <span key="action" className="text-ink-2">
        <span className="type-code">{entry.action}</span> {action.means}
      </span>,
    ],
    ...(details.length === 0 ? [] : [[say.details, <Details key="details" details={details} />] as const]),
    ...lines,
    [say.recorded, formatDate(new Date(entry.created_at), 'moment')],
    ...(client === null ? [] : [[say.from, <Client key="client" {...client} />] as const]),
    ...(traceId === null ? [] : [[say.traceId, <TraceId key="trace" id={traceId} />] as const]),
  ];
  return (
    <dl className="type-ui m-0 grid grid-cols-[minmax(72px,120px)_minmax(0,1fr)] gap-x-4 gap-y-2 border-line border-t bg-inset py-3.5 pr-2.5 pb-4 pl-[clamp(10px,19%,182px)] text-ink">
      {held.map(([name, says]) => (
        <Fragment key={name}>
          <dt className="text-ink-2">{name}</dt>
          <dd className="m-0 min-w-0 [overflow-wrap:anywhere]">{says}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

/** The details of an entry: each field's word before its value. */
function Details({ details }: { readonly details: readonly (readonly [string, string])[] }) {
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {details.map(([word, value]) => (
        <Fragment key={word}>
          {word} <Chip>{value}</Chip>
        </Fragment>
      ))}
    </span>
  );
}

/** The address of a client over the `User-Agent` that it sent, where it sent one. */
function Client({ ip, user_agent: agent }: NonNullable<LoggedEntry['client']>) {
  return (
    <span className="flex flex-col">
      <span>{ip}</span>
      {agent === null ? null : <span>{agent}</span>}
    </span>
  );
}

/** A trace ID, with the button that copies it. */
function TraceId({ id }: { readonly id: string }) {
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <span className="type-code text-ink-2">{id}</span>
      <CopyButton value={id} variant="quiet" size="sm" failedTitle={say.couldntCopy}>
        {say.copy}
      </CopyButton>
    </span>
  );
}

/** The bars of the table's place (SHELL-092): three rows, in the shape of the entries', of which a screen reader hears `Loading`. */
export function Bars({ label, who }: { readonly label: string; readonly who: string | null }) {
  const layout = layoutOf(who !== null, true);
  return (
    <EntryTable
      label={label}
      who={who}
      hasFrom
      rows={[0, 1, 2].map((bar) => (
        <Table.Row key={bar} id={bar} textValue={label} className={layout.row}>
          <Table.Cell className={CELL}>
            <CellBar width="w-[110px]" />
          </Table.Cell>
          {who === null ? null : (
            <Table.Cell className={CELL}>
              <CellBar width="w-[96px]" />
            </Table.Cell>
          )}
          <Table.Cell className={CELL}>
            <span className="sr-only">{say.loading}</span>
            <CellBar width="w-[200px]" />
          </Table.Cell>
          <Table.Cell className={CELL}>
            <CellBar width="w-[120px]" />
          </Table.Cell>
          <Table.Cell className={CELL}>
            <CellBar width="w-6" />
          </Table.Cell>
        </Table.Row>
      ))}
    />
  );
}
