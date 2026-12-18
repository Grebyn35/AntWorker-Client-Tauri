// The window's frame around every page: the sidebar, with the pages that the window's composition
// file gives it in their sections, the Account sidebar in its place, and the column of the page
// that is open (ARCH-12, ADR-0049).

import { Fragment, type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { type IconName, Sidebar } from '../components';
import { type Account, AccountMenu } from './account_menu';
import { heldChoices, makeChoice } from './chosen';
import { ReconnectingLine } from './reconnecting_line';
import { UpdateLine } from './update_line';
import { say } from './words';

/** A page of the frame, which its area gives the frame through the window's composition file. */
export interface Page {
  /** What tells the page from the frame's other pages, which no other of them has. */
  readonly key: string;
  /** The icon of the page's entry, which the sidebar's rail shows alone. */
  readonly icon: IconName;
  /** The words of the page's entry, which are its area's. */
  readonly words: string;
  /** The page, with its title, which the column shows while the page is open. */
  readonly page: ReactNode;
}

/** The frame's pages, in the frame's four places. */
export interface Pages {
  /** A product's own pages, in the section above `Workspace`. */
  readonly own: readonly Page[];
  /** The open workspace's pages, in the section `Workspace`. */
  readonly workspace: readonly Page[];
  /** The pages of every workspace, in the section `Superadmin`, at the sidebar's foot. */
  readonly everyWorkspace: readonly Page[];
  /** The account's pages, in the Account sidebar. */
  readonly account: readonly Page[];
}

/** What the window's composition file gives the frame. */
export interface FrameProps {
  readonly pages: Pages;
  /** The workspace's control, which the sidebar's top holds before the collapse button. */
  readonly workspace: ReactNode;
  /** The open workspace's name, which the way back of the Account sidebar names. */
  readonly workspaceName: string;
  /** The person whose account the sidebar's foot shows. */
  readonly account: Account;
  /** Signs the person out, and settles once the sign-out has ended, whether it ended the session or failed. */
  readonly signOut: () => Promise<void>;
  /** The action beside the account's control, such as the bell, where there is one. */
  readonly action?: ReactNode;
}

/** The sidebar that the frame shows: the workspace's, or the Account sidebar. */
type Shown = 'workspace' | 'account';

/** The page of `pages` whose key is `key`, or else the first of them, or none where they are none. */
function pageOf(pages: readonly Page[], key: string | null): Page | undefined {
  return pages.find((page) => page.key === key) ?? pages[0];
}

/**
 * The frame: the sidebar beside the column of the page that is open (NAVIGATION-003). The sidebar
 * holds the workspace's control and the collapse button at its top, the sections of the pages
 * that it is given, each section that holds one, the line that says that `startup` reconnects the
 * stream (NAVIGATION-015), the line of an update that is ready (NAVIGATION-010), and the account's
 * control at its foot, with the action that it is given beside it. The column shows the open page, which is the first page of the sidebar until an entry opens another,
 * and again where the open page is given no more (NAVIGATION-004). The sidebar folds as the device
 * keeps it, and keeps each fold on the device (NAVIGATION-005). `Account` in the account menu shows
 * the Account sidebar in its place, on its first page, unfolded, and its way back shows the
 * sidebar again, on the page that was open, with focus on that page's entry (NAVIGATION-009).
 */
export function Frame({ pages, workspace, workspaceName, account, signOut, action }: FrameProps) {
  const [shown, setShown] = useState<Shown>('workspace');
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [accountKey, setAccountKey] = useState<string | null>(null);
  const [folded, setFolded] = useState(() => heldChoices().sidebar_folded);
  // Whether the sidebar has changed to Account or back, after which its rows fade in as they show.
  const [changed, setChanged] = useState(false);
  // Whether focus goes to the open page's entry once the sidebar shows it.
  const [toEntry, setToEntry] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (toEntry) {
      frame.current?.querySelector<HTMLElement>('aside [aria-current="page"]')?.focus();
      setToEntry(false);
    }
  }, [toEntry]);

  const ofWorkspace = [...pages.own, ...pages.workspace, ...pages.everyWorkspace];
  // A page that is given no more is open no more, so that it doesn't open by itself where it is
  // given again.
  if (openKey !== null && !ofWorkspace.some((page) => page.key === openKey)) {
    setOpenKey(null);
  }
  if (accountKey !== null && !pages.account.some((page) => page.key === accountKey)) {
    setAccountKey(null);
  }
  const open = shown === 'workspace' ? pageOf(ofWorkspace, openKey) : pageOf(pages.account, accountKey);
  const fade = changed ? 'motion-fade-in' : undefined;
  const entries = (list: readonly Page[], opens: (key: string) => void): ReactNode[] =>
    list.map((page) => (
      <Sidebar.Item key={page.key} icon={page.icon} current={page === open} onPress={() => opens(page.key)}>
        {page.words}
      </Sidebar.Item>
    ));
  const fold = (next: boolean): void => {
    setFolded(next);
    makeChoice(window, { sidebar_folded: next });
  };
  const toAccount = (): void => {
    setShown('account');
    setAccountKey(null);
    setChanged(true);
  };
  const back = (): void => {
    setShown('workspace');
    setChanged(true);
    setToEntry(true);
  };

  const sidebar =
    shown === 'workspace'
      ? [
          <Sidebar.Header key="header">
            {workspace}
            <Sidebar.CollapseButton />
          </Sidebar.Header>,
          <Sidebar.Content key="pages">
            {pages.own.length === 0 ? null : (
              <Sidebar.Section className={fade} aria-label={say.ownPages}>
                {entries(pages.own, setOpenKey)}
              </Sidebar.Section>
            )}
            {pages.workspace.length === 0 ? null : (
              <Sidebar.Section className={fade} label={say.workspace} aria-label={say.thisWorkspace}>
                {entries(pages.workspace, setOpenKey)}
              </Sidebar.Section>
            )}
          </Sidebar.Content>,
          pages.everyWorkspace.length === 0 ? null : (
            <Sidebar.Section
              key="every"
              className={fade}
              label={say.superadmin}
              aria-label={say.everyWorkspace}
            >
              {entries(pages.everyWorkspace, setOpenKey)}
            </Sidebar.Section>
          ),
        ]
      : [
          <Sidebar.Section key="back" className={fade}>
            <Sidebar.Item icon="ArrowLeft" onPress={back}>
              {say.backTo(workspaceName)}
            </Sidebar.Item>
          </Sidebar.Section>,
          <Sidebar.Content key="account">
            <Sidebar.Section className={fade} label={say.account}>
              {entries(pages.account, setAccountKey)}
            </Sidebar.Section>
          </Sidebar.Content>,
        ];
  return (
    <div ref={frame} className="flex h-screen bg-canvas text-ink">
      <Sidebar
        collapsed={shown === 'workspace' && folded}
        onCollapsedChange={fold}
        {...(shown === 'account' ? { 'aria-label': say.accountSidebar } : {})}
      >
        {sidebar}
        <ReconnectingLine />
        <UpdateLine folded={shown === 'workspace' && folded} />
        <Sidebar.Footer>
          <AccountMenu
            key="account"
            account={account}
            folded={shown === 'workspace' && folded}
            onAccount={toAccount}
            signOut={signOut}
            beside={action !== undefined}
          />
          {action === undefined ? null : <Fragment key="action">{action}</Fragment>}
        </Sidebar.Footer>
      </Sidebar>
      <main className="m-2 ml-0 flex min-w-0 flex-1 flex-col overflow-y-auto rounded-window bg-surface shadow-hairline">
        <div key={open?.key} className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col">
          {open?.page}
        </div>
      </main>
    </div>
  );
}
