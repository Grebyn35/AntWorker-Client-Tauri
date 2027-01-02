// What the window tests of `members` share (TEST-07): the operations that read a workspace's members
// and one of them, three members of Acme and Zoe, who joins it, the answers of 200 that hold them,
// the queries of a read of the list, the page Members drawn, by `workspace_page.tsx`, on a stand-in
// whose reads of the list the test gives, the frames that name a member, and how a test reads the
// table's rows, finds the search field and the role filter, and chooses a role; and, of what a person does
// with a member, the operations with their answers, the page for a person who may, what asks for a proof, and
// the buttons of a row's menus.

import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import type { Frame, Member, Role, WorkspaceItem } from '../../src/contract';
import { useMembersPage } from '../../src/members';
import { ConfirmItsYou } from '../../src/sign_in';
import { INTERNAL_ERROR } from './answers';
import { changeTheSearch, SECOND } from './list';
import type { Reply, StandInShell } from './shell';
import { USER } from './start';
import { rowsIn, wordsIn, wordsShownIn } from './table';
import { workspaceRead } from './window_frame_reads';
import { BY_ID } from './workspace_again';
import { type PageOfAnArea, pageDrawnFor, type Whose } from './workspace_page';
import { ACME, MEMBERS, MIA, membersPage, membersRead } from './workspaces';

export { ENDED } from './answers';
export { SECOND } from './list';
export { choosesIn, menuOf } from './row_menus';
export { sends } from './table';
export { MEMBERS, MIA, membersPage, membersRead } from './workspaces';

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

/** The read of a page of the members of the workspace `workspace`, Acme where none is given, with `asked` in its query. */
export function membersAsked(
  asked: { readonly search?: string; readonly role?: string; readonly cursor?: string } = {},
  workspace: string = ACME.id,
) {
  return { operation: MEMBERS, path: { workspace_id: workspace }, query: { limit: 50, ...asked } };
}

/** The page Members, by its list, on a stand-in that answers its list's reads alone. */
const MEMBERS_PAGE: PageOfAnArea = { usePage: useMembersPage, list: MEMBERS };

/** Draws the page Members of `whose` workspace, for `whose` session, as `pageDrawnFor` of `workspace_page.tsx` draws it. */
export function membersDrawnFor(whose: Whose, ...replies: Reply[]): Promise<StandInShell> {
  return pageDrawnFor(MEMBERS_PAGE, whose, ...replies);
}

/** Draws the page Members of Acme, as {@link membersDrawnFor} does, for Olivia. */
export function membersDrawn(...replies: Reply[]): Promise<StandInShell> {
  return membersDrawnFor({}, ...replies);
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
  return rowsIn('Members');
}

/** The words of the cells of each row, as `wordsIn` of `table.ts` gives them, once the table shows `count` rows. */
export function rowsShown(count: number): Promise<string[][]> {
  return wordsShownIn('Members', count);
}

/** The names that the rows show now, in their order, each with `You` after it where it stands there. */
export function namesNow(): (string | undefined)[] {
  return wordsIn('Members').map(([name]) => name);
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
export function memberRead(
  member: Member,
  changed: Partial<Member> = {},
): Extract<Reply, { kind: 'success' }> {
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

/** The name and the role of each row, once the table shows `count` rows, in their order. */
export async function namesAndRoles(count: number): Promise<(string | undefined)[][]> {
  return (await rowsShown(count)).map(([name, , role]) => [name, role]);
}

/** The row of the table that shows `member`, by their name, or `undefined` where none does. */
export function rowOf({ name }: Pick<Member, 'name'>): HTMLElement | undefined {
  return memberRows().find((row) => within(row).queryByText(name) !== null);
}

/** The operations by which a person gives a member another role, hands the workspace over to one, and removes one. */
export const CHANGE = 'PATCH /v1/workspaces/{workspace_id}/members/{user_id}';
export const TRANSFER = 'POST /v1/workspaces/{workspace_id}/transfer';
export const REMOVE = 'DELETE /v1/workspaces/{workspace_id}/members/{user_id}';

/** The request of `operation` of `member` of Acme, as the stand-in takes it, with `more` beside its path. */
export const askedOf = (operation: string, { user_id }: Pick<Member, 'user_id'>, more: object = {}) => ({
  operation,
  path: { workspace_id: ACME.id, user_id },
  ...more,
});

/** What each role may do with the members of Acme, as an answer of it gives the permissions of the operations that the tests send. */
const PERMISSIONS: Readonly<Record<Role, string[]>> = {
  owner: ['workspace.read', 'members.read', 'members.update', 'members.remove', 'workspace.transfer'],
  admin: ['workspace.read', 'members.read', 'members.update', 'members.remove'],
  member: ['workspace.read', 'members.read'],
};

/** Acme, in which the person has the role `role`, without what the permissions `gone` allow. */
export const acmeAs = (role: Role, ...gone: readonly string[]): WorkspaceItem => ({
  ...ACME,
  role,
  permissions: PERMISSIONS[role].filter((held) => !gone.includes(held)),
});

/**
 * Draws the page Members of Acme for Olivia, who may do there what `workspace`, Acme as she has it, says, beside
 * Confirm it's you, whose first read answers `first`, with no next page, and whose reads after it give `replies`,
 * in turn, once it shows a row of each of `first`. A read of Acme again gives an admin's, and one of a member, as a
 * question about them sends (SHELL-162), fails, where the test gives neither.
 */
export async function managed(
  first: readonly Member[],
  workspace: WorkspaceItem = acmeAs('owner'),
  ...replies: Reply[]
): Promise<StandInShell> {
  const shell = await pageDrawnFor(
    {
      ...MEMBERS_PAGE,
      prepare: (prepared) => {
        prepared.replies(BY_ID, workspaceRead(acmeAs('admin')));
        prepared.replies(MEMBER, INTERNAL_ERROR);
      },
      around: ({ children }) => (
        <>
          {children}
          <ConfirmItsYou />
        </>
      ),
    },
    { workspace },
    membersRead(...first),
    ...replies,
  );
  await namesShown(first.length);
  return shell;
}

/** The button of the menu of the role of `member`, or `null` where their row has none. */
export const roleButtonOf = ({ name }: Pick<Member, 'name'>): HTMLElement | null =>
  screen.queryByRole('button', { name: new RegExp(`, role of ${name}$`) });

/** The button of the menu of what else the person may do with `member`, or `null` where their row has none. */
export const actionsButtonOf = ({ name }: Pick<Member, 'name'>): HTMLElement | null =>
  screen.queryByRole('button', { name: `Actions for ${name}` });

/** The role that each row shows, in their order. */
export const rolesNow = (): (string | undefined)[] => wordsIn('Members').map((row) => row[2]);
