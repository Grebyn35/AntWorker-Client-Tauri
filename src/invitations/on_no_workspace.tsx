// The invitations that wait for a person who is in no workspace, which the window's composition file gives the
// page No workspace (ARCH-12), where answering them is the main thing to do (`App-11-No-workspace.dc.html`,
// `App-12-No-workspace-states.dc.html`).

import type { ReactNode } from 'react';
import { useCapabilities } from '../startup';
import { useReceived } from './received';
import { ReceivedList, showsNone } from './received_rows';
import { say } from './words';

/** What the page No workspace takes of the invitations. */
interface OnPage {
  /** Whether they are read for the first time, or again after that failed. */
  readonly reading: boolean;
  /** The line under the title, where one waits, or `null` for the page's own. */
  readonly line: string | null;
  readonly section: ReactNode;
}

/** What this takes. */
interface OnNoWorkspaceProps {
  /** Gives focus on where the last control of the invitations went with it. */
  readonly giveFocus: () => void;
  /** Draws the page with what it is given. */
  readonly children: (invitations: OnPage) => ReactNode;
}

/** What the page takes where the deployment has no invitations. */
const NONE: OnPage = { reading: false, line: null, section: null };

/** Draws the page No workspace, `children`, with the invitations that wait for the person, where the deployment has invitations. */
export function OnNoWorkspace(props: OnNoWorkspaceProps) {
  return useCapabilities().features.invitations === true ? <Waiting {...props} /> : props.children(NONE);
}

/** Does nothing once the workspace of an invitation is open: the page goes as it opens. */
const nothing = (): void => undefined;

/** The page with the invitations that wait. */
function Waiting({ giveFocus, children }: OnNoWorkspaceProps) {
  const { features } = useCapabilities();
  const received = useReceived(nothing);
  const { kind } = received.list.shown;
  return children({
    reading: kind === 'bars',
    line:
      kind === 'rows' && !showsNone(received)
        ? features.workspace_creation === true
          ? say.createOrAccept
          : say.acceptToJoin
        : null,
    section: <ReceivedList received={received} place="page" giveFocus={giveFocus} />,
  });
}
