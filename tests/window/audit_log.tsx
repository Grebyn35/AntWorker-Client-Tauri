// What the window tests of the page Audit log of a workspace share (TEST-07): Acme whose person may read its
// log and its members, entries of the log, the page drawn, by `workspace_page.tsx`, on a stand-in whose reads
// of the log the test gives, and what the rows say of who did what.

import { waitFor } from '@testing-library/dom';
import { expect } from 'vitest';
import type { Capabilities, LoggedEntry, WorkspaceItem } from '../../src/contract';
import { useAuditLogPage } from '../../src/workspaces';
import { entry as entryOf } from './entry_list';
import { MEMBER, memberRead, OLIVIA } from './members';
import type { Reply, StandInShell } from './shell';
import { capabilities } from './start';
import { rowsIn, wordsIn } from './table';
import { type PageOfAnArea, pageDrawnFor, type Whose } from './workspace_page';
import { ACME } from './workspaces';

export { logRead } from './entry_list';
export { ADAM, MEMBER, memberFrame, memberRead, NO_SUCH, OLIVIA, readOf as readOfMember } from './members';

/** The operation that reads a workspace's log. */
export const LOG = 'GET /v1/workspaces/{workspace_id}/audit-entries';

/** Acme, whose person may read its log and its members. */
export const ACME_WITH_LOG: WorkspaceItem = {
  ...ACME,
  permissions: [...ACME.permissions, 'audit.read'],
};

/** What a deployment offers that has files and invitations. */
export const WITH_BOTH: Capabilities = {
  ...capabilities,
  features: { email: true, files: true, invitations: true },
};

/** The `number`th entry of Acme's log, by Olivia, with `changed` in its place. */
export const entry = (number: number, changed: Partial<LoggedEntry> = {}): LoggedEntry =>
  entryOf(number, {
    workspace_id: ACME.id,
    action: 'workspace.renamed',
    resource_type: 'workspace',
    ...changed,
  });

/** The read of a page of the log of the workspace `workspace`, Acme where none is given, with `asked` in its query. */
export const logAsked = (asked: Readonly<Record<string, unknown>> = {}, workspace: string = ACME.id) => ({
  operation: LOG,
  path: { workspace_id: workspace },
  query: { limit: 50, ...asked },
});

/** The page Audit log, by its list, on a stand-in that reads each member as Olivia where the test gives no other. */
const THE_PAGE: PageOfAnArea = {
  usePage: useAuditLogPage,
  list: LOG,
  prepare: (shell) => shell.replies(MEMBER, memberRead(OLIVIA)),
};

/** Draws the page of `whose` workspace, for a person who may read Acme's log and its members where none is given, whose reads of the log give `replies`, in turn. */
export function logDrawnFor(whose: Whose, ...replies: Reply[]): Promise<StandInShell> {
  return pageDrawnFor(THE_PAGE, { workspace: ACME_WITH_LOG, capabilities: WITH_BOTH, ...whose }, ...replies);
}

/** What the column `Who` of each row says, and its sentence over the name of the action. */
export const whoAndWhat = (): (string | undefined)[][] => wordsIn('Audit log').map((row) => [row[2], row[0]]);

/** Waits until the table shows `count` rows, and gives what each says of who did what. */
export async function rowsOf(count: number): Promise<(string | undefined)[][]> {
  await waitFor(() => expect(rowsIn('Audit log')).toHaveLength(count));
  return whoAndWhat();
}
