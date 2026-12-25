// The window's frame around every page: the sidebar, with the pages that the window's composition
// file gives it in their sections, the Account sidebar in its place, and the column of the page
// that is open (ARCH-12, ADR-0049).

import {
  type ComponentProps,
  Fragment,
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { type IconName, Sidebar } from '../components';
import type { SendFailure } from '../shell';
import { type Account, AccountMenu } from './account_menu';
import { heldChoices, makeChoice } from './chosen';
import { ReconnectingLine } from './reconnecting_line';
import { UpdateLine } from './update_line';
import { say } from './words';

/** A page of the window's frame, which its area gives the window's frame through the window's composition file. */
export interface Page {
  /** What tells the page from the window's frame's other pages, which no other of them has. */
  readonly key: string;
  /** The icon of the page's entry, which the sidebar's rail shows alone. */
  readonly icon: IconName;
  /** The words of the page's entry, which are its area's. */
  readonly words: string;
  /** The page, with its title, which the column shows while the page is open. */
  readonly page: ReactNode;
}

/** The window's frame's pages, in the window's frame's four places. */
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

/** What the window's composition file gives the window's frame. */
export interface WindowFrameProps {
  /** The pages, in the window's frame's four places. */
  readonly pages: Pages;
  /**
   * The workspace's control, which the sidebar's top holds before the collapse button, for a sidebar
   * that is folded to its rail where `folded` holds.
   */
  readonly workspace: (folded: boolean) => ReactNode;
  /**
   * The open workspace's key, which tells it from the person's other workspaces, by which the
   * window's frame opens the first page where another workspace opens (NAVIGATION-018), or `null`
   * where no workspace is open.
   */
  readonly workspaceKey: string | null;
  /**
   * The open workspace's name, which the way back of the Account sidebar names, or `null` where no
   * workspace is open, where the way back is `Back`.
   */
  readonly workspaceName: string | null;
  /** The person whose account the sidebar's foot shows. */
  readonly account: Account;
  /**
   * Signs the person out, and settles once the sign-out has ended, whether it ended the session or
   * failed, with its failure where `Sign out` waits after it (UI-06), and otherwise with `null`.
   */
  readonly signOut: () => Promise<SendFailure | null>;
  /** The action beside the account's control, such as the bell, where there is one. */
  readonly action?: ReactNode;
  /** The page that the column shows where the sidebar is given no page, such as No workspace, where there is one. */
  readonly noPage?: ReactNode;
}

/** The sidebar that the window's frame shows: the workspace's, or the Account sidebar. */
type Shown = 'workspace' | 'account';

/**
 * A section of the sidebar that fades in, by `motion-fade-in`, where it shows in the drawing that
 * changes the sidebar to Account or back, as `fades` says then, and not where it shows later, such
 * as where the window's frame is first given a page of its place (NAVIGATION-017).
 */
function Section({ fades, ...props }: ComponentProps<typeof Sidebar.Section> & { readonly fades: boolean }) {
  const [fade] = useState(fades);
  return <Sidebar.Section {...props} className={fade ? 'motion-fade-in' : undefined} />;
}

/**
 * The column that shows the page `children`, which scrolls as one. Each page is given a column of its
 * own, by the page's key, and for a page of the workspace's sidebar by the open workspace's key too,
 * so that it opens at its top (NAVIGATION-004, NAVIGATION-018).
 */
function Column({ children }: { readonly children: ReactNode }) {
  return (
    <main className="m-2 ml-0 flex min-w-0 flex-1 flex-col overflow-y-auto rounded-window bg-surface px-8 pt-7 pb-8 shadow-hairline">
      <div className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-5">{children}</div>
    </main>
  );
}

/** The page of `pages` whose key is `key`, or else the first of them, or none where they are none. */
function pageOf(pages: readonly Page[], key: string | null): Page | undefined {
  return pages.find((page) => page.key === key) ?? pages[0];
}

/**
 * Whether this drawing changes the sidebar to Account or back, in which its sections fade in, and
 * what marks the next drawing so (NAVIGATION-017).
 */
function useSwitching(): [boolean, () => void] {
  const [switching, setSwitching] = useState(false);
  useEffect(() => {
    if (switching) {
      setSwitching(false);
    }
  }, [switching]);
  return [switching, () => setSwitching(true)];
}

/**
 * What holds the window's frame's element, and what gives focus to the open page's entry in it once
 * the sidebar shows it, or, where the sidebar holds no page, to the account's control, whose class
 * is `sidebar__account` (NAVIGATION-009).
 */
function useToEntry(): [RefObject<HTMLDivElement | null>, () => void] {
  const [toEntry, setToEntry] = useState(false);
  const windowFrame = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (toEntry) {
      const within = windowFrame.current;
      (
        within?.querySelector<HTMLElement>('aside [aria-current="page"]') ??
        within?.querySelector<HTMLElement>('aside .sidebar__account')
      )?.focus();
      setToEntry(false);
    }
  }, [toEntry]);
  return [windowFrame, () => setToEntry(true)];
}

