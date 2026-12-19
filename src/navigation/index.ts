// The `navigation` area's part of the window: the window's frame around every page, which the
// window's composition file gives the pages, the workspace's control and the account, with the lines
// that say that the app reconnects the stream and that an update is ready, and what the person
// chose on this device, the theme, which the window
// shows, and whether the sidebar is folded.
//
// This is the area's index file (ARCH-10).

export type { Account } from './account_menu';
export { showChosen } from './chosen';
export { type Page, type Pages, WindowFrame, type WindowFrameProps } from './window_frame';
