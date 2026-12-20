// What the window tests of `navigation`'s window's frame share (TEST-07): the start of each test,
// a page that the window's composition file gives the window's frame, the window's frame of the workspace Acme and of
// the account of Olivia Owner, and a stand-in for the shell that answers what the window's frame asks it.

import type { ReactNode } from 'react';
import { type IconName, Sidebar } from '../../src/components';
import { type Page, type Pages, showChosen, WindowFrame, type WindowFrameProps } from '../../src/navigation';
import { HeldPictures, HeldUpdate, type SendFailure } from '../../src/shell';
import { type StandInShell, shellTakingLines } from './shell';
import { giveSystemTheme } from './system';

/** Starts a test of the window's frame on a system whose setting is light, with nothing chosen on the device. */
export function startWindowFrameTest(): void {
  giveSystemTheme(window, false);
  showChosen(window, null);
}

/** A page whose entry shows `icon` and `words`, and which draws its title, `words`. */
export function page(key: string, icon: IconName, words: string): Page {
  return { key, icon, words, page: <h1>{words}</h1> };
}

/** The workspace's pages Members and Files, Superadmin's All workspaces, and the account's Profile and Security. */
export const THE_PAGES: Pages = {
  own: [],
  workspace: [page('members', 'Group', 'Members'), page('files', 'Folder', 'Files')],
  everyWorkspace: [page('all', 'Building', 'All workspaces')],
  account: [page('profile', 'User', 'Profile'), page('security', 'Lock', 'Security')],
};

/** What {@link windowFrameOf} draws the window's frame with, where the test gives it. */
export interface WindowFrameOf {
  /** The pages, {@link THE_PAGES} where none are given. */
  readonly pages?: Pages;
  /** The sign-out, one that settles at once where none is given. */
  readonly signOut?: () => Promise<SendFailure | null>;
  /** The action beside the account's control, none where none is given. */
  readonly action?: ReactNode;
  /** The open workspace's name, `Acme` where none is given, or `null` for no workspace. */
  readonly workspaceName?: string | null;
  /** The open workspace's key, `acme` where none is given and the name is not `null`, or `null` for no workspace. */
  readonly workspaceKey?: string | null;
  /** The page of the column where the sidebar is given no page, none where none is given. */
  readonly noPage?: ReactNode;
  /** The path of the account's picture, none where none is given. */
  readonly picture?: string;
  /** The account's name, `Olivia Owner` where none is given. */
  readonly accountName?: string;
}

/**
 * What the window's frame of the workspace Acme, whose name the way back says, or the name that the
 * test gives, and the account of Olivia Owner, or of the name that the test gives, is drawn with,
 * with the pages, the sign-out, the action, the page of no page and the path of the account's
 * picture that the test gives.
 */
export function windowFrameProps({
  pages = THE_PAGES,
  signOut = () => Promise.resolve(null),
  action,
  workspaceName = 'Acme',
  workspaceKey = workspaceName === null ? null : 'acme',
  noPage,
  picture,
  accountName = 'Olivia Owner',
}: WindowFrameOf = {}): WindowFrameProps {
  return {
    pages,
    workspace: () => <Sidebar.Workspace name="Acme" aria-label="Acme, switch workspace" />,
    workspaceKey,
    workspaceName,
    account: {
      name: accountName,
      email: 'owner@example.com',
      ...(picture === undefined ? {} : { picture }),
    },
    signOut,
    ...(action === undefined ? {} : { action }),
    ...(noPage === undefined ? {} : { noPage }),
  };
}

/**
 * The window's frame of the workspace Acme, or of the name that `of` gives, and the account of
 * Olivia Owner, or of the name that `of` gives, with what `of` gives, inside the update that the
 * window holds and the pictures that it holds, as the window's composition file draws it
 * (SHELL-080, SHELL-091).
 */
export function windowFrameOf(of: WindowFrameOf = {}) {
  return (
    <HeldUpdate>
      <HeldPictures>
        <WindowFrame {...windowFrameProps(of)} />
      </HeldPictures>
    </HeldUpdate>
  );
}

/** What a {@link windowFrameShell} answers the window's frame, where the test gives it. */
export interface WindowFrameShell {
  /** The update that is ready, none where none is given. */
  readonly ready?: { version: string } | null;
  /** Whether the stream reconnects, `false` where nothing is given. */
  readonly reconnecting?: boolean;
}

/**
 * Has `shell` answer the ask for the ready update of the update that the window holds, which the
 * window's frame reads (SHELL-080), and the frame's ask of whether the stream reconnects, as the
 * test gives them, answer the version, `1.4.2`, and keep each choice.
 */
export function answerTheWindowFrame(
  shell: StandInShell,
  { ready = null, reconnecting = false }: WindowFrameShell = {},
): void {
  shell.answer('update_status', () => ready);
  shell.answer('reconnecting', () => reconnecting);
  shell.answer('version', () => '1.4.2');
  shell.answer('choose', () => null);
}

/** A stand-in for the shell that answers the window's frame as {@link answerTheWindowFrame} has it. */
export function windowFrameShell(answers: WindowFrameShell = {}): StandInShell {
  const shell = shellTakingLines();
  answerTheWindowFrame(shell, answers);
  return shell;
}
