// The theme of the page from its first frame: the window's, which the shell opens in the one that the
// person chose, and which the webview gives the page as the media query (SHELL-107). The page runs this
// file before it draws anything, and the window's code, which loads after, follows the person's choice
// from then on (NAVIGATION-002).
document.documentElement.dataset.theme = matchMedia('(prefers-color-scheme: dark)').matches
  ? 'dark'
  : 'light';
