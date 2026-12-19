// The workspace's control at the top of the window's frame's sidebar, which the window's
// composition file gives the frame (NAVIGATION-003, WORKSPACES-002).

import { Sidebar } from '../components';
import type { WorkspaceItem } from '../contract';
import { say } from './words';

/**
 * The control of `open`, which shows the tile of the name's first letter and the name, or, where
 * `open` is `null`, the placeholder `No workspace` (WORKSPACES-002).
 */
export function WorkspaceControl({ open }: { readonly open: WorkspaceItem | null }) {
  return open === null ? (
    <Sidebar.Workspace name={say.noWorkspace} placeholder={true} />
  ) : (
    <Sidebar.Workspace name={open.name} />
  );
}