/**
 * The window's frame: the sidebar beside the column of the page that is open (NAVIGATION-003). The sidebar
 * holds the workspace's control and the collapse button at its top, the sections of the pages
 * that it is given, each section that holds one, the line that says that `startup` reconnects the
 * stream (NAVIGATION-015), the line of an update that is ready (NAVIGATION-010), and the account's
 * control at its foot, with the action that it is given beside it. The column shows the open
 * page: the first page of the sidebar as the window's frame opens, the page whose entry the person pressed,
 * and the first page again where the open page is given no more, or, where the sidebar is given no
 * page then, the first page that it is given after, and the page given no more doesn't open where
 * it is given again while the page that is open is still given, and `noPage` while the sidebar
 * holds no page (NAVIGATION-004), and the first page where it is given another workspace's key
 * (NAVIGATION-018). The sidebar starts folded as the window holds it, and asks the
 * shell to keep each fold on the device (NAVIGATION-005). `Account` in the account menu, which
 * shows where the window's frame is given an account page (NAVIGATION-006), shows the Account
 * sidebar in its place, on its first page, unfolded, which opens a page as the sidebar does where
 * its pages change, and its way back, `Back to <workspace>`, or `Back` where the window's frame is
 * given no workspace's name, shows the sidebar again, on the page that was open before, where it is
 * given then, and otherwise the first page, with focus on that page's entry, or, where the sidebar
 * holds no page, `noPage`, with focus on the account's control (NAVIGATION-009).
 */
export function WindowFrame({
  pages,
  workspace,
  workspaceKey,
  workspaceName,
  account,
  signOut,
  action,
  noPage,
}: WindowFrameProps) {
  const [shown, setShown] = useState<Shown>('workspace');
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [openWorkspace, setOpenWorkspace] = useState(workspaceKey);
  const [accountKey, setAccountKey] = useState<string | null>(null);
  const [folded, setFolded] = useState(() => heldChoices().sidebar_folded);
  const [switching, switched] = useSwitching();
  const [windowFrame, toEntry] = useToEntry();

  const ofWorkspace = [...pages.own, ...pages.workspace, ...pages.everyWorkspace];
  // Another workspace opens on the sidebar's first page, also where the Account sidebar shows,
  // whose way back then shows it (NAVIGATION-018).
  if (openWorkspace !== workspaceKey) {
    setOpenWorkspace(workspaceKey);
    setOpenKey(null);
  }
  // The account menu offers `Account` where the window's frame is given an account page (NAVIGATION-006).
  const offersAccount = pages.account.length > 0;
  // The key of a page of the sidebar that shows is held no more where the page is given no more, and
  // the key of each page that opens by itself is held, so that a page given no more doesn't open where
  // it is given again while the page that is open is still given, and the first page opens where
  // pages come after none (NAVIGATION-004). The workspace's page stays held while the Account sidebar shows, so that
  // the way back shows it where it is given then (NAVIGATION-009).
  if (shown === 'workspace' && openKey !== null && !ofWorkspace.some((page) => page.key === openKey)) {
    setOpenKey(null);
  }
  if (shown === 'account' && accountKey !== null && !pages.account.some((page) => page.key === accountKey)) {
    setAccountKey(null);
  }
  const openOfWorkspace = pageOf(ofWorkspace, openKey);
  if (shown === 'workspace' && openKey === null && openOfWorkspace !== undefined) {
    setOpenKey(openOfWorkspace.key);
  }
  const openOfAccount = pageOf(pages.account, accountKey);
  if (shown === 'account' && accountKey === null && openOfAccount !== undefined) {
    setAccountKey(openOfAccount.key);
  }
  const open = shown === 'workspace' ? openOfWorkspace : openOfAccount;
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
    switched();
  };
  const back = (): void => {
    setShown('workspace');
    switched();
    toEntry();
  };

  const sidebar =
    shown === 'workspace'
      ? [
          <Sidebar.Header key="header">
            {workspace(folded)}
            <Sidebar.CollapseButton />
          </Sidebar.Header>,
          <Sidebar.Content key="pages">
            {pages.own.length === 0 ? null : (
              <Section fades={switching} aria-label={say.ownPages}>
                {entries(pages.own, setOpenKey)}
              </Section>
            )}
            {pages.workspace.length === 0 ? null : (
              <Section fades={switching} label={say.workspace} aria-label={say.thisWorkspace}>
                {entries(pages.workspace, setOpenKey)}
              </Section>
            )}
          </Sidebar.Content>,
          pages.everyWorkspace.length === 0 ? null : (
            <Section fades={switching} key="every" label={say.superadmin} aria-label={say.everyWorkspace}>
              {entries(pages.everyWorkspace, setOpenKey)}
            </Section>
          ),
        ]
      : [
          <Section fades={switching} key="back">
            <Sidebar.Item icon="ArrowLeft" onPress={back}>
              {workspaceName === null ? say.back : say.backTo(workspaceName)}
            </Sidebar.Item>
          </Section>,
          <Sidebar.Content key="account">
            <Section fades={switching} label={say.account}>
              {entries(pages.account, setAccountKey)}
            </Section>
          </Sidebar.Content>,
        ];
  return (
    <div ref={windowFrame} className="flex h-screen bg-canvas text-ink">
      <Sidebar
        className="shrink-0"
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
            {...(offersAccount ? { onAccount: toAccount } : {})}
            signOut={signOut}
            beside={action !== undefined}
          />
          {action === undefined ? null : <Fragment key="action">{action}</Fragment>}
        </Sidebar.Footer>
      </Sidebar>
      <Column key={shown === 'workspace' ? `${workspaceKey} ${open?.key}` : `account ${open?.key}`}>
        {open === undefined && shown === 'workspace' ? noPage : open?.page}
      </Column>
    </div>
  );
}
