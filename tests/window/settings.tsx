// What the window tests of the page Settings of a workspace, of how a workspace ends and of its handing over
// share (TEST-07): the operations of the page, Acme by the role that the person has in it, the answers that
// give it with its version, the window's frame as far as the page needs it, beside the toasts and Confirm it's
// you, on a stand-in for the shell, and the page's sections and controls.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, useState } from 'react';
import { expect, vi } from 'vitest';
import type { Capabilities, Role, Workspace, WorkspaceItem } from '../../src/contract';
import { HeldPictures, HeldTransfers, Toasts } from '../../src/shell';
import { ConfirmItsYou } from '../../src/sign_in';
import {
  HeldWorkspace,
  holdKeptWorkspace,
  NoWorkspace,
  useOpenWorkspace,
  useSettingsPage,
  WorkspaceControl,
} from '../../src/workspaces';
import { ENDED } from './answers';
import { moveClock, personWithClock } from './clock';
import { settled } from './draw';
import { toastOf } from './page';
import { picturesOfPaths } from './pictures';
import type { Reply, StandInShell } from './shell';
import { labeledInput, refusal } from './sign_in';
import { capabilities, read, signedIn, startedOn } from './start';
import { giveSystemTheme, reduceMotion } from './system';
import { workspaceRead } from './window_frame_reads';
import { BY_ID, LIST, shellKeeping } from './workspace_again';
import { ACME, SIDE_PROJECT, workspacesRead } from './workspaces';

export { DELETE, ENDED, GONE, PROOF, TRANSFER } from './answers';
export { BY_ID, readOf } from './workspace_again';

/** The operations of the page. */
export const RENAME = 'PATCH /v1/workspaces/{workspace_id}';
export const SET_PICTURE = 'PUT /v1/workspaces/{workspace_id}/picture';
export const REMOVE_PICTURE = 'DELETE /v1/workspaces/{workspace_id}/picture';
export const LEAVE = 'POST /v1/workspaces/{workspace_id}/leave';

/** The refusal of a change of the workspace that another change came before. */
export const OUTDATED = refusal(412, 'request.precondition_failed');

/** What each role may do in a workspace, as an answer of it gives the permissions of the operations that the tests send. */
const PERMISSIONS: Readonly<Record<Role, string[]>> = {
  owner: [
    'workspace.read',
    'workspace.update',
    'workspace.transfer',
    'workspace.delete',
    'members.read',
    'audit.read',
  ],
  admin: ['workspace.read', 'workspace.update', 'workspace.leave', 'members.read', 'audit.read'],
  member: ['workspace.read', 'workspace.leave', 'members.read'],
};

/** Acme, in which the person has the role `role`. */
export const acmeAs = (role: Role): WorkspaceItem => ({ ...ACME, role, permissions: PERMISSIONS[role] });

/** A reply of the stand-in that is a success. */
type Success = Extract<Reply, { kind: 'success' }>;

/** The answer of 200 that gives Acme by its ID, as the person of the role `role` reads it, with `changed`, of the version `version`. */
export function versionOf(version: number, role: Role = 'owner', changed: Partial<Workspace> = {}): Success {
  return { ...workspaceRead(acmeAs(role), changed), etag: `"${version}"` };
}

/** What a deployment offers that has files, and lets its users create workspaces. */
export const WITH_ALL: Capabilities = {
  ...capabilities,
  features: { email: true, files: true, workspace_creation: true },
};

/** The page Settings in the column of the window's frame, for the workspace for which the test opened it, and that another opened, or No workspace. */
function Column() {
  const read = useOpenWorkspace();
  const page = useSettingsPage();
  const [isOpen, setOpen] = useState(true);
  if (read.state !== 'read') {
    return (
      <>
        <p>{read.state}</p>
        <button type="button" onClick={read.again}>
          Read again
        </button>
      </>
    );
  }
  if (read.open === null) {
    return <NoWorkspace went={read.went} onCreated={(workspace) => read.choose(workspace, false)} />;
  }
  if (read.open.id !== ACME.id) {
    return <p>{`first page of ${read.open.name}`}</p>;
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(!isOpen)}>
        {isOpen ? 'To another page' : 'Back to Settings'}
      </button>
      {isOpen ? page?.page : null}
    </>
  );
}

/** The window's frame, as far as the page needs it: the workspace's control, over the column, with a button that opens Side Project as the switcher does, and one that has it go, as at a sign-out. */
function Frame() {
  const read = useOpenWorkspace();
  return (
    <>
      {read.state === 'read' ? (
        <WorkspaceControl open={read.open} folded={false} onOpen={read.choose} />
      ) : null}
      <button type="button" onClick={() => read.choose(SIDE_PROJECT, false)}>
        Open Side Project
      </button>
      <main>
        <Column />
      </main>
    </>
  );
}

/** The window's frame while the person is signed in, beside a button that has it go. */
function SignedIn() {
  const [isDrawn, setDrawn] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setDrawn(false)}>
        Sign out
      </button>
      {isDrawn ? (
        <HeldPictures>
          <HeldTransfers>
            <HeldWorkspace>
              <Frame />
            </HeldWorkspace>
          </HeldTransfers>
        </HeldPictures>
      ) : null}
    </>
  );
}

