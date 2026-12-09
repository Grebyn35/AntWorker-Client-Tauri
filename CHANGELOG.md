# Changelog

What each release changes, for the forks that port it. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the versions follow semantic versioning, as [docs/operations/releases.md](docs/operations/releases.md#what-a-release-is) says how a release takes its version.

Each final release has a section here, under its version and its date, which `just release` asks for before it releases the version ([Before a release](docs/operations/releases.md#before-a-release)). Beside what the release added, changed, removed and fixed, the section holds:

- **Security:** each fix of a vulnerability, marked as one, so a fork ports it first ([SECURITY.md](SECURITY.md)).
- **Upgrade notes:** what a fork does to take the release.

A prerelease has no section: what it holds stays under Unreleased until the final release of its number.

## [Unreleased]

### Added

- The walking skeleton: an app that opens a window, keeps a log, and updates itself from the repository's releases, as an installer for Windows, macOS and Linux, with the tasks and the checks that build and test it.
- The button, the first of the components that the screens are built from, written in React (ADR-0028), with the kit's tokens in a light and a dark theme, and its two typefaces.
- The function that writes a date, a time and how far off a time is in the form of the device's region, which the shell reads of the system's setting, and the function through which an area's code reads its words, in English (ADR-0024).

### Upgrade notes

None: no final release came before this one.
