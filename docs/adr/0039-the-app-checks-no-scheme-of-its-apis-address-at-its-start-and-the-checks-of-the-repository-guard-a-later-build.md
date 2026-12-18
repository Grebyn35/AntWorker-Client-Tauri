# ADR-0039: The app checks no scheme of its API's address at its start, and the checks of the repository guard a later build

## Context

A build in which Cargo runs the build script fails where its settings name an address of the API of another scheme than `https`, but for `http` on a loopback address in a build for which Cargo sets `PROFILE` to `debug`, as it does for its profile `dev` (SHELL-020). `src-tauri/build.rs` checks the address, and fails a build, too, where a file of settings of the build's system, such as `tauri.linux.conf.json`, stands beside `tauri.conf.json`: Tauri's build merges such a file into the build's settings, and the check doesn't read it. The check runs in a build in which Cargo runs the script, such as a first build, and one after a change of `tauri.conf.json` or of `TAURI_CONFIG`, which the script watches. It watches no file of a system's settings, since Cargo runs a build script that watches a file that doesn't exist again, and compiles the shell again, on every build, as a probe in a crate outside the repository showed for review #52's finding 17 of its pass 6.

So a build in which Cargo doesn't run the script, of a working tree that gained such a file since the last build that ran it, passes. The check of the repository's settings, which `just checks` and each run of CI make, refuses the file, and CI builds a release only once its job of the checks has passed.

The designs were:

- **The checks guard a later build:** the build's check, and the check of the repository's settings, as above.
- **The app checks the address's scheme at its start too:** the shell refuses an address that the build's check would refuse, with something that the window shows in its place. It would change what the app does, and its check would run at each start of every installed app.

## Decision

The owner chose, on 2026-12-14, as the lead developer recommended: **the checks guard a later build.** At its start, the shell reads its API's address from its settings as a URL, and checks no scheme of it.

## Consequences

- A release's installers are built only once the job of the checks of the run that builds them, which refuses a file of a system's settings, has passed.
- A developer's build in which Cargo doesn't run the build script, of a working tree that gained a file of a system's settings since the last build that ran it, isn't refused: `just checks` refuses the file.
- The `shell` spec's Design says when the build's check runs, and its open design questions hold no question of it.

## Status

Proposed.
