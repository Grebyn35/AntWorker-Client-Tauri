# ADR-0020: Every release reaches every installed app

## Context

An installed app asks one address for the newest version (ADR-0009): the file `latest.json` of the repository's latest release on GitHub. By GitHub's documentation, the address of a repository's latest release never names a release that is marked there as a prerelease.

Every release that [the plan](../plan.md#the-steps) makes is a prerelease, the release candidate of its last step among them, and each of them has to reach the owner's installed app as an update, since that is how the owner looks at what a step built (ADR-0006).

The alternatives were:

- a release of its own, under a fixed tag, whose `latest.json` each release overwrites, which keeps GitHub's mark for a prerelease and adds a file that changes in place;
- two addresses, one for final releases and one for prereleases, with a setting of the build that chooses, which is a second way to update that has to be shown to work (ADR-0004), before any product has asked for it.

## Decision

- **The release job publishes every release as the repository's latest,** whatever its version, and marks none as a prerelease on GitHub. A prerelease is told by its version, such as `0.1.0-rc.2`.
- **An installed app updates to the newest release,** a prerelease among them, whenever that release's version is newer than its own.

## Consequences

- The owner's installed app follows each release of the plan.
- A person who installed a final release gets the next prerelease too. A product that releases prereleases to some of its users alone adds the second address, and the proof that it updates.
- The changelog keeps what a prerelease holds under Unreleased until the final release of its number (DOC-11).

## Status

Proposed.
