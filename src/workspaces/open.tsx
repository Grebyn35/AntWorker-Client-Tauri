// The workspace that is open, which the area reads as the window's frame is drawn, and holds while
// the frame is drawn (ARCH-13): the one that the device keeps, or else the first of the person's
// workspaces, `GET /v1/workspaces`, or none (WORKSPACES-001), or the one that the switcher opened
// since (WORKSPACES-005), each of which the device keeps (WORKSPACES-011).

import { createContext, type ReactNode, use, useCallback, useEffect, useRef, useState } from 'react';
import type { WorkspaceItem } from '../contract';
import { send } from '../shell';
import { isKept, keep } from './kept';

/** How many workspaces the read of the one that opens asks for: the most that the contract's `limit` takes. */
const OPENING = 100;

/**
 * Where the read of the workspace that opens is: under way, ended with a failure, or ended with the
 * workspace that is open, or `null` where the person is in none.
 */
type OpenState =
  | { readonly state: 'reading' }
  | { readonly state: 'failed' }
  | { readonly state: 'read'; readonly open: WorkspaceItem | null };

/** Where the read of the workspace that opens is, what sends it again, and what opens another. */
export type OpenRead = OpenState & {
  /** Sends the read again, as where it failed. */
  readonly again: () => void;
  /** Holds `workspace` as the workspace that is open, in the place of the one that was. */
  readonly choose: (workspace: WorkspaceItem) => void;
};

/** The read of the workspace that opens, which `HeldWorkspace` holds. */
const Held = createContext<OpenRead | null>(null);

/**
 * Reads the person's workspaces, `GET /v1/workspaces` with `limit` 100, as it is drawn, and holds
 * the one of them that the device keeps, or else the first, which the person joined last, as the
 * workspace that is open, or that the person is in none where it answers none, or that it failed,
 * for what it draws, `children`, until it reads again (WORKSPACES-001), and holds the workspace that
 * the switcher opens in the open one's place (WORKSPACES-005). The device keeps each workspace that
 * opens (WORKSPACES-011).
 */
export function HeldWorkspace({ children }: { readonly children: ReactNode }) {
  const [read, setRead] = useState<OpenState>({ state: 'reading' });
  // Whether `HeldWorkspace` is drawn, so that a read that ends once it is gone holds nothing.
  const drawn = useRef(true);
  const again = useCallback(() => {
    setRead({ state: 'reading' });
    send({ operation: 'GET /v1/workspaces', query: { limit: OPENING } }).then(
      (answer) => {
        if (drawn.current) {
          const { items } = answer.body;
          const open = items.find((item) => isKept(item.id)) ?? items[0] ?? null;
          if (open !== null) {
            keep(open.id);
          }
          setRead({ state: 'read', open });
        }
      },
      () => {
        if (drawn.current) {
          setRead({ state: 'failed' });
        }
      },
    );
  }, []);
  useEffect(() => {
    drawn.current = true;
    again();
    return () => {
      drawn.current = false;
    };
  }, [again]);
  const choose = useCallback((workspace: WorkspaceItem) => {
    keep(workspace.id);
    setRead({ state: 'read', open: workspace });
  }, []);
  return <Held value={{ ...read, again, choose }}>{children}</Held>;
}

/** The read of the workspace that opens, in what `HeldWorkspace` draws. Throws in what it doesn't draw. */
export function useOpenWorkspace(): OpenRead {
  const read = use(Held);
  if (read === null) {
    throw new Error('the workspace that opens is read by what HeldWorkspace draws');
  }
  return read;
}
