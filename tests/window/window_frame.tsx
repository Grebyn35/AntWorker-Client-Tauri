// What the window tests of the window's frame share (TEST-07): the start of each of `navigation`'s
// tests of it, the pages that the window's composition file gives the window's frame, and those of
// a workspace of the boards with the places that a test gives in place of theirs, the window's
// frame of the workspace Acme and of the account of Olivia Owner, a stand-in for the shell that
// answers what the window's frame asks it, how a test finds the account's control, opens the
// account menu and the Account sidebar, draws the window's frame with the Account sidebar open, and
// finds the menu's `Theme` and `Sign out`, how it reads the theme chosen in the menu, the title of
// the page that the column shows and whether the menu's `Sign out` is working, and the statuses of
// the sidebar's lines that a screen reader hears.

import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { expect } from 'vitest';
import { type IconName, Sidebar } from '../../src/components';
import { type Page, type Pages, showChosen, WindowFrame, type WindowFrameProps } from '../../src/navigation';
import { HeldPictures, HeldUpdate, type SendFailure } from '../../src/shell';
import { draw } from './draw';
import { type StandInShell, shellTakingLines } from './shell';
import { giveSystemTheme } from './system';
import { answerTheUpdate } from './update';

/** Starts a test of the window's frame on a system whose setting is light, with nothing chosen on the device. */
export function startWindowFrameTest(): void {
  giveSystemTheme(window, false);
  showChosen(window, null);
}

/** A page whose entry shows `icon` and `words`, and which draws its title, `words`. */
export function page(key: string, icon: IconName, words: string): Page {
  return { key, icon, words, page: <h1>{words}</h1> };
}

/** The workspace's page Members. */
export const MEMBERS = page('members', 'Group', 'Members');

/** The workspace's page Files. */
export const FILES = page('files', 'Folder', 'Files');

/** Superadmin's page All workspaces. */
export const ALL_WORKSPACES = page('all', 'Building', 'All workspaces');

/** The account's page Profile. */
export const PROFILE = page('profile', 'User', 'Profile');

/** The account's page Security. */
export const SECURITY = page('security', 'Lock', 'Security');

/**
 * The pages of a workspace of the boards, Members and Files, and the account's Profile and Security,
 * with no page of the fork's own or of Superadmin's, and, in place of each of these places, the one
 * that `pages` gives.
 */
export function pagesWith(pages: Partial<Pages> = {}): Pages {
  return { own: [], workspace: [MEMBERS, FILES], everyWorkspace: [], account: [PROFILE, SECURITY], ...pages };
}

/** The workspace's pages Members and Files, Superadmin's All workspaces, and the account's Profile and Security. */
export const THE_PAGES: Pages = pagesWith({ everyWorkspace: [ALL_WORKSPACES] });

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
  /** The account's `avatar_url`, the path of its picture, none where none is given. */
  readonly avatar_url?: string;
  /** The account's name, `Olivia Owner` where none is given. */
  readonly accountName?: string;
}

/**
 * What the window's frame of the workspace Acme, whose name the way back says, or the name that the
 * test gives, and the account of Olivia Owner, or of the name that the test gives, is drawn with,
 * with the pages, the sign-out, the action, the page of no page and the account's `avatar_url` that
 * the test gives.
 */
