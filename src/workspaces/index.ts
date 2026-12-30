// The `workspaces` area's part of the window: the workspace that is open, which the window's frame
// shows in the workspace's control at the top of its sidebar, whose switcher opens another, and No
// workspace, which its column shows where the person is in none.
//
// This is the area's index file (ARCH-10).

export { WorkspaceControl } from './control';
export { holdKeptWorkspace } from './kept';
export { NoWorkspace } from './no_workspace';
export {
  HeldWorkspace,
  readPermissionsAgain,
  readWorkspaceAgain,
  useMaySend,
  useOpenWorkspace,
} from './open';
export { type SomeoneNamed, usePeople } from './people';
