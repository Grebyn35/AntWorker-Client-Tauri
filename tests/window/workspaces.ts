// The workspaces that the window tests name, as the copy of the contract documents an item of
// `GET /v1/workspaces`: Acme, Side Project and acme labs, which `window_frame_reads.ts` gives too,
// and Northwind, which the person joined last, and the answers of 200 to that operation, whole or a
// page of it, the read of a workspace's members, with its answers and one of them, and the read of a
// workspace's files, with its answers. This file imports no area's
// code, so that support that names a workspace, such as `answers.ts`, reaches none through it.

import type { File, Member, WorkspaceItem } from '../../src/contract';

/** The operation that reads the person's workspaces. */
export const LIST = 'GET /v1/workspaces';

/**
 * An operation of a workspace whose `x-permission` is `members.read`, which Acme's permissions
 * hold, and for which the copy documents `request.not_found`.
 */
export const MEMBERS = 'GET /v1/workspaces/{workspace_id}/members';

/** The operation that reads the files of a workspace. */
export const FILES = 'GET /v1/workspaces/{workspace_id}/files';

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

/**
 * The workspace acme labs, of a name in small letters, which the person joined as a member before
 * Side Project.
 */
export const ACME_LABS: WorkspaceItem = {
  ...ACME,
  id: '2a3b4c5d-6e7f-4a8b-9c0d-1e2f3a4b5c6d',
  name: 'acme labs',
  role: 'member',
  permissions: ['workspace.read'],
  joined_at: '2026-10-01T10:00:00Z',
};

/** The workspace Northwind, which the person joined as a member after Acme. */
export const NORTHWIND: WorkspaceItem = {
  ...ACME_LABS,
  id: '4e5f6a7b-8c9d-4e0f-a1b2-c3d4e5f6a7b8',
  name: 'Northwind',
  joined_at: '2026-12-15T10:00:00Z',
};

/** Mia Member, a member of Acme, as the copy of the contract documents an item of {@link MEMBERS}. */
export const MIA: Member = {
  user_id: '9c8b7a69-5847-4362-9150-4f3e2d1c0b9a',
  name: 'Mia Member',
  email: 'member@example.com',
  role: 'member',
  joined_at: '2026-05-19T10:00:00Z',
};

/** The answer of 200 to a read of a page of a list of `Item`, as the stand-in for the shell takes it. */
interface PageRead<Item> {
  readonly kind: 'success';
  readonly status: 200;
  readonly body: { readonly items: readonly Item[]; readonly next_cursor: string | null };
}

/** The answer of 200 to a read of a list of `items`, with `nextCursor`, the cursor of the next page, or `null` on the last. */
function pageRead<Item>(nextCursor: string | null, items: readonly Item[]): PageRead<Item> {
  return { kind: 'success', status: 200, body: { items, next_cursor: nextCursor } };
}

/** The answer of 200 to `GET /v1/workspaces` with `items`, on its last page. */
export function workspacesRead(...items: WorkspaceItem[]): PageRead<WorkspaceItem> {
  return workspacesPage(null, ...items);
}

/**
 * The answer of 200 to `GET /v1/workspaces` with `items`, and `nextCursor`, its `next_cursor`, the
 * cursor of the next page, or `null` on the last.
 */
export function workspacesPage(
  nextCursor: string | null,
  ...items: WorkspaceItem[]
): PageRead<WorkspaceItem> {
  return pageRead(nextCursor, items);
}

/** The answer of 200 to {@link MEMBERS} with `items`, and `nextCursor`, its `next_cursor`. */
export function membersPage(nextCursor: string | null, ...items: Member[]): PageRead<Member> {
  return pageRead(nextCursor, items);
}

/** The answer of 200 to {@link MEMBERS} with `items`, on its last page. */
export function membersRead(...items: Member[]): PageRead<Member> {
  return membersPage(null, ...items);
}

/** The answer of 200 to {@link FILES} with `items`, and `nextCursor`, its `next_cursor`. */
export function filesPage(nextCursor: string | null, ...items: File[]): PageRead<File> {
  return pageRead(nextCursor, items);
}

/** The answer of 200 to {@link FILES} with `items`, on its last page. */
export function filesRead(...items: File[]): PageRead<File> {
  return filesPage(null, ...items);
}