export function windowFrameProps({
  pages = THE_PAGES,
  signOut = () => Promise.resolve(null),
  action,
  workspaceName = 'Acme',
  workspaceKey = workspaceName === null ? null : 'acme',
  noPage,
  avatar_url,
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
      ...(avatar_url === undefined ? {} : { avatar_url }),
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
 * Has `shell` answer what the window's frame asks the shell: the ask for the ready update of the
 * update that the window holds, which the window's frame reads (SHELL-080), and the version that
 * runs, as `answerTheUpdate` does, with the update that the test gives, the window's frame's ask of
 * whether the stream reconnects, as the test gives it, and each choice, which it keeps.
 */
export function answerTheWindowFrame(
  shell: StandInShell,
  { ready = null, reconnecting = false }: WindowFrameShell = {},
): void {
  answerTheUpdate(shell, ready);
  shell.answer('reconnecting', () => reconnecting);
  keepEachChoice(shell);
}

/** Has `shell` answer each choice that the window asks it to keep, as kept (SHELL-074). */
export function keepEachChoice(shell: StandInShell): void {
  shell.answer('choose', () => null);
}

/** A stand-in for the shell that answers the window's frame as {@link answerTheWindowFrame} has it. */
export function windowFrameShell(answers: WindowFrameShell = {}): StandInShell {
  const shell = shellTakingLines();
  answerTheWindowFrame(shell, answers);
  return shell;
}

/**
 * The name of the account's control of the account named `name`, Olivia Owner where none is given,
 * `<name>, account menu`, which the account menu that the control opens has too (NAVIGATION-006).
 */
export function accountMenuOf(name = 'Olivia Owner'): string {
  return `${name}, account menu`;
}

/**
 * The account's control of the account named `name`, Olivia Owner where none is given, which its
 * name ({@link accountMenuOf}) finds. Throws where the page shows none.
 */
export function accountControl(name = 'Olivia Owner'): HTMLElement {
  return screen.getByRole('button', { name: accountMenuOf(name) });
}

/** The account's control of the account named `name`, as {@link accountControl} finds it, once the page shows it. */
export function accountControlShown(name = 'Olivia Owner'): Promise<HTMLElement> {
  return screen.findByRole('button', { name: accountMenuOf(name) });
}

/**
 * Opens the account menu of the account named `name`, Olivia Owner where none is given, with a
 * press of its control, once the window's frame shows the control, and gives the menu.
 */
export async function openAccountMenu(name = 'Olivia Owner'): Promise<HTMLElement> {
  await userEvent.click(await accountControlShown(name));
  return screen.findByRole('dialog', { name: accountMenuOf(name) });
}

/**
 * Fails unless `button`, such as the account menu's `Sign out`, shows the spinner and takes no
 * press, where `working`, and shows none and takes a press otherwise (NAVIGATION-008).
 */
export function expectWorking(button: HTMLElement, working: boolean): void {
  expect(within(button).queryByRole('status', { hidden: true }) !== null).toBe(working);
  expect(button.getAttribute('aria-disabled')).toBe(working ? 'true' : null);
}

/** Opens the Account sidebar with a press of `Account` in the account menu of Olivia Owner, which this opens. */
export async function toAccount(): Promise<void> {
  await userEvent.click(within(await openAccountMenu()).getByRole('button', { name: 'Account' }));
}

/**
 * What the function that {@link accountSidebarDrawn} gives draws the window's frame with: what
 * {@link windowFrameOf} takes, but for the pages, which are those of {@link pagesWith}, with the
 * places that `pages` gives in place of theirs.
 */
type DrawnAgainWith = Omit<WindowFrameOf, 'pages'> & { readonly pages?: Partial<Pages> };

/**
 * Draws the window's frame with the pages of {@link pagesWith}, on a stand-in that answers it
 * ({@link windowFrameShell}), opens the Account sidebar ({@link toAccount}), and gives a function
 * that draws the window's frame again, with what it is given ({@link DrawnAgainWith}).
 */
export async function accountSidebarDrawn(): Promise<(again?: DrawnAgainWith) => void> {
  windowFrameShell();
  const { redraw } = draw(windowFrameOf({ pages: pagesWith() }));
  await toAccount();
  return ({ pages, ...of } = {}) => redraw(windowFrameOf({ ...of, pages: pagesWith(pages) }));
}

/**
 * The `Sign out` of the account menu of Olivia Owner, once the menu is open, which this opens where
 * it isn't ({@link openAccountMenu}).
 */
export async function menuSignOut(): Promise<HTMLElement> {
  const menu = screen.queryByRole('dialog', { name: accountMenuOf() }) ?? (await openAccountMenu());
  return within(menu).getByRole('button', { name: 'Sign out' });
}

/** The group `Theme` of `menu`, the account menu. */
export function themeIn(menu: HTMLElement): HTMLElement {
  return within(menu).getByRole('group', { name: 'Theme' });
}

/** The group `Theme` of the account menu of Olivia Owner, which this opens ({@link openAccountMenu}). */
export async function menuTheme(): Promise<HTMLElement> {
  return themeIn(await openAccountMenu());
}

/** The words of the tab that is chosen in `theme`, the account menu's group `Theme`. */
export function chosenIn(theme: HTMLElement): string | null {
  return within(theme).getByRole('tab', { selected: true }).textContent;
}

/** The title of the page that the column shows. */
export function openTitle(): string {
  return within(screen.getByRole('main')).getByRole('heading', { level: 1 }).textContent ?? '';
}

/** A line of the sidebar: that the stream reconnects (NAVIGATION-015), or that an update is ready (NAVIGATION-010). */
export type SidebarLine = 'reconnecting' | 'update';

/**
 * The status that a screen reader hears of the sidebar's line `line`: the sidebar's first status
 * for the stream's, above the update's, and its last for the update's.
 */
export function heardOf(line: SidebarLine): HTMLElement {
  const statuses = within(screen.getByRole('complementary')).getAllByRole('status');
  const status = line === 'reconnecting' ? statuses[0] : statuses.at(-1);
  if (status === undefined) {
    throw new Error('the sidebar holds no status');
  }
  return status;
}

/**
 * The first element of `selector` in the part of the window's frame that holds the sidebar's line
 * `line`, whose status {@link heardOf} gives, or `null` where it holds none.
 */
export function ofTheLine(line: SidebarLine, selector: string): Element | null {
  return heardOf(line).parentElement?.querySelector(selector) ?? null;
}
