// The entries of an audit log as a page of them reads and holds them (ARCH-13): the pages of the list, by
// the filters that the person chose.

import { useState } from 'react';
import type { LoggedEntry } from '../contract';
import { type List, type ListPage, type ReadPage, type SendFailure, useList } from '../shell';
import { ANY_TIME, type Moments, momentsOf, type When } from './when';

/** What a page of a log is asked for with, as each operation that lists a log's entries takes it. */
interface PageQuery extends Moments {
  readonly limit: number;
  readonly cursor?: string;
  readonly action?: string[];
  readonly actor_user_id?: string[];
}

/** How an area reads a page of its log. Rejects with a {@link SendFailure}. */
type ReadEntries = (query: PageQuery) => Promise<{ readonly body: ListPage<LoggedEntry> }>;

/** What an area says of an action of its log. */
export interface LoggedAction {
  /** What the filter calls the action, such as `Changed a member's role`. */
  readonly filter: string;
  /** What the action means, in the contract's own words. */
  readonly means: string;
  /** The words of each field of the details of its entries, by the field's name, in the order in which they stand. */
  readonly details: Readonly<Record<string, string>>;
}

/** The actions of a log, by the name that the contract gives each, in the order in which the filter offers them. */
export type LoggedActions = Readonly<Record<string, LoggedAction>>;

/** What the person chose: the actions, by their names, who did them, by their IDs, and when. */
interface Filters {
  readonly actions: ReadonlySet<string>;
  readonly people: ReadonlySet<string>;
  readonly when: When;
}

/** The filters as the page shows: everything. */
const EVERYTHING: Filters = { actions: new Set(), people: new Set(), when: ANY_TIME };

/** How many entries a page of the list holds: the contract's default for `limit`. */
const PAGE = 50;

/** How many actions, or people, a filter takes: the most that the contract lets a request name. */
export const MOST = 50;

/** What the list's pages are asked for. The operations take no search. */
interface Asks {
  readonly search: '';
  readonly query: Omit<PageQuery, 'limit' | 'cursor'>;
}

/** What `filters` ask the API for. */
function queryOf({ actions, people, when }: Filters): Asks['query'] {
  return {
    ...(actions.size === 0 ? {} : { action: [...actions] }),
    ...(people.size === 0 ? {} : { actor_user_id: [...people] }),
    ...momentsOf(when),
  };
}

/** The entries of a log, with the filters by which they are read. */
export interface Entries {
  readonly list: List<LoggedEntry, Asks>;
  /** The entries that show, or none while none does, the same object while they stay. */
  readonly rows: readonly LoggedEntry[];
  readonly filters: Filters;
  /** Whether a filter holds what shows. */
  readonly isFiltered: boolean;
  /** Reads the list with the filters that `changed` changes, where the API is asked for anything else then. */
  readonly choose: (changed: Partial<Filters>) => void;
  /** Reads the list with no filter. */
  readonly clear: () => void;
}

/** No entries, as one object. */
const NONE: readonly LoggedEntry[] = [];

/**
 * The entries of a log whose pages `read` reads, from the first on, as this is drawn. An entry of an action that
 * `actions` lacks is passed over (ARCH-07). It takes of the two what it is given as it is first drawn.
 */
export function useEntries(read: ReadEntries, actions: LoggedActions): Entries {
  const readPage: ReadPage<LoggedEntry, Asks> = async ({ query }, cursor) => {
    const { body } = await read({ limit: PAGE, ...query, ...(cursor === null ? {} : { cursor }) });
    return { ...body, items: body.items.filter(({ action }) => Object.hasOwn(actions, action)) };
  };
  const list = useList(readPage, { search: '', query: {} }, ({ id }) => id);
  const [filters, setFilters] = useState(EVERYTHING);
  const { shown, filter, now } = list;
  const choose = (changed: Partial<Filters>): void => {
    const next = { ...filters, ...changed };
    setFilters(next);
    const query = queryOf(next);
    if (JSON.stringify(query) !== JSON.stringify(now().asks.query)) {
      filter({ query });
    }
  };
  return {
    list,
    rows: shown.kind === 'rows' ? shown.rows : NONE,
    filters,
    isFiltered: shown.kind === 'rows' && Object.keys(shown.asks.query).length > 0,
    choose,
    clear: () => choose(EVERYTHING),
  };
}
