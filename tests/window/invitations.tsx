// What the window tests of `invitations` share (TEST-07): the operations, the invitations of Acme and those of
// the person's own with their answers of 200 and their frames, the page Members drawn with the tab Invitations,
// by `workspace_page.tsx`, the bell drawn beside the name of the open workspace, No workspace drawn beside the bell,
// and how a test opens the tab, a menu of a row, the dialog that
// invites someone and the bell's popover.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, type ReactNode } from 'react';
import { expect } from 'vitest';
import type {
  Capabilities,
  Frame,
  Invitation,
  Permission,
  ReceivedInvitation,
  Role,
  WorkspaceItem,
} from '../../src/contract';
import { Bell, BesideMembers, HeldInvitations, OnNoWorkspace } from '../../src/invitations';
import { useMembersPage } from '../../src/members';
import { Toasts } from '../../src/shell';
import { useCapabilities } from '../../src/startup';
import { HeldWorkspace, NoWorkspace, useOpenWorkspace, WorkspaceControl } from '../../src/workspaces';
import { changeTheSearch } from './list';
import { ADAM, MEMBER, memberRead, OLIVIA } from './members';
import type { Reply, StandInShell } from './shell';
import { aSession, capabilities, read, signedIn, startedOn } from './start';
import { giveSystemTheme } from './system';
import { rowsIn, wordsIn, wordsShownIn } from './table';
import { BY_ID, shellKeeping } from './workspace_again';
import { pageDrawnFor } from './workspace_page';
import { ACME, MEMBERS, membersRead, NORTHWIND, workspacesRead } from './workspaces';

export const INVITATIONS = 'GET /v1/workspaces/{workspace_id}/invitations';
export const INVITATION = 'GET /v1/workspaces/{workspace_id}/invitations/{invitation_id}';
export const INVITE = 'POST /v1/workspaces/{workspace_id}/invitations';
export const CHANGE = 'PATCH /v1/workspaces/{workspace_id}/invitations/{invitation_id}';
export const SEND_AGAIN = 'POST /v1/workspaces/{workspace_id}/invitations/{invitation_id}/resend';
export const CANCEL = 'DELETE /v1/workspaces/{workspace_id}/invitations/{invitation_id}';
export const RECEIVED = 'GET /v1/users/me/invitations';
export const ACCEPT = 'POST /v1/users/me/invitations/{invitation_id}/accept';
export const DECLINE = 'POST /v1/users/me/invitations/{invitation_id}/decline';

/** What a deployment offers that has invitations, and lets its users create workspaces. */
export const WITH_INVITATIONS: Capabilities = {
  ...capabilities,
  features: { email: true, invitations: true, workspace_creation: true },
};

/** The permissions of an owner and of an admin of Acme, as far as the area asks for them. */
const MANAGES = [
  'workspace.read',
  'members.read',
  'invitations.read',
  'invitations.create',
  'invitations.update',
  'invitations.cancel',
];

/** Acme, in which the person has the role `role`, and may manage its invitations but as a member, who may read them. */
export const acmeAs = (role: Role): WorkspaceItem => ({
  ...ACME,
  role,
  permissions: role === 'member' ? MANAGES.slice(0, 3) : MANAGES,
});

/** Acme, whose owner may do all but what the permissions `gone` allow. */
export const acmeWithout = (...gone: readonly Permission[]): WorkspaceItem => {
  const acme = acmeAs('owner');
  return { ...acme, permissions: acme.permissions.filter((held) => !gone.some((each) => each === held)) };
};

/** The time `days` days from the one that the clock of the test shows, as the API writes one. */
export const inDays = (days: number): string => new Date(Date.now() + days * 86_400_000).toISOString();

/** The invitation to Zoe, as a member, by Adam, which ends in a little less than six days. */
export const ZOE: Invitation = {
  id: '3f2e1d0c-5b4a-4938-8271-6f5e4d3c2b1a',
  workspace_id: ACME.id,
  email: 'zoe@example.com',
  role: 'member',
  created_at: '2026-12-20T10:00:00Z',
  expires_at: inDays(5.9),
  inviter_id: ADAM.user_id,
};

