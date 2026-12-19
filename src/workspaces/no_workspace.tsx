// No workspace, `App-12-No-workspace-states.dc.html`'s state Neither: the page that the window's
// frame's column shows where the person is in no workspace (WORKSPACES-003), with the sentence that
// says which workspace went, where one did (WORKSPACES-016).

import { Icons } from '../components';
import { say } from './words';

/**
 * The page No workspace: the tile of a building, the sentence that says that the person has no
 * access to the workspace `went`, where it is given, `You're not in a workspace`, and who to ask
 * (WORKSPACES-003, WORKSPACES-016).
 */
export function NoWorkspace({ went }: { readonly went: string | null }) {
  return (
    <div className="flex flex-1 items-center justify-center py-6">
      <div className="flex w-[440px] max-w-full flex-col items-center gap-5 text-center">
        <span
          aria-hidden={true}
          className="inline-flex size-10 items-center justify-center rounded-card bg-inset text-ink-2 shadow-hairline"
        >
          <Icons.Building />
        </span>
        <div className="flex flex-col gap-1.5">
          {went === null ? null : (
            <p role="status" className="type-body m-0 text-ink">
              {say.noAccessLine(went)}
            </p>
          )}
          <h1 className="type-heading m-0">{say.notInWorkspace}</h1>
          <p className="type-body m-0 text-ink-2">{say.askToBeAdded}</p>
        </div>
      </div>
    </div>
  );
}
