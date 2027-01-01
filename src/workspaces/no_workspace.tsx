// No workspace, `App-11-No-workspace.dc.html` and `App-12-No-workspace-states.dc.html`: the page that the
// window's frame's column shows where the person is in no workspace (WORKSPACES-003), with the sentence that
// says which workspace went, where one did (WORKSPACES-016), the button that creates one, where the deployment
// lets its users (WORKSPACES-046), and the invitations that wait for the person, which the window's composition
// file gives it (WORKSPACES-058).

import type { ReactNode } from 'react';
import { Button, Icons, Skeleton } from '../components';
import { type LostFocus, useLosesFocus, useOpened } from '../shell';
import { useCapabilities } from '../startup';
import { focusControl } from './control';
import { CreateWorkspace } from './create';
import type { OpenWorkspace } from './held';
import { say } from './words';

/** What the page shows of the invitations that wait for the person. */
interface Invitations {
  /** Whether they are read for the first time, or again after that failed, while which nothing on the page can be pressed (UI-08). */
  readonly reading: boolean;
  /** The line under the title, which says the ways on that they give, or `null` for the page's own. */
  readonly line: string | null;
  /** What stands under the page's own, or `null` in a deployment without invitations. */
  readonly section: ReactNode;
}

/** What draws the page with the invitations that it holds while it does. */
interface WithInvitationsProps {
  /** Gives focus to the workspace's control, where the last control of the invitations went with it. */
  readonly giveFocus: () => void;
  readonly children: (invitations: Invitations) => ReactNode;
}

/** What the page takes. */
interface NoWorkspaceProps {
  /** The name of the workspace that went, or `null`. */
  readonly went: string | null;
  /** Opens a workspace that the person created. */
  readonly onCreated: (workspace: OpenWorkspace) => void;
  /** What gives the page the invitations, where something does. */
  readonly withInvitations?: (props: WithInvitationsProps) => ReactNode;
}

/** The page of a window that has no invitations to give it. */
const NoInvitations = ({ children }: WithInvitationsProps): ReactNode =>
  children({ reading: false, line: null, section: null });

/** What takes the focus that a control of the page held as it goes, such as with the page, as a workspace opens: the workspace's control, once that has gone. */
const TO_CONTROL: LostFocus = { lost: false, lose: () => queueMicrotask(focusControl) };

/** What the page shows under its tile, which goes with the page, and is drawn anew where the area that gives the invitations comes to give none. */
function UnderTile({ children }: { readonly children: ReactNode }) {
  return (
    <div ref={useLosesFocus<HTMLDivElement>(TO_CONTROL)} className="contents">
      {children}
    </div>
  );
}

/**
 * The page No workspace: the tile of a building, the sentence that says that the person has no access to the
 * workspace `went`, where it is given, `You're not in a workspace`, the ways on, `Create workspace`, where the
 * deployment lets its users create one, with which the dialog that the button opened goes, and the invitations,
 * and the line that names those ways, or who to ask where there is none.
 */
export function NoWorkspace({
  went,
  onCreated,
  withInvitations: WithInvitations = NoInvitations,
}: NoWorkspaceProps) {
  const { features } = useCapabilities();
  const { isOpen, open, close } = useOpened(focusControl);
  const creates = features.workspace_creation === true;
  if (isOpen && !creates) {
    close();
  }
  return (
    <div className="flex flex-1 items-center justify-center py-6">
      <div className="flex w-[440px] max-w-full flex-col items-center gap-5 text-center">
        <span className="inline-flex size-10 items-center justify-center rounded-card bg-inset text-ink-2 shadow-hairline">
          <Icons.Building />
        </span>
        <WithInvitations giveFocus={focusControl}>
          {({ reading, line, section }) => (
            <UnderTile>
              <div className="flex flex-col items-center gap-1.5">
                {went === null ? null : (
                  <p role="status" className="type-body m-0 text-ink">
                    {say.noAccessLine(went)}
                  </p>
                )}
                <h1 className="type-heading m-0">{say.notInWorkspace}</h1>
                {reading ? (
                  <Skeleton animationType="none" className="my-[5px] h-2.5 w-[220px] rounded-pill" />
                ) : (
                  <p className="type-body m-0 text-ink-2">
                    {line ?? (creates ? say.createToStart : say.askToBeAdded)}
                  </p>
                )}
              </div>
              {creates && !reading ? (
                <Button variant="primary" onPress={({ target }) => open(target)}>
                  {say.createWorkspace}
                </Button>
              ) : null}
              {section}
            </UnderTile>
          )}
        </WithInvitations>
      </div>
      <CreateWorkspace isOpen={isOpen} onClose={close} onCreated={onCreated} />
    </div>
  );
}
