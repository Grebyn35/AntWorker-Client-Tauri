# CI and the tasks

How the client is built, checked and tested: the tasks, what they need on a machine, and what CI runs.

## The tasks

Every build, check and test is a task of the `justfile` (CODE-03), and [CLAUDE.md](../../CLAUDE.md#commands) lists the tasks. A task that reads the repository's files runs a check of the program in `xtask/`. Each check says, in the comment above it in that program, what it reads and what it fails on.

## What a machine needs

- The Rust toolchain that `rust-toolchain.toml` pins, and the Node.js that `.node-version` pins, with the npm that comes with it (CODE-01).
- `just`, and the tools that `just tools` installs, each at the version that the `justfile` names.
- On Linux, the system's packages of `tools/linux/packages.txt`: what Tauri builds against, a display server that draws to memory and a window manager for the app tests, and the driver of the system's webview.

On a Linux machine that lacks the packages, `just container` builds an image that holds everything in this list, from `tools/linux/Dockerfile`, and `just in-container <task>` runs a task in it. The image is built on Ubuntu 22.04, which is also the runner that builds the `.AppImage` of a release: Tauri's page on the `.AppImage` advises to build one on the oldest system that has the webview's packages.

## What CI runs

`.github/workflows/ci.yml` runs on every push and every pull request. Its two jobs run tasks alone, after `.github/actions/setup` has installed what the list above names:

| Job | Runs on | Tasks |
|---|---|---|
| Checks | Ubuntu 22.04 | `just checks`, `just advisories` |
| Tests | Ubuntu 22.04, Windows Server 2025, and macOS 15 on Apple's chips and on Intel's | `just test`, `just app-test`, `just update-check` |

The tests of the three levels are where [the architecture](../architecture.md#tests) says. The app tests run one at a time, since each takes the driver's one port. The ones that read the window through a driver run on Linux alone (ADR-0021).

`just update-check` is the check that shows an update from end to end (ADR-0004). It makes a key of its own, builds the app twice as the system's installer, as the versions 0.0.1 and 0.0.2, under a name and an identifier of the check's own, installs the older one as a person does, serves the newer one from a loopback address, and presses `Restart to update` in the installed app, through the driver on Linux and through the system's accessibility interface on macOS and on Windows. The key signs nothing else, and no person installs these builds (ADR-0009).
