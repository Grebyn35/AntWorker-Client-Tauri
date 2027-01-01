// What the window tests of a page of the open workspace that shows a list share (TEST-07): the page
// drawn as the window's composition file gives it to the window's frame, on a stand-in whose reads of
// the list the test gives.

import { waitFor } from '@testing-library/dom';
import { Fragment, type ReactNode } from 'react';
import { expect } from 'vitest';
import type { Capabilities, OperationName, WorkspaceItem } from '../../src/contract';
import type { Page } from '../../src/navigation';
import { HeldPictures, HeldTransfers, Toasts } from '../../src/shell';
import { HeldWorkspace } from '../../src/workspaces';
import type { Reply, SessionReply, StandInShell } from './shell';
import { capabilities, read, signedIn, startedOn } from './start';
import { giveSystemTheme } from './system';
import { shellKeeping } from './workspace_again';
import { ACME, workspacesRead } from './workspaces';

/** The page that `usePage` gives, as the window's frame shows it, or `No page` where the area gives none. */
function ShownPage({ usePage }: { readonly usePage: () => Page | null }) {
  const page = usePage();
  return <main>{page === null ? <h1>No page</h1> : page.page}</main>;
}

/** Whose page a test draws: the workspace that is open, the session of the person, and what the deployment offers. */
export interface Whose {
  /** Acme where none is given. */
  readonly workspace?: WorkspaceItem;
  /** Olivia's where none is given. */
  readonly session?: SessionReply;
  /** Those of `start.tsx` where none are given. */
  readonly capabilities?: Capabilities;
}

/** The page that a test draws: the area's hook that gives it, the operation that reads its list, and what else the stand-in answers. */
export interface PageOfAnArea {
  readonly usePage: () => Page | null;
  readonly list: OperationName;
  readonly prepare?: (shell: StandInShell) => void;
  /** What the window's composition file draws around the window's frame for the area, where it draws something. */
  readonly around?: (props: { readonly children: ReactNode }) => ReactNode;
}

/**
 * Draws the page of `area` for `whose` workspace and session, on a stand-in whose reads of the
 * page's list give `replies`, in turn, as the window's composition file draws it, beside the region
 * of the toasts, on a system whose settings are light and full motion, once the first read is sent,
 * and gives the stand-in.
 */
export async function pageDrawnFor(
  { usePage, list, prepare, around: Around = Fragment }: PageOfAnArea,
  { workspace = ACME, session = signedIn, capabilities: offered = capabilities }: Whose,
  ...replies: Reply[]
): Promise<StandInShell> {
  giveSystemTheme(window, false);
  const shell = shellKeeping(workspacesRead(workspace));
  shell.replies(list, ...replies);
  prepare?.(shell);
  startedOn(
    shell,
    [read(offered)],
    [session],
    <>
      <HeldPictures>
        <HeldTransfers>
          <HeldWorkspace>
            <Around>
              <ShownPage usePage={usePage} />
            </Around>
          </HeldWorkspace>
        </HeldTransfers>
      </HeldPictures>
      <Toasts />
    </>,
  );
  await waitFor(() => expect(shell.requestsOf(list)).toHaveLength(1));
  return shell;
}
