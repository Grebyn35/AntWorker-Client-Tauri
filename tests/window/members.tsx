// What the window tests of `members` share (TEST-07): the operations that read a workspace's members
// and one of them, three members of Acme and Zoe, who joins it, the answers of 200 that hold them,
// the queries of a read of the list, the page Members drawn as the window's composition file gives it
// to the window's frame, of the open workspace Acme, on a stand-in whose reads of the list the test
// gives, the frames that name a member, and their sending, and how a test reads the table's rows,
// finds the search field and the role filter, and chooses a role.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect } from 'vitest';
import type { Frame, Member, Role, WorkspaceItem } from '../../src/contract';
import { useMembersPage } from '../../src/members';
import { HeldPictures, Toasts } from '../../src/shell';
import { HeldWorkspace } from '../../src/workspaces';
import { changeTheSearch, SECOND } from './list';
import type { Reply, SessionReply, StandInShell } from './shell';
import { read, signedIn, startedOn, USER } from './start';
import { giveSystemTheme } from './system';
import { MEMBERS, shellKeeping } from './workspace_again';
import { ACME, workspacesRead } from './workspaces';

export { SECOND } from './list';
export { MEMBERS } from './workspace_again';

/** Olivia Owner, the session's user, who owns Acme, as the copy of the contract documents a member. */
export const OLIVIA: Member = {
  user_id: USER,
  name: 'Olivia Owner',
  email: 'owner@example.com',
  role: 'owner',
  joined_at: '2026-03-12T10:00:00Z',
};

/** Adam Admin, an admin of Acme, who joined after Olivia. */
export const ADAM: Member = {
  user_id: '5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d',
  name: 'Adam Admin',
  email: 'admin@example.com',
  role: 'admin',
  joined_at: '2026-04-02T10:00:00Z',
};

/** Mia Member, a member of Acme, who joined last. */
export const MIA: Member = {
  user_id: '9c8b7a69-5847-4362-9150-4f3e2d1c0b9a',
  name: 'Mia Member',
  email: 'member@example.com',
  role: 'member',
  joined_at: '2026-05-19T10:00:00Z',
};

/** A reply of the stand-in that is a success. */
type Success = Extract<Reply, { kind: 'success' }>;

/** The answer of 200 to a read of the members with `items`, and `nextCursor`, its `next_cursor`. */
export function membersPage(nextCursor: string | null, ...items: Member[]): Success {
  return { kind: 'success', status: 200, body: { items, next_cursor: nextCursor } };
}

/** The answer of 200 to a read of the members with `items`, on its last page. */
export function membersRead(...items: Member[]): Success {
  return membersPage(null, ...items);
}

/** The read of a page of the members of the workspace `workspace`, Acme where none is given, with `asked` in its query. */
export function membersAsked(
  asked: { readonly search?: string; readonly role?: string; readonly cursor?: string } = {},
  workspace: string = ACME.id,
) {
  return { operation: MEMBERS, path: { workspace_id: workspace }, query: { limit: 50, ...asked } };
}

/** The page Members, as the window's frame shows it, or `No page` where the area gives none. */
function ShownPage() {
  const page = useMembersPage();
  return <main>{page === null ? <h1>No page</h1> : page.page}</main>;
}

/** Whose page Members a test draws: the workspace that is open, and the session of the person. */
interface Whose {
  readonly workspace: WorkspaceItem;
  readonly session: SessionReply;
}

/**
 * Draws the page Members of `whose` workspace, for `whose` session, on a stand-in whose reads of the
 * members give `replies`, in turn, as the window's composition file draws it, beside the region of
 * the toasts, on a system whose settings are light and full motion, once the first read is sent, and
 * gives the stand-in.
 */
export async function membersDrawnFor(
  { workspace, session }: Whose,
  ...replies: Reply[]
): Promise<StandInShell> {
  giveSystemTheme(window, false);
  const shell = shellKeeping(workspacesRead(workspace));
  shell.replies(MEMBERS, ...replies);
  startedOn(
    shell,
    [read()],
    [session],
    <>
      <HeldPictures>
        <HeldWorkspace>
          <ShownPage />
        </HeldWorkspace>
      </HeldPictures>
      <Toasts />
    </>,
  );
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));
  return shell;
}

/** Draws the page Members of Acme, as {@link membersDrawnFor} does, for Olivia. */
export function membersDrawn(...replies: Reply[]): Promise<StandInShell> {
  return membersDrawnFor({ workspace: ACME, session: signedIn }, ...replies);
}

/**
 * Draws the page Members of Acme, as {@link membersDrawn} does, whose first read answers `first`,
 * with no next page, and whose reads after it give `replies`, in turn, once it shows a row of each
 * of `first`.
 */
export async function membersOf(first: readonly Member[], ...replies: Reply[]): Promise<StandInShell> {
  const shell = await membersDrawn(membersRead(...first), ...replies);
  await namesShown(first.length);
  return shell;
}

/** Draws the list of Mia, Adam and Olivia, as {@link membersOf} does, whose reads after the first give `replies`, in turn. */
export function membersOfThree(...replies: Reply[]): Promise<StandInShell> {
  return membersOf([MIA, ADAM, OLIVIA], ...replies);
}

/**
 * Draws the page Members of Acme, as {@link membersOf} does, where the first read's answer holds the
 * cursor of the next page, {@link SECOND}.
 */
export async function membersWithNextPage(
  first: readonly Member[],
  ...replies: Reply[]
): Promise<StandInShell> {
  const shell = await membersDrawn(membersPage(SECOND, ...first), ...replies);
  await namesShown(first.length);
  return shell;
}

