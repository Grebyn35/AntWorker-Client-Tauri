# Releases

How a release is made, what it holds, and how it is signed. A release reaches every installed app as an update ([How an installed app updates](updates.md)), and nothing takes it back from a device that installed it, so the repository's owner starts each one.

## Making a release

1. A commit sets the release's version, as `version` in `src-tauri/Cargo.toml`, with `Cargo.lock` following it.
2. The tag `v` and that version, such as `v0.1.0-rc.1`, is pushed for that commit.

The tag starts `.github/workflows/release.yml`, whose jobs run tasks alone:

| Job | Task | Does |
|---|---|---|
| Ready | `just release-ready` | Fails where the tag is not the app's version, `src-tauri/tauri.conf.json` holds no public key for the updates, or the secrets hold no private key |
| Build, on each system | `just release-build` | Builds the system's installer with the license notices in it (CODE-12), and signs the package that the updater installs |
| Publish | `just release-publish` | Writes `latest.json` and the lists of what the release is built from, and publishes the release as the repository's latest |

## What a release holds

- The installer of each system: the setup program for Windows, a disk image for macOS on Apple's chips and one for Intel's, and the `.AppImage` for Linux (ADR-0008).
- The package that an installed app updates to on each of the four, which on Windows and Linux is the installer itself, and on macOS an archive of the app.
- `latest.json`.
- `shell.cdx.json` and `window.cdx.json`: the crates and the packages that the release is built from, as software bills of materials (SBOMs) in the CycloneDX format.

## Signatures

**The updater's signature** is on every release: the release job signs each package with the private key of the secrets (ADR-0009).

**A certificate's signature** is on an installer only where the secrets hold a certificate for its system (ADR-0008):

| System | Secrets | Without them |
|---|---|---|
| Windows | `WINDOWS_CERTIFICATE`, the certificate with its key as a `.pfx` file in base64, and `WINDOWS_CERTIFICATE_PASSWORD`. The repository's variable `WINDOWS_TIMESTAMP_URL` names the time server of the signature | The job says that the secrets hold no certificate for Windows, and the setup program carries no signature |
| macOS | `APPLE_CERTIFICATE`, the certificate with its key as a `.p12` file in base64, `APPLE_CERTIFICATE_PASSWORD`, and `APPLE_SIGNING_IDENTITY`. For Apple's notarization, `APPLE_API_ISSUER`, `APPLE_API_KEY` and `APPLE_API_KEY_PATH` | The job says that the secrets hold no certificate for macOS, and signs the app ad hoc, with a signature that names nobody |

The template holds no certificate, so no run has shown the signing with one: the import of the certificate on Windows, the signature and its time stamp, the signature with an identity on macOS, and the notarization.
