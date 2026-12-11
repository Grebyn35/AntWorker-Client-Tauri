// The window: the half of the app that draws the screens.
//
// This is the window's composition file (ARCH-12): it names each area that has a part in the
// window, and joins the areas into one page.

import { showUpdateLine, start } from './shell';

// The `shell` area starts first, so that an error from here on is a line of the log (SHELL-010).
start(window);
const root = document.getElementById('app');
if (root === null) {
  throw new Error('the page has no element for the app');
}
showUpdateLine(root);
