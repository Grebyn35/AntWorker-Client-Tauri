# ADR-0064: A screen that throws gives way to one panel that opens the app again, and a release draws a screen before it goes out

## Context

React takes away all that the window shows where a component throws as it is drawn and no boundary catches it. The window had none, so a fault of one screen left it blank: without the line that says an update is ready, though the shell downloads the release that would mend the fault, and installs it at the person's press alone (SHELL-014, ADR-0004). The person would have had to fetch the installer by hand.

The check of a release's installer waited for the line that the window's code had started, which the log gets before the window draws anything. It passed a release whose first screen threw.

No board draws a screen that throws. `Desk-04-Update.dc.html` has the line of an update "sits under the panel, on every screen before the app".

## Decision

- **One boundary stands around every screen, inside the update that the window holds.** Where a screen throws, one panel takes the place of them all, in the column of the screens before the app, so that the line of an update that is ready stands under it. The words are the owner's: `Something went wrong`, `Restart the app. If it keeps happening, install the latest version.` and `Restart`.
- **`Restart` opens the app again, by a command of the shell,** and installs nothing. The line under the panel installs the update, in its own words, as on every other screen.
- **The panel stays until the app is opened again.** What the window held is gone with the screens, and a screen that threw once would most likely throw again.
- **The log gets the line `window.drawn` once what follows the start's reads is drawn,** and the check of a release waits for it, in place of the line of the window's start.

The other designs:

- **A boundary around each page of the window's frame,** so that a person goes on with the other pages. The window's frame would need a look for a page that threw, which no board draws, and a fault of what the pages share, such as the session or the frame itself, would need the window's one boundary all the same. An area can add one inside it.
- **`Restart` that loads the window's page again,** with no command of the shell. The shell would run on with what it held for the page before, such as a stream whose frames the page took, and the fault may stand on that.
- **`Restart` that installs the update where one is ready.** The panel's button would then do another thing than its line says, by a state that the person doesn't see.
- **The check of a release waits for the start-up screen's spinner,** the first thing that the window draws. A release whose every later screen throws would pass.

## Consequences

- A release of the template is checked up to the panel that the server can't be reached, since its installers name an API that never answers (OPS-08). A product whose API answers CI's runners has its first screen checked, such as Sign in.
- A fault of what stands outside the boundary, which is the window's locale, the update that the window holds, the region of the toasts and the panel itself, leaves the window blank still.
- A window whose code doesn't load at all shows no panel.

## Status

Accepted.
