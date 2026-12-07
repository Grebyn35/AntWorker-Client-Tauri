# How an installed app updates

Where an installed app finds a newer version, what it trusts, and what a product changes. The `shell` area's spec states what the app does ([SHELL-011 to SHELL-017](../spec/shell.md#updates)).

## The address

An installed app asks one address for the newest version: `plugins.updater.endpoints` of `src-tauri/tauri.conf.json`, which names the file `latest.json` of the repository's latest release on GitHub (ADR-0009). The file holds the newest version, and for each system and chip the address of that version's package in the same release, with the package's signature. The release job writes it ([Releases](releases.md)).

Every release is the repository's latest when it is published, a prerelease among them, so the newest release is the one that an installed app finds (ADR-0020).

## The key

An app installs a package only where the package carries the signature, for the version that `latest.json` names, of the key whose public half is `plugins.updater.pubkey` of `src-tauri/tauri.conf.json` (SEC-10). The private half is the repository's owner's: it is in the repository's secrets, as `TAURI_SIGNING_PRIVATE_KEY` with `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, and where the owner keeps their passwords, and nowhere else (ADR-0009). An app that was installed with one public half takes no update that another key signed, so a key that is lost ends the updates of every installed app.

## Where an update finds nothing

- **An app that no installer installed** asks for no update (SHELL-011).
- **On macOS, an app that runs from a path with a symbolic link in it** finds no update: Tauri's updater refuses to read the app's own place through a link, and the log says `update.check_failed` at each check. The app updates from a path with no link in it, such as the system's folder for applications.

## What a product changes

A product that starts from the template makes a key pair of its own, puts the public half and its own repository's address into `src-tauri/tauri.conf.json`, and the private half into its repository's secrets. A product whose repository is private serves its releases from another place, and names that place's address (ADR-0009).
