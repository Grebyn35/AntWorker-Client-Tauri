// The `workspaces` area's part of the window: the workspace that is open, which the window's frame
// shows in the workspace's control at the top of its sidebar, whose switcher opens another or creates one,
// its pages Audit log and Settings, and No workspace, which the column shows where the person is in none.
//
// This is the area's index file (ARCH-10).

export { useAuditLogPage } from './audit_log';
export { WorkspaceControl } from './control';
export type { OpenWorkspace } from './held';
export { holdKeptWorkspace } from './kept';
export { NoWorkspace } from './no_workspace';
export {
  HeldWorkspace,
  readPermissionsAgain,
  readWorkspaceAgain,
  useMaySend,
  useOpenWorkspace,
  useRolesBelow,
} from './open';
export { type SomeoneNamed, usePeople } from './people';
export { useSettingsPage } from './settings';
export { Tile } from './tile';
export { useTransfer } from './transfer';
