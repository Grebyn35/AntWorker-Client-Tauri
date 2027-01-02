// The section of the page Settings in which its owner deletes the workspace, after a confirmation
// (`App-09-Settings.dc.html`, `Dlg-06-Confirmations.dc.html`, WORKSPACES-038 to WORKSPACES-040).

import { useState } from 'react';
import { Button } from '../components';
import { Confirmation, Section, SectionLine, send, toastDone, useOpened } from '../shell';
import { useUntilSessionEnds } from '../startup';
import type { EndingProps } from './leave';
import { MEMBERS } from './members_page';
import { useOpenWorkspace } from './open';
import { say } from './words';

/** How many members a read of a workspace's members asks for: the most that the contract's `limit` takes. */
const LIMIT = 100;

/**
 * How many members the workspace `id` has, or `null` where one read doesn't say: where it has more than
 * {@link LIMIT}, and where the read fails, of which nothing is said, since the question holds without the number.
 */
async function countMembers(id: string): Promise<number | null> {
  try {
    const { body } = await send({
      operation: MEMBERS,
      path: { workspace_id: id },
      query: { limit: LIMIT },
    });
    return body.next_cursor === null ? body.items.length : null;
  } catch {
    return null;
  }
}

/** The section, whose button asks before `workspace` is deleted, and says of how many members. */
export function Delete({ workspace: { id, name }, giveFocus }: EndingProps) {
  const { ends, changes } = useOpenWorkspace();
  /** The name of what is under way until it has ended, also once the section has gone and come back. */
  const ending = `deletion ${id}`;
  const untilSessionEnds = useUntilSessionEnds();
  const [members, setMembers] = useState<number | null>(null);
  const [isCounting, setCounting] = useState(false);
  const { isOpen, open, close } = useOpened(giveFocus);
  const ask = async (button: Element): Promise<void> => {
    setCounting(true);
    const members = await countMembers(id);
    setCounting(false);
    setMembers(members);
    // Once the person has left the page, no dialog is drawn that this opens.
    open(button);
  };
  const deletes = async (): Promise<() => void> => {
    await ends(id, () =>
      send({ operation: 'DELETE /v1/workspaces/{workspace_id}', path: { workspace_id: id } }),
    );
    // The toast names the workspace, so it goes with the session (ARCH-13).
    return () => untilSessionEnds(toastDone(say.wasDeleted(name)));
  };
  return (
    <Section title={say.deleteWorkspace}>
      <SectionLine>{say.whatDeletingEnds}</SectionLine>
      <div className="flex">
        <Button
          variant="secondary"
          isPending={isCounting || changes.changing.has(ending)}
          onPress={({ target }) => void ask(target)}
        >
          {say.deleteWorkspace}
        </Button>
      </div>
      <Confirmation
        isOpen={isOpen}
        onClose={close}
        icon="WarningTriangle"
        losesForGood
        title={say.deleteThis(name)}
        line={members === null ? say.deletedForEveryone : say.deletedForEach(members)}
        confirm={say.deleteWorkspace}
        act={() => changes.during(ending, deletes)}
        failedTitle={say.couldntDelete(name)}
        // A toast stays past the session, so it names no workspace (ARCH-13).
        goneTitle={say.couldntDeleteIt}
      />
    </Section>
  );
}
