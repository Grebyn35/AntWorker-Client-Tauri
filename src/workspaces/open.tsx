// The workspace that is open, which the area reads as the window's frame is drawn, and holds while
// the window's frame is drawn (ARCH-13): the one that the device keeps, or else the first of the person's
// workspaces, `GET /v1/workspaces`, or none (WORKSPACES-001), or the one that the switcher opened
// since (WORKSPACES-005), or that the person created or joined (WORKSPACES-048, WORKSPACES-057), each of which the device keeps (WORKSPACES-011), and which the area reads
// again where a frame says that it changed (WORKSPACES-012), and in whose place the next opens
// where it went (WORKSPACES-015), or where the person left or deleted it. Its reads are `Reads`, of
// `reads.ts`, but for that of a workspace that the person joined, before it opens.

import { createContext, type ReactNode, use, useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { type OperationName, operations, type Permission, type Role } from '../contract';
import { type Changes, send, useChanges } from '../shell';
import { useFrames } from '../startup';
import type { OpenState } from './held';
import { sameWorkspace } from './kept';
import { Reads } from './reads';

/**
 * Where the read of the workspace that opens is, what sends it again, as where it failed, what opens another
 * (`choose`, `openById`), and what reads, changes and ends the open one, as {@link Reads} says of each.
 */
type OpenRead = OpenState &
  Pick<Reads, 'again' | 'choose' | 'now' | 'readOne' | 'change' | 'ends'> & {
    /**
     * Opens the workspace `id`, which the person joined, as by accepting an invitation to it: reads it, and has it
     * be the open one, as `choose` does, and read again, since a frame that changed it during that read named no
     * workspace that was open (WORKSPACES-057). Rejects with the read's failure, where the workspace isn't open by then.
     */
    readonly openById: (id: string) => Promise<void>;
    /** What the page Settings began that is under way, by a name that holds the workspace's ID, also where the page has gone since. */
    readonly changes: Changes;
  };

/** The operation that reads a workspace by its ID. */
const BY_ID = 'GET /v1/workspaces/{workspace_id}';

/** The read of the workspace that opens, which `HeldWorkspace` holds. */
const Held = createContext<OpenRead | null>(null);

/** Reads that no area draws, which read nothing and answer at once. */
const UNDRAWN = new Reads({ draw: () => undefined, drawNow: () => undefined });

/**
 * The reads of the `HeldWorkspace` that is drawn, or {@link UNDRAWN} while none is, so that nothing
 * holds the reads of an area that went, with what they held (ARCH-13).
 */
let drawnReads = UNDRAWN;

/**
 * The area's answer to a refusal of `request.permission_denied`, which the window's composition
 * file gives the bridge (SHELL-082, ADR-0054): whether `permission` went from the workspace
 * `workspace`, which the drawn `HeldWorkspace` reads again where it is the open one, `false` at once
 * where none is drawn (WORKSPACES-014, WORKSPACES-018), and `false` once the read ends where it
 * stopped being drawn before (WORKSPACES-023).
 */
export function readPermissionsAgain(workspace: string, permission: Permission): Promise<boolean> {
  return drawnReads.permissionDenied(workspace, permission);
}

/**
 * The area's answer to a refusal of `request.not_found`, which the window's composition file gives
 * the bridge (SHELL-085, ADR-0056): whether the person is no member of the workspace `workspace`,
 * which the drawn `HeldWorkspace` reads again where it is the open one, `false` at once where none
 * is drawn (WORKSPACES-020), and `false` once the read ends where it stopped being drawn before
 * (WORKSPACES-023).
 */
export function readWorkspaceAgain(workspace: string): Promise<boolean> {
  return drawnReads.notFound(workspace);
}

/**
 * Reads the person's workspaces, `GET /v1/workspaces` with `limit` 100, as it is drawn, and holds
 * the one of them that the device keeps, or else the first, which the person joined last, as the
 * workspace that is open, or that the person is in none where it answers none, or that it failed,
 * for what it draws, `children`, until it reads again (WORKSPACES-001), and holds the workspace that
 * the switcher opens, or that the person created or joined, in the open one's place (WORKSPACES-005,
 * WORKSPACES-048, WORKSPACES-057). It reads the open workspace again
 * where a frame says that it changed (WORKSPACES-012, WORKSPACES-013), the next where it went
 * (WORKSPACES-015, WORKSPACES-016), and the person's workspaces where they are in none and a frame
 * asks for them (WORKSPACES-017).
 */
export function HeldWorkspace({ children }: { readonly children: ReactNode }) {
  const [read, setRead] = useState<OpenState>({ state: 'reading' });
  const [reads] = useState(
    () =>
      new Reads({
        draw: setRead,
        // Drawn before the answers of the read are given, so that a control that the read takes
        // away is gone when the code that sent its request learns that it ended (WORKSPACES-014).
        drawNow: (state) => flushSync(() => setRead(state)),
      }),
  );
  useEffect(() => {
    reads.start();
    return () => reads.stop();
  }, [reads]);
  // Held in the commit that draws the area, so that a request refused once it shows finds it.
  useLayoutEffect(() => {
    drawnReads = reads;
    return () => {
      if (drawnReads === reads) {
        drawnReads = UNDRAWN;
      }
    };
  }, [reads]);
  useFrames('workspace.updated', reads.frame);
  useFrames('workspace.transferred', reads.frame);
  useFrames('stream.opened', reads.frame);
  useFrames('stream.closed', reads.frame);
  useFrames('membership.created', reads.frame);
  const changes = useChanges();
  const { again, choose, now, readOne, change, ends } = reads;
  const openById = useCallback(
    async (id: string): Promise<void> => {
      try {
        const { body } = await send({ operation: BY_ID, path: { workspace_id: id } });
        choose(body, true);
      } catch (failure) {
        // A frame may have had it open meanwhile, where the person was in none (WORKSPACES-017).
        const held = now();
        if (held.state !== 'read' || held.open === null || !sameWorkspace(held.open.id, id)) {
          throw failure;
        }
      }
    },
    [choose, now],
  );
  const given = { ...read, again, choose, openById, now, readOne, change, ends, changes };
  return <Held value={given}>{children}</Held>;
}

/** The read of the workspace that opens, in what `HeldWorkspace` draws. Throws in what it doesn't draw. */
export function useOpenWorkspace(): OpenRead {
  const read = use(Held);
  if (read === null) {
    throw new Error('the workspace that opens is read by what HeldWorkspace draws');
  }
  return read;
}

/** The operations that a member of a workspace may send there, each of which names the permission that it takes. */
type WorkspaceOperation = {
  [Name in OperationName]: (typeof operations)[Name]['access'] extends 'workspace' ? Name : never;
}[OperationName];

/**
 * Says of an operation whether the person may send it in the open workspace: whether the
 * permissions that the area holds of it name the operation's `x-permission`, and `false` of every
 * one where no workspace is open (UI-04, WORKSPACES-024). It is asked in what `HeldWorkspace`
 * draws, and throws in what it doesn't draw.
 */
export function useMaySend(): (operation: WorkspaceOperation) => boolean {
  const read = useOpenWorkspace();
  const permissions = read.state === 'read' ? (read.open?.permissions ?? []) : [];
  return (operation) => permissions.includes(operations[operation].permission);
}

/** The roles, from the highest rank to the lowest, as the contract orders them. */
const RANKED: readonly Role[] = ['owner', 'admin', 'member'];

/**
 * The roles that rank below the person's own in the open workspace, from the highest, and none where no
 * workspace is open (WORKSPACES-059): those that they may give, and whose holders they may act on. It is asked
 * in what `HeldWorkspace` draws, and throws in what it doesn't draw.
 */
export function useRolesBelow(): readonly Role[] {
  const read = useOpenWorkspace();
  const role = read.state === 'read' ? read.open?.role : undefined;
  return role === undefined ? [] : RANKED.slice(RANKED.indexOf(role) + 1);
}