/** The invitation of an address, as an admin, by Olivia, which was created before Zoe's. */
export const INVITEE: Invitation = {
  ...ZOE,
  id: '2e1d0c9b-4a39-4827-9160-5e4d3c2b1a09',
  email: 'invitee@example.com',
  role: 'admin',
  created_at: '2026-12-18T10:00:00Z',
  expires_at: inDays(1.9),
  inviter_id: OLIVIA.user_id,
};

/** The invitation to Sam, which was created first. */
export const SAM: Invitation = {
  ...ZOE,
  id: '1d0c9b8a-3928-4716-8f5e-4d3c2b1a0918',
  email: 'sam@example.com',
  created_at: '2026-12-10T10:00:00Z',
};

/** The answer of 200 that holds `items`, with `next`, the cursor of the next page, or `null`. */
export const pageOf = <Item,>(next: string | null, ...items: Item[]) =>
  ({ kind: 'success', status: 200, body: { items, next_cursor: next } }) as const;

/** The answer of 200 that gives `invitation`, with `changed` in its place, of the version `version`. */
export const invitationRead = (
  invitation: Invitation,
  changed: Partial<Invitation> = {},
  version = 1,
): Extract<Reply, { kind: 'success' }> => ({
  kind: 'success',
  status: 200,
  body: { ...invitation, ...changed },
  etag: `"${version}"`,
});

/** The answers that say that an invitation is gone, and that it was cancelled or declined. */
export const NO_SUCH = { kind: 'refusal', status: 404, code: 'invitations.not_found' } as const;
export const NOTHING = { kind: 'success', status: 204, body: null } as const;

/** The request of `operation` for `invitation` of Acme, with `more`. */
export const askedOf = (operation: string, { id }: Invitation, more: object = {}) => ({
  operation,
  path: { workspace_id: ACME.id, invitation_id: id },
  ...more,
});

/** The ID of each frame that the tests give. */
const FRAME_ID = '7d8e9f0a-1b2c-4d3e-8f4a-5b6c7d8e9f0a';

/** The frame `event` that names `invitation`, of Acme's or of the person's own, in the workspace `workspace`. */
export const invitationFrame = (
  event: Extract<Frame['event'], `invitation.${string}`>,
  { id, workspace_id }: Pick<Invitation, 'id' | 'workspace_id'>,
  workspace: string = workspace_id,
): Frame =>
  ({
    event,
    id: FRAME_ID,
    data: { workspace_id: workspace, invitation_id: id },
    trace_id: null,
  }) as Frame;

/** The frame that says that the person joined a workspace, by the session `session`, another device's where none is given. */
export const joinedFrame = (session = '9f8e7d6c-5b4a-4392-8170-6f5e4d3c2b1a'): Frame => ({
  event: 'membership.created',
  id: FRAME_ID,
  data: { workspace_id: NORTHWIND.id, session_id: session },
  trace_id: null,
});

/** The frame that says that the person joined by what they accepted on this device. */
export const joinedHere = (): Frame => joinedFrame(aSession.id);

/** The invitation of the person's own to Acme Holdings, as a member, by Adam, which ends in a little less than six days. */
export const HOLDINGS: ReceivedInvitation = {
  id: '5a4b3c2d-6e7f-4809-9a1b-2c3d4e5f6071',
  workspace_id: '8d7c6b5a-4938-4271-8605-4f3e2d1c0b9a',
  workspace_name: 'Acme Holdings',
  role: 'member',
  expires_at: inDays(5.9),
  inviter_name: 'Adam Admin',
};

/** The invitation of the person's own to Northwind, as an admin, by Mia, which ends in a little less than two days. */
export const TO_NORTHWIND: ReceivedInvitation = {
  ...HOLDINGS,
  id: '6b5c4d3e-7f80-491a-8b2c-3d4e5f607182',
  workspace_id: NORTHWIND.id,
  workspace_name: 'Northwind',
  role: 'admin',
  expires_at: inDays(1.9),
  inviter_name: 'Mia Member',
};

/** What a test draws the page Members with. */
interface OfThePage {
  /** The role of the person in Acme: owner, where none is given. */
  readonly role?: Role;
  readonly workspace?: WorkspaceItem;
  readonly capabilities?: Capabilities;
}

