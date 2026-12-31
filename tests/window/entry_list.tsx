// What the window tests of `entry_list` share (TEST-07): a log's page of their own, by the operation of the
// person's own log, with the words of three actions and a filter of people, drawn on a stand-in whose reads of
// the log the test gives, entries of it, and how a test reads the rows and drives the filters.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect } from 'vitest';
import type { LoggedEntry } from '../../src/contract';
import {
  Choice,
  ChosenFoot,
  EntriesPage,
  Filter,
  type LoggedActions,
  useEntries,
} from '../../src/entry_list';
import { send, Toasts } from '../../src/shell';
import type { Reply, StandInShell } from './shell';
import { shellTakingLines } from './shell';
import { USER } from './start';
import { giveSystemTheme } from './system';
import { rowsIn } from './table';
import { drawInStart } from './window_frame_reads';

/** The operation that reads the log. */
export const LOG = 'GET /v1/users/me/audit-entries';

/** What the area says of three actions. */
const ACTIONS: LoggedActions = {
  'session.created': {
    filter: 'Signed in',
    means: 'The user signed in, which began a session.',
    details: { provider: 'provider' },
  },
  'sign_in.failed': {
    filter: 'A wrong password',
    means: 'A sign-in to the account gave a wrong password.',
    details: {},
  },
  'terms.accepted': {
    filter: 'Accepted the terms',
    means: "The user accepted a version of the deployment's terms of service.",
    details: { version: 'version', accepted: 'accepted' },
  },
};

/** Two people whom the filter of the area's own offers, by their IDs. */
export const PEOPLE = {
  'Olivia Owner': USER,
  'Adam Admin': '5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d',
} as const;

/** An entry, the `number`th, which was recorded that many hours before 14:02:11 of 3 December 2026, with `changed` in its place. */
export function entry(number: number, changed: Partial<LoggedEntry> = {}): LoggedEntry {
  return {
    id: `01a2c933-b49d-4a78-96f3-8370a9edb5${String(number).padStart(2, '0')}`,
    workspace_id: null,
    action: 'session.created',
    resource_type: 'session',
    resource_id: null,
    actor_user_id: USER,
    target_user_id: null,
    details: {},
    trace_id: '4bf92f3577b34da6a3ce929d0e0e4736',
    created_at: new Date(Date.UTC(2026, 11, 3, 14 - number, 2, 11)).toISOString(),
    client: { ip: '203.0.113.7', user_agent: null },
    ...changed,
  };
}

/** A reply of the stand-in that is a success. */
type Success = Extract<Reply, { kind: 'success' }>;

/** The answer of 200 to a read of the log with `items`, and `nextCursor`, or `null` on the last page. */
export function logPage(nextCursor: string | null, ...items: LoggedEntry[]): Success {
  return { kind: 'success', status: 200, body: { items, next_cursor: nextCursor } };
}

/** The answer of 200 to a read of the log with `items`, on its last page. */
export const logRead = (...items: LoggedEntry[]): Success => logPage(null, ...items);

/** The page of the log, with who did it, and the sentence of each entry but of one whose resource is `reading`, which it gives none. */
function TheLog({ hasWho }: { readonly hasWho: boolean }) {
  const entries = useEntries((query) => send({ operation: LOG, query }), ACTIONS);
  const { people } = entries.filters;
  const choose = (people: ReadonlySet<string>): void => entries.choose({ people });
  return (
    <EntriesPage
      entries={entries}
      words={{ title: 'Activity', loading: 'Activity, loading', couldntLoad: "Couldn't load the log" }}
      icon="ClockRotateRight"
      actions={ACTIONS}
      offers={(action) => action !== 'terms.accepted' || !hasWho}
      sentenceOf={({ action, resource_type }) =>
        resource_type === 'reading' ? null : `It says ${action.split('.')[0]}`
      }
      {...(hasWho
        ? {
            who: {
              title: 'Who',
              cell: ({ actor_user_id: by }) => (by === null ? 'Nobody' : 'Somebody'),
              filter: (going) => (
                <Filter words={`${people.size} of them`} name="People" going={going}>
                  {Object.entries(PEOPLE).map(([name, id]) => (
                    <Choice key={id} id={id} chosen={people} onChoose={choose}>
                      {name}
                    </Choice>
                  ))}
                  <ChosenFoot count={people.size} onClear={() => choose(new Set())} />
                </Filter>
              ),
            },
            linesOf: () => [['Done by', 'Somebody']] as const,
          }
        : {})}
    />
  );
}

/** Draws the page on a stand-in whose reads of the log give `replies`, in turn, with who did it where `hasWho`. */
export function logDrawn(replies: readonly Reply[], hasWho = false): StandInShell {
  giveSystemTheme(window, false);
  const shell = shellTakingLines();
  shell.replies(LOG, ...replies);
  drawInStart(
    shell,
    <>
      <TheLog hasWho={hasWho} />
      <Toasts />
    </>,
  );
  return shell;
}

/** Draws the page as {@link logDrawn} does, and waits until its table shows. */
export async function logShown(replies: readonly Reply[], hasWho = false): Promise<StandInShell> {
  const shell = logDrawn(replies, hasWho);
  await screen.findByRole('grid', { name: 'Activity' });
  return shell;
}

/** What each read of the log asked for, in turn. */
export const asked = (shell: StandInShell): unknown[] =>
  shell.requestsOf(LOG).map((request) => (request as { readonly query: unknown }).query);

/** The rows that the table shows, those of what an entry holds among them. */
export const rows = (): HTMLElement[] => rowsIn('Activity');

/** The words of each cell of each row. */
export const wordsOfRows = (): (string | null)[][] =>
  rows().map((row) =>
    [...row.querySelectorAll('[role="gridcell"], [role="rowheader"]')].map(({ textContent }) => textContent),
  );

/** The button of a filter, which says `words`. */
export const filter = (words: string): HTMLElement =>
  screen.getByRole('button', { name: words, hidden: true });

/** Opens the filter whose button says `words`, and gives its popover, named `name`. */
export async function opens(words: string, name: string): Promise<HTMLElement> {
  await userEvent.click(filter(words));
  return screen.findByRole('dialog', { name });
}

/** Presses the box, or the radio, of the popover that is open whose words start with `words`. */
export async function chooses(words: string, role: 'checkbox' | 'radio' = 'checkbox'): Promise<void> {
  const popover = screen.getByRole('dialog');
  await userEvent.click(within(popover).getByRole(role, { name: new RegExp(`^${words}`) }));
}

/** Closes the popover that is open by Esc, and waits until it has gone. */
export async function closes(): Promise<void> {
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

/** Has the read of the log that waits on `shell` answer `items`. */
export async function answers(shell: StandInShell, ...items: LoggedEntry[]): Promise<void> {
  await act(async () => shell.answerWaiting(LOG, logRead(...items)));
}
