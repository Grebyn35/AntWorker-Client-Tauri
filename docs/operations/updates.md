# How an installed app updates

Where an installed app finds a newer version, what it trusts, and what a product changes. The `shell` area's spec states what the app does ([SHELL-011 to SHELL-017](../spec/shell.md#updates)).

## The address

An installed app asks one address for the newest version: `plugins.updater.endpoints` of `src-tauri/tauri.conf.json`, which names the file `latest.json` of the repository's latest release on GitHub (ADR-0009). The file holds the newest version, and for each system and chip the address of that version's package in the same release, with the package's signature. The release job writes it ([Releases](releases.md)).

Every release is the repository's latest when it is published, a prerelease among them, so the newest release is the one that an installed app finds (ADR-0020).

## The key

An app installs a package only where the package carries the signature, for the version that `latest.json` names, of the key whose public half is `plugins.updater.pubkey` of `src-tauri/tauri.conf.json` (SEC-10). An app that was installed with one public half takes no update that another key signed, so a key that is lost, or replaced, ends the updates of every installed app. The release job publishes a release only where each package's signature passes that check against the public half in the settings ([Signatures](releases.md#signatures)).

### Making the key

A product has one key pair, which its owner makes once, before its first release, on a machine of their own (OPS-05). No working session and no job of CI makes it, since the private half is then somewhere that its owner doesn't hold alone (ADR-0009). The machine needs Rust, Node.js and `just`, and a checkout of the repository: the task installs the window's packages itself.

```
just update-key
```

The task runs the command line of Tauri that the repository pins, which asks for a password for the private half. It then:

- leaves the private half in a file of the person's home directory, named for the product's identifier, as `com.acme.notes-updates.key` is, and the public half in the file of that name with `.pub` after it. `just update-key <file>` names another file for the private half;
- writes the public half into `src-tauri/tauri.conf.json`, as `plugins.updater.pubkey`;
- asks for the password again, hiding what is typed, up to three times in all, until it fits, and sets nothing before: the password has to open the file, and the file has to be the private half of the public half that it wrote into the settings. Where either fails, it says which;
- sets the repository's two secrets on GitHub, where GitHub's command line, `gh`, is on the machine and signed in: `TAURI_SIGNING_PRIVATE_KEY` from the file, and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` from the password, exactly as typed. Where the key was given no password, it sets the first alone, and says to delete the second where the repository holds it. The release job reads the two from there ([Releases](releases.md));
- says where the file is, and where it is inside a git checkout, says that too, or, where git can't tell, as in a checkout that another account owns, that this is not known (OPS-05).

It refuses, and makes no key, where the settings hold a public half already, where the file is there already, or where it is inside the repository (SEC-14).

What its owner then does:

1. Commits `src-tauri/tauri.conf.json`, and pushes it.
2. Puts the file and the password where they keep their passwords, and deletes the file. GitHub shows a secret to nobody again, so that copy is the one that can be read, and the key is then in the two places that ADR-0009 names.

Where the task didn't set both secrets, but for a key without a password, it says why: the file's text didn't have a private half's form, no password could be read, none of the three that were typed fit, `gh` was not there or not signed in, or `gh` failed. Its owner mends that, installing `gh` and signing in with `gh auth login` where it was missing, and sets the two with the task:

```
just update-secrets
```

It takes the file that it is given, and refuses where that file is not there. Given none, it takes the file of the home directory that `just update-key` writes where it is given none, where that file is there, and otherwise, as once the file is deleted, asks for the private half instead: its owner pastes the line that the file held, from where they keep it with the password. What is pasted is hidden, and is taken only where it has a private half's form (OPS-05), three tries at most. Where no line can be read, as where no terminal is there to paste into, the task sets nothing. The task refuses where the settings hold no public half, or where the public half beside the file is another than the settings', and sets nothing where the file's text doesn't have that form. It asks for the password and checks it as `just update-key` does before it sets anything. The two can also be set by hand, in the repository's settings on GitHub, under Secrets and variables, Actions: the text of the file of the private half, the one whose name doesn't end with `.pub`, as `TAURI_SIGNING_PRIVATE_KEY`, and the password that the key was given as `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. The file of the public half is no secret: its text is in the settings already.

`just release`, with a version, refuses while the settings hold no public half, and the run of CI fails while the secrets hold no private one, where a commit asks it for a release (OPS-03, [Releases](releases.md#when-a-release-fails)).

## Where an update finds nothing

- **An app that no installer installed** asks for no update (SHELL-011).
- **On macOS, an app of which the system doesn't say where the running program is** asks for none either, and the log says `update.unavailable` once (SHELL-011).
- **On macOS, an app that runs from a path with a symbolic link in it** finds no update: Tauri's updater refuses to read the app's own place through a link, so the app asks for none, and the log says `update.unavailable` once (SHELL-011). The app updates from a path with no link in it, such as the system's folder for applications.

## What a product changes

A product that starts from the template names itself with `just rename` (OPS-04), which puts the address of the product's own releases into `plugins.updater.endpoints`, and empties `plugins.updater.pubkey`, which holds the template's public half. It then makes a key pair of its own, as [Making the key](#making-the-key) says. A product whose repository is private serves its releases from another place, and gives `just rename` that place's address (ADR-0009). [The guide to starting a product](../guides/starting-a-product.md) has both in their order.