/**
 * Draws the page Members of Acme with what the area shows on it, for a person of the role that `of` names, on
 * a stand-in whose reads of the invitations give `replies`, in turn, of which the first answers the count, and
 * whose members are Olivia and Adam, once the page shows them.
 */
export async function membersDrawn(of: OfThePage, ...replies: Reply[]): Promise<StandInShell> {
  const shell = await pageDrawnFor(
    {
      usePage: () => useMembersPage(BesideMembers),
      list: MEMBERS,
      around: HeldInvitations,
      prepare: (prepared) => {
        prepared.replies(RECEIVED, pageOf(null));
        prepared.replies(INVITATIONS, ...replies);
        prepared.replies(MEMBER, memberRead(ADAM), memberRead(OLIVIA));
      },
    },
    {
      workspace: of.workspace ?? acmeAs(of.role ?? 'owner'),
      capabilities: of.capabilities ?? WITH_INVITATIONS,
    },
    membersRead(ADAM, OLIVIA),
  );
  await screen.findByRole('grid', { name: 'Members' });
  return shell;
}

/** The tab Invitations of the page Members. */
export const tab = (): HTMLElement => screen.getByRole('tab', { name: /^Invitations/ });

/**
 * Draws the page Members, as {@link membersDrawn} does, whose count and whose list of invitations both give
 * `first`, and the reads after them `replies`, in turn, and opens the tab Invitations.
 */
export async function tabDrawn(of: OfThePage, first: Reply, ...replies: Reply[]): Promise<StandInShell> {
  const shell = await membersDrawn(of, first, first, ...replies);
  await userEvent.click(tab());
  await waitFor(() => expect(shell.requestsOf(INVITATIONS)).toHaveLength(2));
  await act(async () => undefined);
  return shell;
}

/** Draws the tab of an owner, as {@link tabDrawn} does, which shows the invitations `first`, once it does. */
export async function invitationsOf(
  first: readonly Invitation[],
  ...replies: Reply[]
): Promise<StandInShell> {
  const shell = await tabDrawn({}, pageOf(null, ...first), ...replies);
  await emailsShown(first.length);
  return shell;
}

/** The words of the cells of each row of the tab, once its table shows `count` rows. */
export const rowsShown = (count: number): Promise<string[][]> => wordsShownIn('Invitations', count);

/** The addresses that the rows show now, in their order. */
export const emailsNow = (): (string | undefined)[] => wordsIn('Invitations').map(([email]) => email);

/** The addresses that the rows show, once the table shows `count` rows. */
export async function emailsShown(count: number): Promise<(string | undefined)[]> {
  await rowsShown(count);
  return emailsNow();
}

/** The row of `invitation`, by its address. */
export function rowOf({ email }: Pick<Invitation, 'email'>): HTMLElement {
  const row = rowsIn('Invitations').find((each) => within(each).queryByText(email) !== null);
  if (row === undefined) {
    throw new Error(`no row shows the invitation to ${email}`);
  }
  return row;
}

/** The button of the menu of the roles of `invitation`, or `null` where its row has none. */
export const roleButtonOf = ({ email }: Invitation): HTMLElement | null =>
  screen.queryByRole('button', { name: new RegExp(`, role offered to ${email}$`) });

/** The button of the menu of what else the person may do with `invitation`, or `null` where its row has none. */
export const actionsButtonOf = ({ email }: Invitation): HTMLElement | null =>
  screen.queryByRole('button', { name: `Actions for the invitation to ${email}` });

/** Presses the row `words` of the menu that `button` opens. */
export async function choosesIn(button: HTMLElement | null, words: string): Promise<void> {
  await userEvent.click(button as HTMLElement);
  const menu = await screen.findByRole('menu');
  await userEvent.click(
    within(menu).getByRole(/^(Admin|Member)$/.test(words) ? 'menuitemradio' : 'menuitem', { name: words }),
  );
}

/** The search field of the tab. */
export const field = (): HTMLInputElement =>
  screen.getByRole('searchbox', { name: 'Search invitations' }) as HTMLInputElement;

