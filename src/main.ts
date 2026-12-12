// The window: the half of the app that draws the screens.
//
// This is the window's composition file (ARCH-12): it names each area that has a part in the
// window, and joins the areas into one page.

import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { WindowLocale } from './components';
import { showUpdateLine, start } from './shell';
import { Start } from './startup';

// The `shell` area starts first, so that an error from here on is a line of the log (SHELL-010).
start(window);
const root = document.getElementById('app');
if (root === null) {
  throw new Error('the page has no element for the app');
}
// The screens fill the window above the line that says an update is ready.
const screens = document.createElement('div');
screens.className = 'flex flex-1 flex-col';
const line = document.createElement('div');
root.className = 'flex min-h-screen flex-col';
root.replaceChildren(screens, line);
createRoot(screens).render(createElement(WindowLocale, null, createElement(Start, null, null)));
showUpdateLine(line);
