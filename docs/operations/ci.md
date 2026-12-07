# CI and the tasks

How the client is set up, built, checked and tested: the tasks, what they need on a machine, and what CI runs.

## The tasks

What is done with the repository is a task of the `justfile` (OPS-01), and CI runs the tasks under the same names (CODE-03). `just` alone lists them, each with a line of what it does, in these groups:

| Group | Holds |
|---|---|
| `develop` | Setting up a machine, running the app from the working tree, formatting, the tests, the build of an installer, and the container that holds what the tasks need on Linux |
| `check` | The checks: those of the code and of the repository's files, the three that run the app, which are the app from the working tree, the update of an installed app, and a renamed copy, and `just ci`, which runs them all |
| `generate` | What is made from other files of the repository: the app's icons, and the license notices |
| `product` | What a product does once, at its start: its name, and the key of its updates ([the guide](../guides/starting-a-product.md)) |
| `release` | Asking for a release ([Releases](releases.md)) |

A task that reads the repository's files runs a check of the program in `xtask/`. Each check says, in the comment above it in that program, what it reads and what it fails on.

## What a machine needs

- Rust, through rustup, which installs the toolchain that `rust-toolchain.toml` pins, and the Node.js that `.node-version` pins, with the npm that comes with it (CODE-01).
- `just`, at the version that the `justfile` names.
- On Linux, the system's packages of `tools/linux/packages.txt`: what Tauri builds against, a display server that draws to memory and a window manager for the tests that run the app, and the driver of the system's webview.
- On Windows and on macOS, what Tauri's page of prerequisites names for the system, which the images of CI's runners hold: Microsoft's C++ build tools and the WebView2 runtime on Windows, and Xcode's command line tools on macOS.

On such a machine, two tasks take a clone to the running app (OPS-02):

```
just setup
just dev
```

`just setup` first checks the machine: it fails, and names what it found, where Rust or Node.js is not the pinned version, or, on Linux, where `pkg-config` doesn't find a library that the shell builds against. It then installs the tools that the tasks use, each at the version that the `justfile` names, and the window's packages as `package-lock.json` names them. The tools are built from their source the first time, which takes most of the task's time on a new machine.

After a pull that moved a tool's version in the `justfile`, or `package-lock.json`, the machine is behind what the repository pins. `just dev` and `just checks` then fail before they do anything else: they name what is behind, and `just setup`, which installs it again (OPS-02).

The tasks that build keep the build's directory, `target/`, within a size (OPS-06): past it, the next such task removes the directory, and builds afresh.

On a Linux machine that lacks the packages, `just container` builds an image that holds everything in the list above, from `tools/linux/Dockerfile`, and `just in-container <task>` runs a task in it. The image is built on Ubuntu 22.04, which is also the runner that builds the `.AppImage` of a release: Tauri's page on the `.AppImage` advises to build one on the oldest system that has the webview's packages.

## What CI runs

`.github/workflows/ci.yml` runs on every pull request, and on every push to `main`. What its jobs build and check, they do by tasks (CODE-03), after `.github/actions/setup` has installed what the list above names and run `just setup`:

| Job | Runs on | Tasks |
|---|---|---|
| Checks | Ubuntu 22.04 | `just checks`, `just advisories` |
| Renamed copy | Ubuntu 22.04 | `just check-rename` |
| Tests | Ubuntu 22.04, Windows Server 2025, and macOS 15 on Apple's chips and on Intel's | `just test`, `just app-test`, `just dev-check`, `just update-check` |

`just ci` runs the tasks of these jobs on one machine, for that machine's system: `just checks`, which holds `just test`, then `just advisories`, `just app-test`, `just dev-check`, `just update-check` and `just check-rename`.

In a run on `main`, the release job follows once these jobs have passed ([Releases](releases.md#what-the-run-does)).

A newer push to a pull request replaces its run. A run on `main` that has started finishes, since it may be releasing, and a newer push replaces a run on `main` that still waits.

A job can fail without a check failing. Its runner never came. Something that it downloads didn't come, such as a tool's source, a package of the window's, or what Tauri's command line fetches to make an installer. Or, on macOS, the system refused to eject the disk image in which Tauri's script builds the installer, and the build ended with `hdiutil: couldn't eject` and `Resource busy`. Once the failed step's log shows that, and no check that failed, the run's failed jobs are run again: the run's page on GitHub offers it, and `gh run rerun <run> --failed` does it from a terminal. A test that failed is not run again to see it pass (TEST-05).

The tests of the three levels are where [the architecture](../architecture.md#tests) says. The app tests run one at a time, since each takes the driver's one port. The ones that read the window through a driver run on Linux alone (ADR-0021).

`just dev-check` starts `just dev`, waits until the app's log names its start, fails unless the development server answers then, and ends both.

`just check-rename` copies the repository's files into `target/check-rename/`, names the copy as another product with `just rename`, and runs `just setup`, `just checks` and `just app-test` in it (OPS-04). The copy goes once they have passed, and a copy that failed stays until the next run takes its place.

`just update-check` is the check that shows an update from end to end (ADR-0004). It makes a key of its own, builds the app twice as the system's installer, as the versions 0.0.1-rc.1 and 0.0.1-rc.2, so that what it shows holds for a prerelease too (ADR-0020), under a name and an identifier of the check's own, installs the older one as a person does, serves the newer one from a loopback address, and presses `Restart to update` in the installed app, through the driver on Linux and through the system's accessibility interface on macOS and on Windows. The key signs nothing else, and no person installs these builds (ADR-0009).