/** Has a person type `words` in the search field of the tab. */
export const searchFor = (words: string): Promise<void> =>
  changeTheSearch((person) => person.type(field(), words));

/** Opens the dialog that invites someone to Acme, by the button beside the page's title, and gives it. */
export async function inviting(): Promise<HTMLElement> {
  await userEvent.click(screen.getAllByRole('button', { name: 'Invite people' })[0] as HTMLElement);
  return screen.findByRole('dialog', { name: 'Invite someone to Acme' });
}

/** The bell, in what holds it, as the window's frame has it, so that what hides it while its popover is open is not its own. */
const WithBell = () => (
  <div>
    <Bell />
  </div>
);

/** What the window shows of the bell, and of the workspace that is open: its name, or `No workspace`. */
function BellAndWorkspace() {
  const read = useOpenWorkspace();
  return (
    <>
      <WithBell />
      <main>
        <h1>{read.state === 'read' ? (read.open?.name ?? 'No workspace') : read.state}</h1>
        <button type="button">Elsewhere</button>
      </main>
    </>
  );
}

/** Draws `children`, with what the area holds around them, once the workspace that opens is read, as the window's composition file does. */
function OnceRead({ children }: { readonly children: ReactNode }) {
  return useOpenWorkspace().state === 'read' ? <HeldInvitations>{children}</HeldInvitations> : null;
}

/** Draws `node` on `shell`, as the window's composition file draws what the window's frame holds, for the session `session`, in a deployment that offers `offered`, beside the region of the toasts, on a system whose settings are light and full motion. */
function drawnInStart(
  shell: StandInShell,
  node: ReactNode,
  offered = WITH_INVITATIONS,
  session = signedIn,
): void {
  giveSystemTheme(window, false);
  startedOn(
    shell,
    [read(offered)],
    [session],
    <>
      <HeldWorkspace>
        <OnceRead>{node}</OnceRead>
      </HeldWorkspace>
      <Toasts />
    </>,
  );
}

/** Draws the bell, as {@link bellDrawnFor} does, for the session that the tests hold. */
export const bellDrawn = (...replies: Reply[]): Promise<StandInShell> => bellDrawnFor(signedIn, ...replies);

/** Draws the bell, for the session `session` of a person who is in Acme, on a stand-in whose reads of their invitations give `replies`, in turn, of which the first answers the count, once that is asked for. */
export async function bellDrawnFor(session: typeof signedIn, ...replies: Reply[]): Promise<StandInShell> {
  const shell = shellKeeping(workspacesRead(ACME));
  shell.replies(RECEIVED, ...replies);
  drawnInStart(shell, <BellAndWorkspace />, WITH_INVITATIONS, session);
  await screen.findByRole('heading', { name: 'Acme' });
  await waitFor(() => expect(shell.requestsOf(RECEIVED)).toHaveLength(1));
  await act(async () => undefined);
  return shell;
}

/** The bell, also while a screen reader doesn't reach it, as while its popover is open. */
export const bell = (): HTMLElement =>
  screen.queryByRole('button', { name: /^Notifications/, hidden: true }) as HTMLElement;

/** The bell's popover, or `null` while it is closed. */
export const popover = (): HTMLElement | null => screen.queryByRole('dialog', { name: 'Notifications' });

/** Presses the bell, which opens its popover, and gives the popover. */
export async function opensTheBell(): Promise<HTMLElement> {
  await userEvent.click(bell());
  return screen.findByRole('dialog', { name: 'Notifications' });
}

/** Draws the bell whose count and whose popover both read `first`, and whose reads after them give `replies`, and opens the popover. */
export async function popoverOf(
  first: readonly ReceivedInvitation[],
  ...replies: Reply[]
): Promise<StandInShell> {
  const read = pageOf(null, ...first);
  const shell = await bellDrawn(read, read, read, ...replies);
  await opensTheBell();
  await within(popover() as HTMLElement).findAllByText(
    first.length === 0 ? /Nothing is waiting/ : /invited you/,
  );
  return shell;
}

/** The names of the workspaces that the tests' own invitations are to. */
const INVITED_TO = [HOLDINGS.workspace_name, TO_NORTHWIND.workspace_name, 'Side Project'];

