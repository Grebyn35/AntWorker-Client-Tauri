// What the window tests of the window's frame that the composition file draws share (TEST-07): the
// account of Olivia Owner, which `profile` reads, the workspace Acme, which `workspaces` reads, the
// frames that say that either changed, or that the person's access did, a stand-in for the shell
// that answers those reads, and the window's frame's areas drawn where they take frames.

import type { ReactNode } from 'react';
import type { CloseReason, Frame, Profile, Workspace, WorkspaceItem } from '../../src/contract';
import type { Reply, StandInShell } from './shell';
import { read, signedIn, startedOn, USER } from './start';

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

/** The workspace Side Project, which its owner joined before Acme. */
export const SIDE_PROJECT: WorkspaceItem = {
  ...ACME,
  id: '1f2e3d4c-5b6a-4978-8695-a4b3c2d1e0f9',
  name: 'Side Project',
  joined_at: '2026-11-01T10:00:00Z',
};

/** The workspace acme labs, of a name in small letters, which its owner joined before Side Project. */
export const ACME_LABS: WorkspaceItem = {
  ...ACME,
  id: '2a3b4c5d-6e7f-4a8b-9c0d-1e2f3a4b5c6d',
  name: 'acme labs',
  role: 'member',
  permissions: ['workspace.read'],
  joined_at: '2026-10-01T10:00:00Z',
};

/** The answer of 200 to `GET /v1/users/me` with {@link THE_ACCOUNT}, with `changed` in its place. */
export function accountReadWith(changed: Partial<Profile>): Success {
  return { kind: 'success', status: 200, body: { ...THE_ACCOUNT, ...changed } };
}

/** The answer of 200 to `GET /v1/users/me` with {@link THE_ACCOUNT}. */
export const accountRead: Success = accountReadWith({});

/**
 * The answer of 200 to `GET /v1/workspaces/{workspace_id}` with `workspace`, as a read of it gives
 * it, with `changed` in its place.
 */
export function workspaceRead(workspace: WorkspaceItem, changed: Partial<Workspace> = {}): Success {
  const body: Workspace = {
    id: workspace.id,
    name: workspace.name,
    role: workspace.role,
    permissions: workspace.permissions,
    created_at: '2026-09-01T10:00:00Z',
    ...(workspace.picture_url === undefined ? {} : { picture_url: workspace.picture_url }),
    ...changed,
  };
  return { kind: 'success', status: 200, body };
}

/** The ID of each frame of an event that the tests give. */
const FRAME_ID = '3c2b1a09-8f7e-4d6c-9b5a-493827160504';

/** The frame `workspace.updated` that names the workspace `workspace`. */
export const workspaceUpdated = (workspace: string): Frame => ({
  event: 'workspace.updated',
  id: FRAME_ID,
  data: { workspace_id: workspace },
  trace_id: null,
});

/** The frame `workspace.transferred` that names the workspace `workspace`, which another member now owns. */
export const workspaceTransferred = (workspace: string): Frame => ({
  event: 'workspace.transferred',
  id: FRAME_ID,
  data: {
    workspace_id: workspace,
    owner_id: '9f8e7d6c-5b4a-4392-8170-6f5e4d3c2b1a',
    previous_owner_id: USER,
  },
  trace_id: null,
});

/** The frame `membership.created` that names the workspace `workspace`, which the person joined. */
export const membershipCreated = (workspace: string): Frame => ({
  event: 'membership.created',
  id: FRAME_ID,
  data: { workspace_id: workspace, session_id: '6d5c4b3a-2918-4f07-a6e5-d4c3b2a19087' },
  trace_id: null,
});

/** The frame `stream.closed` of the reason `reason`, the stream's last. */
export const streamClosed = (reason: CloseReason): Frame => ({
  event: 'stream.closed',
  data: { reason },
  trace_id: null,
});

/** The frame `user.updated` that names the session's user. */
export const userUpdated: Frame = {
  event: 'user.updated',
  id: FRAME_ID,
  data: { user_id: USER },
  trace_id: null,
};

/**
 * Draws `node` in what the start draws once it has read the capabilities and a session whose
 * account owes no step, on `shell`, as the window's composition file draws the window's frame's
 * areas, which ask the start for frames (STARTUP-030). An area shows that it reads before its
 * effect sends its first read, and takes no frame until then, so a test that sends a frame while
 * that read is under way first waits until `shell` holds the read.
 */
export function drawInStart(shell: StandInShell, node: ReactNode): void {
  startedOn(shell, [read()], [signedIn], node);
}

/** The answer of 200 to `GET /v1/workspaces` with `items`, on its last page. */
export function workspacesRead(...items: WorkspaceItem[]): Success {
  return workspacesPage(null, ...items);
}

/** The answer of 200 to `GET /v1/workspaces` with `items`, and `next`, the cursor of the next page, or `null` on the last. */
export function workspacesPage(next: string | null, ...items: WorkspaceItem[]): Success {
  return { kind: 'success', status: 200, body: { items, next_cursor: next } };
}

/**
 * Has `shell` answer the reads of the window's frame's areas: `GET /v1/users/me` with `account`,
 * {@link accountRead} where none is given, and `GET /v1/workspaces` with `workspaces`, Acme's where
 * none are given.
 */
export function answerTheWindowFramesReads(
  shell: StandInShell,
  { account = accountRead, workspaces = workspacesRead(ACME) }: { account?: Reply; workspaces?: Reply } = {},
): void {
  shell.replies('GET /v1/users/me', account);
  shell.replies('GET /v1/workspaces', workspaces);
}
