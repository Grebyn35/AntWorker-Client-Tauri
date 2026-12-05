# ADR-0004: The updater is in the first build that anyone installs

## Context

A desktop app stays on the version that was installed until something replaces it. The client that came before this one had no updater, so each new version would have been installed by hand.

Tauri's updater installs a new version only when its signature matches a public key that is built into the installed app. Its documentation says of the signature: "Tauri's updater needs a signature to verify that the update is from a trusted source. This cannot be disabled." It says of the key pair's private half: "if you lose this key you will NOT be able to publish new updates to the users that have the app already installed."

So an app that was installed without the updater never updates itself, and an app that was installed with one key accepts no update signed with another. Whatever the first installed build holds, every later version has to live with.

The design draws what a person sees of an update, on its board Updating the app.

The alternative was to add the updater once the screens are built, which leaves every build installed before then to be replaced by hand, and puts the part that can't be changed afterwards at the end of the work.

## Decision

The first build of the client that is installed anywhere holds the updater, and the public key that the releases after it are signed for.

- **The plan's third step shows an update from end to end:** one version installed, a newer one released, and the installed app updating to it ([the plan](../plan.md#the-steps)).
- **No installer is given to anyone before that step is done.**
- **What a person sees of an update is what the design's board draws,** and the behaviors that state it enter the spec of the area that holds the updater in that step.

## Consequences

- Every later step's work can reach an installed app as an update.
- The private key exists from the third step on, and has to be kept for as long as any app that holds its public half is installed.
- A product that starts from the template signs its releases with a key of its own, since its installed apps must accept its releases and no other's.

## Status

Proposed.
