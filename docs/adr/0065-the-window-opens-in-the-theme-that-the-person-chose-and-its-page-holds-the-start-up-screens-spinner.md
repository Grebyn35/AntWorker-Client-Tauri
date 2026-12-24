# ADR-0065: The window opens in the theme that the person chose, and its page holds the start-up screen's spinner

## Context

`Screen-02-Start-up.dc.html` calls the start-up screen, a spinner, "The first thing drawn". What the window showed was its webview's empty page, white, until the window's code had loaded, asked the shell for the region and for what the person chose, and drawn: for half a second in a built app on the development machine, and for 4 to 10 seconds in the app that `just dev` runs, whose development server prepares each file of the code as the webview asks for it.

The owner asked that the window open in the theme that the person chose from its first frame, its background included. The page's theme was the window's code's to set, so nothing before that code could follow the choice, and the window itself, with its title bar, followed the system's setting.

`Desk-01-Window.dc.html` has the theme be "The system's light or dark", "Until the person picks Light or Dark in the account menu".

## Decision

- **The shell gives the window its theme.** It reads the device store as it starts, before it opens the window, and gives Tauri's window the theme that the store keeps, or the system's where it keeps none, and each theme that the person chooses later. On Windows and macOS the window's title bar takes it too.
- **The page takes the window's theme.** The webview gives it the page as the media query `prefers-color-scheme`, and a script file of the app's own, in the page's head, sets the page's theme from it before the page draws anything.
- **The window has the page's background before the page draws.** The shell's build makes the color of the token `canvas`, in each theme, and the shell shows the window once it has it.
- **The page holds one spinner by itself,** in the classes of the start-up screen's, and links a stylesheet of its own, with the tokens and the spinner's rules. The development server gives that one before it has prepared the window's code.
- **The page's spinner and the start-up screen's stay two elements with one look,** which a window test and an app test hold to each other.

The other designs:

- **One spinner for both.** The start-up screen would have to find the page's element, give it back after `Try again`, name it for a screen reader, and put the line of the update under it, which are a component's work. The page's could be made of the component as the window is built, by running React in the build and in the development server, for one element.
- **A spinner in the page for each theme,** of which the stylesheet shows the one of `prefers-color-scheme`. The page would hold it twice, and the page's own background would still start in the light theme.
- **The window shown once its page has drawn,** and hidden until then. The person would see nothing at all while the page loads, for seconds in the app that `just dev` runs.
- **The window's code loaded once the page has drawn a frame,** so that the page's spinner always shows before that code runs. In a built app the webview's first frame came about 0.2 seconds sooner with no code to load, on a machine that draws without a graphics card, and each start would load its code later.
- **The color of the background in the shell's code,** beside a check that it is the page's. A product that changes its tokens would have to change it by hand.

## Consequences

- A product changes the window's background with the token `canvas`, which stays in the form `oklch(L C H)`.
- The shell reads the device store once, before the window opens, and the main thread waits for the read. A shell test gives the store to the start.
- On Windows, WebView2 draws a dark grey of its own for about 0.1 seconds before the page's first frame in the dark theme, and nothing that the shell gives it changed that. Before a system has drawn a window at all, what shows in its place is the system's.

## Status

Accepted.
