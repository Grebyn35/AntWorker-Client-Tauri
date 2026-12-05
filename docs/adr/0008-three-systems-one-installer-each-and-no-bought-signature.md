# ADR-0008: Three systems, one installer each, and no bought signature

## Context

A desktop app is built once for each system it runs on, as one or more kinds of installer, and Windows and macOS each have a signature of their own, made with a certificate, that tells a user who made the app.

The client that came before this one had a release workflow that built for Windows on x86-64, for macOS on Apple's chips and on Intel's, and for Linux on x86-64. It made six kinds of installer: a setup program and an `.msi`, a `.dmg`, and an `.AppImage`, a `.deb` and an `.rpm`. It signed them only when certificates were supplied. As its repository stood, none of those builds started: the address of its API was a placeholder, which the app refused at its start.

Each kind of installer is one more way to install the app, and one more way to update it, that has to be shown to work (ADR-0004). Tauri's page on its updater names what it updates: on Windows the setup program and the `.msi`, on macOS the app's bundle, on Linux the `.AppImage`. It names no way to update an app that a `.deb` or an `.rpm` installed.

Tauri's pages on signing say what an unsigned app meets. On Windows: "It is not required to execute your application on Windows, as long as your end user is okay with ignoring the SmartScreen warning", and Smart App Control "blocks unknown unsigned apps even if they weren't downloaded from the browser". On macOS: "Code signing on macOS requires an Apple Developer account which is either paid (99$ per year) or on the free plan (only for testing and development purposes)", and a signature made without one "does not prevent MacOS from requiring users to" allow the app in the system's Privacy and Security settings. Such a signature, which the page calls ad hoc and which names nobody, is still of use on a Mac with one of Apple's chips, "where code-signing is required for all apps from the Internet".

A certificate names a legal person, and costs money each year. A template has no person to name for the products that start from it.

## Decision

- **The systems.** The client is built for Windows on x86-64, for macOS on Apple's chips and on Intel's, and for Linux on x86-64 ([the plan](../plan.md#the-systems)).
- **One kind of installer for each system:** the setup program on Windows, the `.dmg` on macOS, the `.AppImage` on Linux. The client is built as no `.msi`, no `.deb` and no `.rpm`.
- **No bought signature.** The template holds no certificate, and its owner buys none. The release job signs the Windows and the macOS installer with a certificate when a product has supplied one for that system. Where none is supplied, it leaves the Windows installer without a signature, and signs the macOS one ad hoc.

## Consequences

- Each system has one way to install the app and one way to update it, and CI shows both.
- By those pages, a person who installs a build without a certificate's signature on Windows meets the SmartScreen warning, and passes it, or is stopped where Smart App Control is on, and on macOS has to allow the app in the system's settings.
- A product that needs another kind of installer, such as an `.msi` that a company's own tools roll out, adds it, with the proof that it installs and updates.
- The signature that the updater checks is another thing than a certificate's: it costs nothing, and every release carries it (ADR-0004).
- The template's release job has the step that signs with a certificate, and no certificate to run it with, so what of that step no run can show without one stays unshown until a product supplies one.

## Status

Accepted.
