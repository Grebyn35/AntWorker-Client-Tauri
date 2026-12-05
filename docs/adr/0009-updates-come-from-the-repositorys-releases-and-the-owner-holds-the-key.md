# ADR-0009: Updates come from the repository's releases, and the owner holds the key

## Context

An installed app asks one address whether a newer version exists, and installs only what is signed with the private half of the key whose public half it holds (ADR-0004).

By its documentation, Tauri's updater takes the address of a file that names the newest version, with where each system's package is and its signature, or the address of a server that answers the same. The documentation gives a release's file on GitHub as an example of the first, and says of the address: "TLS is enforced in production mode."

Whoever holds the private key can make every installed app install what they sign. A key that is lost ends the updates of every installed app.

The alternatives were:
- a server of the owner's own for the updates, which is one more thing to run and to keep up, with nothing gained while the repository is public;
- the API serving the updates, which ties the client to one API (ADR-0002);
- a working session making the key on the development machine, after which the key has been on a server, and in a working session's hands.

## Decision

- **Updates are served from the repository's releases on GitHub.** A release holds each system's installer, the package that the updater installs with its signature, and the file that names the newest version. An installed app asks the repository's releases for that file. The address is one setting of the build, and a product sets its own.
- **The repository's owner makes the key, and holds it.** They make the pair on a machine of their own, with a password. The private half lives in two places: where the owner keeps their passwords, and the repository's secrets on GitHub, from which the release job reads it. The public half is in the repository.
- **No working session makes, reads or prints the private half.**
- **Each product that starts from the template makes a key of its own.**

## Consequences

- Nothing has to be run for an app to update, and the releases are free while the repository is public.
- A product whose repository is private serves its updates from another place, such as a storage bucket, since GitHub serves a private repository's releases to nobody without a sign-in.
- The checks that show an update working sign with a key of their own, made where they run: the key that signs the releases is out of their reach.
- The owner makes the key before the plan's third step ends, which is the first time a release is signed.

## Status

Proposed.
