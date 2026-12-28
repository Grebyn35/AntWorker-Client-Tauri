// The `profile` area's part of the window: the person's own account, which the window's frame
// shows, the page Profile of the account, on which the person changes it, and the dialog that changes
// their email address, which the window's composition file gives Verify your email too.
//
// This is the area's index file (ARCH-10).

export { HeldAccount, useAccountRead } from './account';
export { ChangeEmail } from './change_email';
export { useProfilePage } from './page';