/** The names of the workspaces whose rows show now, in their order, and none where no row does. */
export function workspacesNow(): (string | undefined)[] {
  const list = screen.queryByRole('list', { name: 'Invitations' });
  const rows = list === null ? [] : within(list).queryAllByRole('listitem');
  return rows.map((row) => INVITED_TO.find((name) => within(row).queryByText(name) !== null));
}

/** The button `name` of the row of the invitation to `workspace`. */
export function answerButton(name: 'Accept' | 'Decline', workspace: string): HTMLElement {
  const row = screen.getAllByRole('listitem').find((each) => within(each).queryByText(workspace) !== null);
  return within(row as HTMLElement).getByRole('button', { name });
}

/** What the window shows under the workspace's control: No workspace, or the name of the one that is open. */
function NoWorkspaceOrOne() {
  const read = useOpenWorkspace();
  const { features } = useCapabilities();
  if (read.state !== 'read') {
    return null;
  }
  return (
    <>
      <WorkspaceControl open={read.open} folded={false} onOpen={read.choose} />
      {features.invitations === true ? <WithBell /> : null}
      {read.open === null ? (
        <NoWorkspace
          went={read.went}
          onCreated={(workspace) => read.choose(workspace, false)}
          withInvitations={OnNoWorkspace}
        />
      ) : (
        <h1>{read.open.name}</h1>
      )}
    </>
  );
}

/**
 * Draws No workspace, beside the bell, of a deployment that offers `offered`, on a stand-in whose reads of the
 * person's invitations as it is drawn, the list's and then the count's, both give `first`, and those after them
 * `replies`, in turn.
 */
export async function noWorkspaceDrawn(
  offered: Capabilities,
  first: Reply,
  ...replies: Reply[]
): Promise<StandInShell> {
  const shell = shellKeeping(workspacesRead());
  shell.replies(RECEIVED, first, first, ...replies);
  drawnInStart(shell, <NoWorkspaceOrOne />, offered);
  await screen.findByRole('heading', { name: "You're not in a workspace" });
  await act(async () => undefined);
  return shell;
}

/** The answer of 200 to an acceptance of the invitation to Northwind. */
export const ACCEPTED = {
  kind: 'success',
  status: 200,
  body: { workspace_id: NORTHWIND.id, role: 'admin' },
} as const;

/** The answer that says that an invitation ran out. */
export const EXPIRED = { kind: 'refusal', status: 422, code: 'invitations.expired' } as const;

/** Presses `name` in the row of the invitation to Northwind. */
export const presses = (name: 'Accept' | 'Decline'): Promise<void> =>
  userEvent.click(answerButton(name, 'Northwind'));

/** Draws the popover of the invitations to Northwind and `others`, and presses `name` in the first's row, as which each such request waits for its answer. */
export async function answering(
  name: 'Accept' | 'Decline',
  ...others: ReceivedInvitation[]
): Promise<StandInShell> {
  const shell = await popoverOf([TO_NORTHWIND, ...others]);
  shell.replies(name === 'Accept' ? ACCEPT : DECLINE, { kind: 'waits' });
  await presses(name);
  return shell;
}

/** Draws the popover of the invitations to Acme Holdings and to Northwind, of which the second is accepted, and whose workspace is read, by a request that waits. */
export async function joining(): Promise<StandInShell> {
  const shell = await popoverOf([HOLDINGS, TO_NORTHWIND]);
  shell.replies(ACCEPT, ACCEPTED);
  shell.replies(BY_ID, { kind: 'waits' });
  await presses('Accept');
  return shell;
}

/** The rows of the menu that `button` opens, closed again, with `—` for a line between two. */
export async function menuOf(button: HTMLElement | null): Promise<(string | null)[]> {
  await userEvent.click(button as HTMLElement);
  const menu = await screen.findByRole('menu');
  const rows = [...menu.querySelectorAll('[role^="menuitem"], [role="separator"]')].map((row) =>
    row.role === 'separator' ? '—' : row.textContent,
  );
  await userEvent.keyboard('{Escape}');
  return rows;
}
