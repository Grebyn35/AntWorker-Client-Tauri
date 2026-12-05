# ADR-0004: The updater is in the first build that anyone installs

## Context

A desktop app stays on the version that was installed until something replaces it. The client that came before this one had no updater, so each new version would have been installed by hand.

By its documentation, Tauri's updater installs a new version only when its signature matches a public key that is built into the installed app. The documentation says of the signature: "Tauri's updater needs a signature to verify that the update is from a trusted source. This cannot be disabled." It says of the key pair's private half: "if you lose this key you will NOT be able to publish new updates to the users that have the app already installed."

So, by that documentation, an app that was installed without the updater never updates itself, and an app that was installed with one key accepts no update signed with another. Whatever the first installed build holds, every later version has to live with.

The design draws what a person sees of an update, on the board `Desk-04-Update.dc.html`.

The alternative was to add the updater once the screens are built, which leaves every build installed before then to be replaced by hand, and puts the part that can't be changed afterwards at the end of the work.

## Decision

The first build of the client that a person installs holds the updater, and the public key that the releases after it are signed for. A build that a check installs where it runs is no person's: it holds the public half of the check's own key (ADR-0009).

- **The plan's third step shows an update from end to end:** a build installed, a newer one offered to it, and the installed app updating to it, first in CI on each system, and then on the owner's machine, from the repository's releases ([the plan](../plan.md#the-steps)).
- **No installer is given to anyone before that step has shown an update working in CI.** The owner's own install, which the step ends with, is the first.
- **What the app does to update is built in that step,** as behaviors of the `shell` area: when it asks for a newer version, that it downloads one without asking, checks its signature, and installs it only when the person restarts.
- **What a person sees of an update is what that board draws,** and each part of it is built with the part of the app that the board draws it in, in the plan's later steps. Until then a plain line in the window says that an update is ready, in the words that the board gives its line before the app.

## Consequences

- Every later step's work can reach an installed app as an update.
- The private key exists from the third step on, and has to be kept for as long as any app that holds its public half is installed.
- A product that starts from the template signs its releases with a key of its own, since its installed apps must accept its releases and no other's.

## Status

Proposed.
