// The workspace that is open, which the area reads as the window's frame is drawn, and holds while
// the frame is drawn (ARCH-13): the one that the device keeps, or else the first of the person's
// workspaces, `GET /v1/workspaces`, or none (WORKSPACES-001), or the one that the switcher opened
// since (WORKSPACES-005), each of which the device keeps (WORKSPACES-011), and which the area reads
// again where a frame says that it changed (WORKSPACES-012).

import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import type { Permission, WorkspaceItem } from '../contract';
import { send } from '../shell';
import { useFrames } from '../startup';
import { type Holds, ReadsAgain } from './again';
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

/** What `state` holds of the open workspace, as the reads again read it. */
function holdsOf(state: OpenState): Holds {
  switch (state.state) {
    case 'reading':
      return 'opening';
    case 'failed':
      return null;
    case 'read':
      return state.open;
  }
}

/** The read of the workspace that opens, which `HeldWorkspace` holds. */
const Held = createContext<OpenRead | null>(null);

/**
 * The reads again of the `HeldWorkspace` drawn last, or `null` before one is drawn. Those of one
 * that isn't drawn read nothing, and answer at once.
 */
let drawnReads: ReadsAgain | null = null;

/**
 * The area's answer to a refusal of `request.permission_denied`, which the window's composition
 * file gives the bridge (SHELL-082, ADR-0054): whether `permission` went from the workspace
 * `workspace`, which the drawn `HeldWorkspace` reads again where it is the open one, and `false` at
 * once where none is drawn (WORKSPACES-014).
 */
export function readPermissionsAgain(workspace: string, permission: Permission): Promise<boolean> {
  return drawnReads === null ? Promise.resolve(false) : drawnReads.permissionDenied(workspace, permission);
}

/**
 * Reads the person's workspaces, `GET /v1/workspaces` with `limit` 100, as it is drawn, and holds
 * the one of them that the device keeps, or else the first, which the person joined last, as the
 * workspace that is open, or that the person is in none where it answers none, or that it failed,
 * for what it draws, `children`, until it reads again (WORKSPACES-001), and holds the workspace that
 * the switcher opens in the open one's place (WORKSPACES-005). The device keeps each workspace that
 * opens (WORKSPACES-011). It reads the open workspace again where a frame says that it changed,
 * one read at a time, and holds what that read answers in its place (WORKSPACES-012,
 * WORKSPACES-013).
 */
export function HeldWorkspace({ children }: { readonly children: ReactNode }) {
  const [read, setRead] = useState<OpenState>({ state: 'reading' });
  // What the area holds, as the reads again read it between drawings.
  const held = useRef<OpenState>(read);
  // Whether `HeldWorkspace` is drawn, so that a read that ends once it is gone holds nothing.
  const drawn = useRef(true);
  const show = useCallback((next: OpenState) => {
    held.current = next;
    setRead(next);
  }, []);
  const [readsAgain] = useState(
    () =>
      new ReadsAgain(
        () => (drawn.current ? holdsOf(held.current) : null),
        // Drawn before the read's answers are given, so that a control that the permissions read
        // again take away is gone when the code that sent its request learns that it ended
        // (WORKSPACES-014).
        (open) => flushSync(() => show({ state: 'read', open })),
      ),
  );
  const again = useCallback(() => {
    show({ state: 'reading' });
    readsAgain.opening();
    send({ operation: 'GET /v1/workspaces', query: { limit: OPENING } }).then(
      (answer) => {
        if (drawn.current) {
          const { items } = answer.body;
          const open = items.find((item) => isKept(item.id)) ?? items[0] ?? null;
          if (open !== null) {
            keep(open.id);
          }
          show({ state: 'read', open });
          readsAgain.opened(open);
        }
      },
      () => {
        if (drawn.current) {
          show({ state: 'failed' });
          readsAgain.opened(null);
        }
      },
    );
  }, [show, readsAgain]);
  useEffect(() => {
    drawn.current = true;
    again();
    return () => {
      drawn.current = false;
    };
  }, [again]);
  const choose = useCallback(
    (workspace: WorkspaceItem) => {
      keep(workspace.id);
      show({ state: 'read', open: workspace });
    },
    [show],
  );
  // Held in the commit that draws the area, so that a request refused once it shows finds it.
  useLayoutEffect(() => {
    drawnReads = readsAgain;
  }, [readsAgain]);
  useFrames('workspace.updated', readsAgain.frame);
  useFrames('workspace.transferred', readsAgain.frame);
  useFrames('stream.opened', readsAgain.frame);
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
