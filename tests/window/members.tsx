// What the window tests of `members` share (TEST-07): the operation that reads a workspace's
// members, three members of Acme and the answers of 200 that hold them, the queries of a read of
// the list, the page Members drawn as the window's composition file gives it to the window's frame,
// of the open workspace Acme, on a stand-in whose reads of the list the test gives, and how a test
// reads the table's rows, finds the search field and the role filter, and chooses a role.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect } from 'vitest';
import type { Member } from '../../src/contract';
import { useMembersPage } from '../../src/members';
import { HeldPictures } from '../../src/shell';
import { HeldWorkspace } from '../../src/workspaces';
import { changeTheSearch } from './list';
import type { Reply, StandInShell } from './shell';
import { USER } from './start';
import { drawInStart } from './window_frame_reads';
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

/**
 * Draws the page Members of Acme, on a stand-in whose reads of the members give `replies`, in turn,
 * as the window's composition file draws it, once the first read is sent, and gives the stand-in.
 */
export async function membersDrawn(...replies: Reply[]): Promise<StandInShell> {
  const shell = shellKeeping(workspacesRead(ACME));
  shell.replies(MEMBERS, ...replies);
  drawInStart(
    shell,
    <HeldPictures>
      <HeldWorkspace>
        <ShownPage />
      </HeldWorkspace>
    </HeldPictures>,
  );
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(1));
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
 * The words of the cells of each row of the table of the members, in their order, once it shows
 * `count` rows, without the initials, which a screen reader doesn't hear.
 */
export async function rowsShown(count: number): Promise<string[][]> {
  await screen.findByRole('grid', { name: 'Members' });
  await waitFor(() => expect(memberRows()).toHaveLength(count));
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

/** The names that the rows show, in their order, once the table shows `count` rows, each with `You` after it where it stands there. */
export async function namesShown(count: number): Promise<(string | undefined)[]> {
  return (await rowsShown(count)).map(([name]) => name);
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
