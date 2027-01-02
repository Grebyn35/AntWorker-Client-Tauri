// The section of the page Settings in which a person leaves the workspace, after a confirmation
// (`App-10-Settings-states.dc.html`, `Dlg-06-Confirmations.dc.html`, WORKSPACES-037, WORKSPACES-039,
// WORKSPACES-040).

import { Button } from '../components';
import { Confirmation, Section, SectionLine, send, toastDone, useOpened } from '../shell';
import { useUntilSessionEnds } from '../startup';
import type { OpenWorkspace } from './held';
import { useOpenWorkspace } from './open';
import { say } from './words';

/** What the section takes: the open workspace, and what gives the focus on once its button has gone. */
export interface EndingProps {
  readonly workspace: OpenWorkspace;
  readonly giveFocus: () => void;
}

/** The section, whose button asks before the person leaves `workspace`. */
export function Leave({ workspace: { id, name }, giveFocus }: EndingProps) {
  const { ends, changes } = useOpenWorkspace();
  /** The name of what is under way until it has ended, also once the section has gone and come back. */
  const ending = `leave ${id}`;
  const untilSessionEnds = useUntilSessionEnds();
  const { isOpen, open, close } = useOpened(giveFocus);
  const leave = async (): Promise<() => void> => {
    await ends(id, () =>
      send({ operation: 'POST /v1/workspaces/{workspace_id}/leave', path: { workspace_id: id } }),
    );
    // The toast names the workspace, so it goes with the session (ARCH-13).
    return () => untilSessionEnds(toastDone(say.youLeft(name)));
  };
  return (
    <Section title={say.leaveWorkspace}>
      <SectionLine>{say.whatLeavingEnds}</SectionLine>
      <div className="flex">
        <Button
          variant="secondary"
          isPending={changes.changing.has(ending)}
          onPress={({ target }) => open(target)}
        >
          {say.leaveWorkspace}
        </Button>
      </div>
      <Confirmation
        isOpen={isOpen}
        onClose={close}
        icon="WarningTriangle"
        losesForGood
        title={say.leaveThis(name)}
        line={say.accessEnds}
        confirm={say.leaveWorkspace}
        act={() => changes.during(ending, leave)}
        failedTitle={say.couldntLeave(name)}
        // A toast stays past the session, so it names no workspace (ARCH-13).
        goneTitle={say.couldntLeaveIt}
      />
    </Section>
  );
}
