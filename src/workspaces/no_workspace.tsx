// No workspace, `App-12-No-workspace-states.dc.html`: the page that the window's frame's column shows where
// the person is in no workspace (WORKSPACES-003), with the sentence that says which workspace went, where one
// did (WORKSPACES-016), and the button that creates one, where the deployment lets its users (WORKSPACES-046).

import { Button, Icons } from '../components';
import { useOpened } from '../shell';
import { useCapabilities } from '../startup';
import { focusControl } from './control';
import { CreateWorkspace } from './create';
import type { OpenWorkspace } from './held';
import { say } from './words';

/** What the page takes. */
interface NoWorkspaceProps {
  /** The name of the workspace that went, or `null`. */
  readonly went: string | null;
  /** Opens a workspace that the person created. */
  readonly onCreated: (workspace: OpenWorkspace) => void;
}

/**
 * The page No workspace: the tile of a building, the sentence that says that the person has no access to the
 * workspace `went`, where it is given, `You're not in a workspace`, and the way on: `Create workspace`, or who
 * to ask, where the deployment lets nobody create one, with which the dialog that the button opened goes.
 */
export function NoWorkspace({ went, onCreated }: NoWorkspaceProps) {
  const { features } = useCapabilities();
  const { isOpen, open, close } = useOpened(focusControl);
  if (isOpen && !features.workspace_creation) {
    close();
  }
  return (
    <div className="flex flex-1 items-center justify-center py-6">
      <div className="flex w-[440px] max-w-full flex-col items-center gap-5 text-center">
        <span className="inline-flex size-10 items-center justify-center rounded-card bg-inset text-ink-2 shadow-hairline">
          <Icons.Building />
        </span>
        <div className="flex flex-col gap-1.5">
          {went === null ? null : (
            <p role="status" className="type-body m-0 text-ink">
              {say.noAccessLine(went)}
            </p>
          )}
          <h1 className="type-heading m-0">{say.notInWorkspace}</h1>
          <p className="type-body m-0 text-ink-2">
            {features.workspace_creation ? say.createToStart : say.askToBeAdded}
          </p>
        </div>
        {features.workspace_creation ? (
          <Button variant="primary" onPress={({ target }) => open(target)}>
            {say.createWorkspace}
          </Button>
        ) : null}
      </div>
      <CreateWorkspace isOpen={isOpen} onClose={close} onCreated={onCreated} />
    </div>
  );
}
