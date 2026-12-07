# How an installed app updates

Where an installed app finds a newer version, what it trusts, and what a product changes. The `shell` area's spec states what the app does ([SHELL-011 to SHELL-017](../spec/shell.md#updates)).

## The address

An installed app asks one address for the newest version: `plugins.updater.endpoints` of `src-tauri/tauri.conf.json`, which names the file `latest.json` of the repository's latest release on GitHub (ADR-0009). The file holds the newest version, and for each system and chip the address of that version's package in the same release, with the package's signature. The release job writes it ([Releases](releases.md)).

Every release is the repository's latest when it is published, a prerelease among them, so the newest release is the one that an installed app finds (ADR-0020).

## The key

An app installs a package only where the package carries the signature, for the version that `latest.json` names, of the key whose public half is `plugins.updater.pubkey` of `src-tauri/tauri.conf.json` (SEC-10). An app that was installed with one public half takes no update that another key signed, so a key that is lost, or replaced, ends the updates of every installed app. The release job publishes a release only where each package's signature passes that check against the public half in the settings ([Signatures](releases.md#signatures)).

### Making the key

A product has one key pair, which its owner makes once, before its first release, on a machine of their own. No working session and no job of CI makes it, since the private half is then somewhere that its owner doesn't hold alone (ADR-0009).

```
just update-key <file>
```

`<file>` is where the private half goes: a file that isn't there yet, in a folder outside the repository. The task runs the command line of Tauri that the repository pins, which asks for a password for the private half. It then:

- leaves the private half in `<file>`, and the public half in the file of that name with `.pub` after it;
- writes the public half into `src-tauri/tauri.conf.json`, as `plugins.updater.pubkey`;
- refuses, and makes no key, where the settings hold a public half already, or `<file>` is inside the repository (SEC-14).

What its owner then does:

1. Commits `src-tauri/tauri.conf.json`.
2. Puts the text of `<file>` into the repository's secrets on GitHub as `TAURI_SIGNING_PRIVATE_KEY`, and the password as `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. The release job reads the two from there ([Releases](releases.md)).
3. Keeps `<file>` and the password where they keep their passwords, and nowhere else.

`just release` refuses while the settings hold no public half, and the release job fails while the secrets hold no private one ([Releases](releases.md#when-a-release-fails)).

## Where an update finds nothing

- **An app that no installer installed** asks for no update (SHELL-011).
- **On macOS, an app that runs from a path with a symbolic link in it** finds no update: Tauri's updater refuses to read the app's own place through a link, and the log says `update.check_failed` at each check. The app updates from a path with no link in it, such as the system's folder for applications.

## What a product changes

A product that starts from the template names itself with `just rename` (OPS-04), which puts the address of the product's own releases into `plugins.updater.endpoints`, and empties `plugins.updater.pubkey`, which holds the template's public half. It then makes a key pair of its own, as [Making the key](#making-the-key) says. A product whose repository is private serves its releases from another place, and gives `just rename` that place's address (ADR-0009). [The guide to starting a product](../guides/starting-a-product.md) has both in their order.
