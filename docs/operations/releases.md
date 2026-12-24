# Releases

How a release is asked for, made and signed, and what it holds (OPS-03). A release reaches every installed app as an update ([How an installed app updates](updates.md)), and nothing takes it back from a device that installed it, so the repository's owner starts each one. A release that turns out wrong is followed by a newer one.

## What a release is

- **A version** is three numbers, `MAJOR.MINOR.PATCH`, as semantic versioning defines them. Each final release raises one of them over the final release before it: the patch for fixes, the minor version for what is new and keeps everything else working, and the major version for a change that makes a fork change something to take it.
- **A prerelease,** such as `1.5.0-rc.1`, is a release to try before the final release of its number. It comes before `1.5.0`, and the next prerelease of the same number is `1.5.0-rc.2`. An installed app updates to a prerelease as to any release (ADR-0020).
- **A tag** names the commit of a release for good: the release of `1.4.0` has the tag `v1.4.0`. A run of CI makes it, and nobody runs git's tag commands.

## Before a release

The build's settings hold the public half of the key of the updates, and the repository's secrets its private half ([Making the key](updates.md#making-the-key)).

A final release has its section in [CHANGELOG.md](../../CHANGELOG.md), which tells a fork what the release changes and what to port (DOC-11). A prerelease has none: what it holds stays under `## [Unreleased]` until the final release of its number.

1. Change the heading `## [Unreleased]` to the version and the day's date, as `## [1.4.0] - 2026-01-31`, and start a new `## [Unreleased]` above it.
2. Under the headings of the format that the changelog names, such as `### Added` and `### Fixed`, say what the release adds, changes, removes and fixes, and put each fix of a vulnerability under `### Security`.
3. Under `### Upgrade notes`, say what a fork does to take the release. If there is nothing to do, say that.
4. Commit it.

## Asking for a release

On a machine with `main` checked out, `just release` alone shows the versions that can come next, or what keeps it from showing them, as OPS-03 says of each case, and it changes nothing but what it fetches from GitHub: `origin/main`, and the tags that the checkout lacks. To release one of them:

```
just release 1.4.0
```

The task sets the version in `src-tauri/Cargo.toml` and `Cargo.lock`, commits `Release 1.4.0`, and pushes `main`, with the commits of this `main` that GitHub's doesn't have yet. That commit is the request: CI releases a version only where a commit since the latest release asks for it so, and a version that is set any other way releases nothing.

The task refuses to start, and says why, when:

| It refuses when | What to do |
|---|---|
| There are changes that aren't committed, untracked files among them | Commit them, or set them aside with `git stash --include-untracked` |
| Another branch than `main` is checked out | `git switch main` |
| GitHub's `main` has commits that this one doesn't | `git pull` |
| What it is given is no version | Give it `X.Y.Z`, or `X.Y.Z-rc.N` for a prerelease |
| The version is released already, or comes before the latest release | Run it with one of the versions that it names |
| Nothing has changed since the latest release | Nothing: the latest release is current |
| `main` asks for that version already, and waits for a run that passes | Fix what failed, and push the fix: its run releases the version |
| The settings hold no public half of the key of the updates | [Make the key](updates.md#making-the-key), and commit the settings |
| The version is a final release's, and `CHANGELOG.md` lacks its section, or the section its upgrade notes | Write what it names ([Before a release](#before-a-release)), and commit it |

If `main` takes changes only through pull requests, GitHub refuses the push, and the task says how to ask through a pull request instead. However it is merged, its commit's subject stays `Release 1.4.0`, or becomes `Release 1.4.0 (#12)`, as GitHub writes it for a squash.

## What the run does

The push starts a run of `.github/workflows/ci.yml` on `main`, as every push to `main` does ([What CI runs](ci.md#what-ci-runs)). Once every other job of the run has passed, four more jobs make the release. Together they are what these documents call the release job, and what they decide, build and publish, they do by these tasks:

| Job | Task | Does |
|---|---|---|
| Release, whether one is asked for | `just release-ready` | Reads whether a commit since the latest release asks for the version that the app holds, and no release has it yet. Where none does, the run releases nothing, and the jobs below don't run. It fails where OPS-03 says that the run fails |
| Release, the build, on each system | `just release-build` | Builds the system's installer with the license notices in it (CODE-12), and signs the package that the updater installs |
| Release, installed and started, on each system | `just release-check` | Installs the system's installer as a person does, on a runner that didn't build it, and starts the app. It fails unless the app's log holds the line of the shell's start, with the release's version, and the line that the window has drawn what follows its start's reads (SHELL-005, STARTUP-033): the panel that the server can't be reached, where the release's API doesn't answer the runner, as the template's never does (OPS-08), and otherwise the screen that the API's answers open, such as Sign in. The job that publishes waits for it on every system |
| Release, published | `just release-publish` | Checks that each system's package is there and carries the signature that an installed app asks for. It then writes `latest.json` and the lists of what the release is built from, and publishes the release as the repository's latest, under the tag that it makes for the run's commit |

## When a release fails

A run on `main` that fails before its release job releases nothing, and makes no tag. Fix what failed, and push the fix: the first run on `main` that passes with the version releases it.

Where the release job fails, the failed job's log ends with a message:

| The message says | What to do |
|---|---|
| That the version comes before the latest release | Run `just release` with one of the versions that the message names |
| That `CHANGELOG.md` has no section for the version, or that the section has no upgrade notes | Write what the message names ([Before a release](#before-a-release)), and push it: its run releases the version |
| That the settings hold no public half of the key | [Make the key](updates.md#making-the-key), and push the settings: their run releases the version |
| That the public half of the key in the settings is not one that an installed app reads, and why | The text holds something that an installed app doesn't read, such as a space or the end of a line around it. Take back with git the change of `plugins.updater.pubkey` in `src-tauri/tauri.conf.json` since the commit that put the public half there, and push the settings: their run releases the version |
| That a secret holds a value that is no Unicode | Set the secret that the message names again, as text, in the repository's settings on GitHub, and run all of the run's jobs again |
| That the secrets `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` don't fit the public half in the settings, and why | The password doesn't open the private half, the private half is no key, or it is another key's. Set the two again from the key and its password, with `just update-secrets`, which checks them first, or by hand ([Making the key](updates.md#making-the-key)), and run the run's failed jobs again |
| That the secrets hold no `TAURI_SIGNING_PRIVATE_KEY` | Set the two secrets with `just update-secrets` ([Making the key](updates.md#making-the-key)), and run the run's failed jobs again, on its page on GitHub |
| That `WINDOWS_TIMESTAMP_URL` names no time server, or that `APPLE_SIGNING_IDENTITY` names no identity, for the certificate of the secrets | Set what the message names as [Signatures](#signatures) says, and run the run's failed jobs again, on its page on GitHub |
| That the certificate for Windows could not be imported | Set `WINDOWS_CERTIFICATE` and `WINDOWS_CERTIFICATE_PASSWORD` again as [Signatures](#signatures) says, and run the run's failed jobs again |
| That the builds made a package for other systems than those that a release holds one for | Nothing is published, and the run's jobs give the same packages again. Find, by the systems that the message names, the job of the release's build whose package is missing or not the system's, correct what made it so, and push the fix: its run releases the version |
| That it waited for a line of the log, in the job that installs and starts an installer | The app that the installer installs doesn't start on that system, where the line is `app.started`, or its window draws no screen after the start's reads, as where its first screen throws, where the line is `window.drawn`. So nothing is published. Fix it, and push the fix: its run releases the version |
| That a package's signature is no base64 of a text, and that nothing is published | The signature, which the build wrote, holds something that an installed app doesn't read. Run all of the run's jobs again, so that the builds sign anew |
| That a package's signature is not the key's, and that nothing is published | The private half in the secrets is not the pair of the public half in the settings. Set the secrets from the right key with `just update-secrets`, and run all of the run's jobs again, so that the builds sign with it. The public half stays as it is: an installed app takes no update that another key signed |

## What a release holds

- The installer of each system: the setup program for Windows, a disk image for macOS on Apple's chips and one for Intel's, and the `.AppImage` for Linux (ADR-0008).
- The package that an installed app updates to on each of the four, which on Windows and Linux is the installer itself, and on macOS an archive of the app.
- `latest.json`.
- `shell.cdx.json` and `window.cdx.json`: the crates and the packages that the release is built from, as software bills of materials (SBOMs) in the CycloneDX format.

## Signatures

**The updater's signature** is on every release: the release job signs each package with the private half of the key in the secrets (ADR-0009), and publishes only where each signature passes the check that an installed app makes of it, against the public half in the settings (SEC-10).

**A certificate's signature** is on an installer only where the secrets hold a certificate for its system (ADR-0008):

| System | Secrets | Without them |
|---|---|---|
| Windows | `WINDOWS_CERTIFICATE`, the certificate with its key as a `.pfx` file in base64, and `WINDOWS_CERTIFICATE_PASSWORD`. The repository's variable `WINDOWS_TIMESTAMP_URL` names the time server of the signature | The job says that the secrets hold no certificate for Windows, and the setup program carries no signature |
| macOS | `APPLE_CERTIFICATE`, the certificate with its key as a `.p12` file in base64, `APPLE_CERTIFICATE_PASSWORD`, and `APPLE_SIGNING_IDENTITY`. For notarization, the check that Apple's service makes of a signed app before it is given out, `APPLE_API_ISSUER`, `APPLE_API_KEY` and `APPLE_API_KEY_PATH` | The job says that the secrets hold no certificate for macOS, and signs the app ad hoc, with a signature that names nobody, so that once an update has replaced the app, the app's first read of what it kept in the keychain waits for the system, which on Intel's chips asked the person for the keychain's password in the run that [the `shell` spec's Design](../spec/shell.md#design) gives |

The template holds no certificate, so no run has shown the signing with one: the import of the certificate on Windows, the signature and its time stamp, the signature with an identity on macOS, and the notarization. CI gives the release's build a secret that isn't set as an empty variable, and Tauri's build takes an empty `APPLE_CERTIFICATE` as a certificate to import, and fails. No run has shown what it does with each of the table's other Apple secrets where it is empty, so the build gives Tauri none of the six that holds nothing but white space, as `xtask/src/release/build.rs` says.