/** What the page is drawn with: the role of the person in Acme, what each read of it by its ID gives, in turn, and what the deployment offers. */
interface Shown {
  readonly role?: Role;
  /** One of the version 1 where none are given. */
  readonly reads?: readonly Reply[];
  readonly offered?: Capabilities;
}

/**
 * Draws the page for the person of `role` in Acme, the owner where none is given, on a stand-in that gives the
 * reads of Acme by its ID `reads`, in turn, whose pictures come, and that keeps each choice of a workspace.
 */
export function settingsDrawn({ role = 'owner', reads, offered = WITH_ALL }: Shown = {}): StandInShell {
  // With less motion, a toast goes once it is closed, and a dialog shows at once.
  giveSystemTheme(window, false);
  reduceMotion();
  holdKeptWorkspace(null);
  const shell = shellKeeping(workspacesRead(acmeAs(role), SIDE_PROJECT));
  shell.replies(BY_ID, ...(reads ?? [versionOf(1, role)]));
  picturesOfPaths(shell);
  startedOn(
    shell,
    [read(offered)],
    [signedIn],
    <>
      <SignedIn />
      <ConfirmItsYou />
      <Toasts />
    </>,
  );
  return shell;
}

/** Draws the page as {@link settingsDrawn} does, and waits until its sections show. */
export async function settingsShown(shown: Shown = {}): Promise<StandInShell> {
  const shell = settingsDrawn(shown);
  await screen.findByRole('region', { name: 'Name' });
  return shell;
}

/** The section `name` of the page. */
export function section(name: string): HTMLElement {
  return screen.getByRole('region', { name });
}

/** The names of the sections that show, in their order. */
export const sections = (): (string | null)[] =>
  screen.queryAllByRole('heading', { level: 2 }).map(({ textContent }) => textContent);

/** The button `name` of the page, or of the dialog that is open over it. */
export function button(name: string): HTMLElement {
  return screen.getByRole('button', { name });
}

/** Presses the button `name` of the page, or of the dialog that is open over it. */
export async function presses(name: string): Promise<void> {
  await userEvent.click(button(name));
}

/** The field of the workspace's name, on the page or in the dialog that creates one. */
export const nameField = (): HTMLInputElement => labeledInput('Workspace name');

/** The workspace's control, whichever workspace is open, or none, which React Aria hides from a screen reader while a dialog is open. */
export const control = (): HTMLElement =>
  screen.getByRole('button', { name: /, switch workspace$|^No workspace$/, hidden: true });

/** Opens another page, also while a dialog stands over it, and, where `back` holds, the page Settings again. */
export async function leavesThePage(back = false): Promise<void> {
  await act(async () => screen.getByText('To another page').click());
  if (back) {
    await userEvent.click(screen.getByText('Back to Settings'));
  }
}

/** Opens Side Project, as the switcher does, also while a dialog stands over the page. */
export async function opensAnother(): Promise<void> {
  await act(async () => screen.getByText('Open Side Project').click());
}

/** The dialog `name`, or the confirmation, which is open. */
export function dialog(name: string): HTMLElement {
  return screen.queryByRole('dialog', { name }) ?? screen.getByRole('alertdialog', { name });
}

/** The button `name` of the dialog `of`. */
export function dialogs(of: string, name: string): HTMLElement {
  return within(dialog(of)).getByRole('button', { name });
}

/** Waits until the dialog `name`, or the confirmation, has gone. */
export async function isGone(name: string): Promise<void> {
  await waitFor(() => {
    expect(screen.queryByRole('dialog', { name })).toBeNull();
    expect(screen.queryByRole('alertdialog', { name })).toBeNull();
  });
}

/** Fails unless no toast shows once a turn has passed. */
export async function expectNoToast(): Promise<void> {
  await settled();
  expect(screen.queryByRole('alertdialog')).toBeNull();
}

/** Waits until the toast `title` shows, ends the session of `shell`, and fails unless the toast goes then. */
export async function expectToGoWithTheSession(shell: StandInShell, title: string): Promise<void> {
  await waitFor(() => expect(toastOf(title)).toBeDefined());
  const person = personWithClock();
  await person.unhover(document.body);
  await act(async () => shell.send('session_ended', null));
  moveClock(500);
  expect(screen.queryByText(title)).toBeNull();
  vi.useRealTimers();
}

/** Has the API on `shell` answer 204 to the request of `operation` that waits. */
export async function answersEnded(
  shell: StandInShell,
  operation: Parameters<StandInShell['answerWaiting']>[0],
): Promise<void> {
  await act(async () => shell.answerWaiting(operation, ENDED));
}

/** Shows No workspace, of a deployment that offers `offered`, to a person who was in Acme alone, which they left. */
export async function acmeLeft(offered: Capabilities = WITH_ALL): Promise<StandInShell> {
  const shell = await settingsShown({ role: 'member', offered });
  shell.replies(LEAVE, ENDED);
  shell.replies(LIST, workspacesRead());
  await presses('Leave workspace');
  await userEvent.click(dialogs('Leave Acme?', 'Leave workspace'));
  await screen.findByRole('heading', { name: "You're not in a workspace" });
  await presses('Close');
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  return shell;
}