/** The table of the members. */
export function table(): HTMLElement {
  return screen.getByRole('grid', { name: 'Members' });
}

/** The rows of the table of the members, but its header's. */
export function memberRows(): HTMLElement[] {
  return within(table())
    .getAllByRole('row')
    .filter((row) => within(row).queryAllByRole('columnheader').length === 0);
}

/**
 * The words of the cells of each row that the table of the members shows now, in their order,
 * without the initials, which a screen reader doesn't hear.
 */
function rowsNow(): string[][] {
  return memberRows().map((row) =>
    [...within(row).getAllByRole('rowheader'), ...within(row).getAllByRole('gridcell')].map((cell) => {
      const heard = cell.cloneNode(true) as HTMLElement;
      for (const hidden of heard.querySelectorAll('[aria-hidden="true"]')) {
        hidden.remove();
      }
      return heard.textContent ?? '';
    }),
  );
}

/** The words of the cells of each row, as {@link rowsNow} gives them, once the table shows `count` rows. */
export async function rowsShown(count: number): Promise<string[][]> {
  await screen.findByRole('grid', { name: 'Members' });
  await waitFor(() => expect(memberRows()).toHaveLength(count));
  return rowsNow();
}

/** The names that the rows show now, in their order, each with `You` after it where it stands there. */
export function namesNow(): (string | undefined)[] {
  return rowsNow().map(([name]) => name);
}

/** The names that the rows show, as {@link namesNow} gives them, once the table shows `count` rows. */
export async function namesShown(count: number): Promise<(string | undefined)[]> {
  await rowsShown(count);
  return namesNow();
}

/** The search field of the page. */
export function field(): HTMLInputElement {
  return screen.getByRole('searchbox', { name: 'Search members' }) as HTMLInputElement;
}

/** Has a person type `words` in the search field, as `changeTheSearch` of `list.tsx` changes it. */
export function searchFor(words: string): Promise<void> {
  return changeTheSearch((person) => person.type(field(), words));
}

/** The role filter of the page. */
export function filter(): HTMLElement {
  return screen.getByRole('group', { name: 'Role' });
}

/** Has a person press `role` in the role filter, `Admin` for the admins. */
export async function choose(role: string): Promise<void> {
  await userEvent.click(within(filter()).getByRole('tab', { name: role }));
}

/** The words of the role that is chosen in the filter. */
export function chosen(): string | null {
  return within(filter()).getByRole('tab', { selected: true }).textContent;
}

/** The operation that reads one member. */
export const MEMBER = 'GET /v1/workspaces/{workspace_id}/members/{user_id}';

/** Zoe Novak, who is no member of Acme until a test has her join, after Mia. */
export const ZOE: Member = {
  user_id: '1b2c3d4e-5f60-4718-92a3-b4c5d6e7f809',
  name: 'Zoe Novak',
  email: 'zoe@example.com',
  role: 'member',
  joined_at: '2026-12-22T10:00:00Z',
};

/** The answer of 200 to a read of `member`, with `changed` in its place. */
export function memberRead(member: Member, changed: Partial<Member> = {}): Success {
  return { kind: 'success', status: 200, body: { ...member, ...changed } };
}

/** The answer to a read of a member that says that the workspace holds no such member. */
export const NO_SUCH = { kind: 'refusal', status: 404, code: 'workspaces.member_not_found' } as const;

/** The read of `member` of Acme, as the stand-in takes it. */
export const readOf = ({ user_id }: Member) => ({
  operation: MEMBER,
  path: { workspace_id: ACME.id, user_id },
});

/** The ID of each frame of an event that the tests give. */
const FRAME_ID = '7d8e9f0a-1b2c-4d3e-8f4a-5b6c7d8e9f0a';

/** The frame `event` that names `member` in the workspace `workspace`, Acme where none is given. */
export function memberFrame(
  event: 'member.joined' | 'member.left' | 'member.removed' | 'member.updated',
  { user_id }: Pick<Member, 'user_id'>,
  workspace: string = ACME.id,
): Frame {
  return { event, id: FRAME_ID, data: { workspace_id: workspace, user_id }, trace_id: null } as Frame;
}

/** The frame `member.role_changed` that gives `member` the role `role` in the workspace `workspace`, Acme where none is given. */
export function roleChanged({ user_id }: Member, role: Role, workspace: string = ACME.id): Frame {
  return {
    event: 'member.role_changed',
    id: FRAME_ID,
    data: { workspace_id: workspace, user_id, role },
    trace_id: null,
  };
}

/** The frame `workspace.transferred` that names the workspace `workspace`, Acme where none is given, which `owner` owns now and `before` owned. */
export function transferredTo(owner: Member, before: Member, workspace: string = ACME.id): Frame {
  return {
    event: 'workspace.transferred',
    id: FRAME_ID,
    data: { workspace_id: workspace, owner_id: owner.user_id, previous_owner_id: before.user_id },
    trace_id: null,
  };
}

/** Sends `frames` to the page on `shell`, in turn, each in `act`, and lets what it asks for come about. */
export async function sends(shell: StandInShell, ...frames: Frame[]): Promise<void> {
  for (const frame of frames) {
    await act(() => shell.frame(frame));
    await act(async () => undefined);
  }
}

/** The name and the role of each row, once the table shows `count` rows, in their order. */
export async function namesAndRoles(count: number): Promise<(string | undefined)[][]> {
  return (await rowsShown(count)).map(([name, , role]) => [name, role]);
}

/** The row of the table that shows `member`, by their name, or `undefined` where none does. */
export function rowOf({ name }: Pick<Member, 'name'>): HTMLElement | undefined {
  return memberRows().find((row) => within(row).queryByText(name) !== null);
}
