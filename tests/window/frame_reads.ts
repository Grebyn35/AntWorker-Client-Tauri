// What the window tests of the window's frame that the composition file draws share (TEST-07): the
// account of Olivia Owner, which `profile` reads, the workspace Acme, which `workspaces` reads, and
// a stand-in for the shell that answers those reads and what the frame asks the shell.

import type { Profile, WorkspaceItem } from '../../src/contract';
import type { Reply, StandInShell } from './shell';
import { USER } from './start';

/** A reply of the stand-in that is a success. */
type Success = Extract<Reply, { kind: 'success' }>;

/** The account of the session's user, as the copy of the contract documents `GET /v1/users/me`'s answer. */
export const THE_ACCOUNT: Profile = {
  id: USER,
  email: 'owner@example.com',
  name: 'Olivia Owner',
  email_verified: true,
};

/** The workspace Acme, which its owner joined, as the copy of the contract documents an item of `GET /v1/workspaces`. */
export const ACME: WorkspaceItem = {
  id: '7c6b5a49-3827-4f16-8e5d-4c3b2a190807',
  name: 'Acme',
  role: 'owner',
  permissions: ['workspace.read', 'members.read'],
  joined_at: '2026-12-11T10:00:00Z',
};

/** The answer of 200 to `GET /v1/users/me` with {@link THE_ACCOUNT}. */
export const accountRead: Success = { kind: 'success', status: 200, body: THE_ACCOUNT };

/** The answer of 200 to `GET /v1/workspaces` with `items`, on its last page. */
export function workspacesRead(...items: WorkspaceItem[]): Success {
  return { kind: 'success', status: 200, body: { items, next_cursor: null } };
}

/**
 * Has `shell` answer the frame's reads, `GET /v1/users/me` with `account` and `GET /v1/workspaces`
 * with `workspaces`, and what the frame asks the shell: no update ready, no reconnection, the
 * version `1.4.2`, and each choice kept.
 */
export function answerTheFrame(
  shell: StandInShell,
  { account = accountRead, workspaces = workspacesRead(ACME) }: { account?: Reply; workspaces?: Reply } = {},
): void {
  shell.replies('GET /v1/users/me', account);
  shell.replies('GET /v1/workspaces', workspaces);
  shell.answer('reconnecting', () => false);
  shell.answer('version', () => '1.4.2');
  shell.answer('choose', () => null);
}
