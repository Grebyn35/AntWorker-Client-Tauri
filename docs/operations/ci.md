# CI and the tasks

How the client is set up, built, checked and tested: the tasks, what they need on a machine, how the app runs against an API, and what CI runs.

## The tasks

What is done with the repository is a task of the `justfile` (OPS-01), and CI runs the tasks under the same names (CODE-03). `just` alone lists them, each with a line of what it does, in these groups:

| Group | Holds |
|---|---|
| `develop` | Setting up a machine, running the app from the working tree, photographing its screens, starting an area ([the guide](../guides/adding-an-area.md)), formatting, the tests, the build of an installer, and the container that holds what the tasks need on Linux |
| `check` | The checks: those of the code and of the repository's files, the three that run the app, which are the app from the working tree, the update of an installed app, and a renamed copy, the comparison of the components with the kit's previews, which `tests/kit/compare.ts` describes (ADR-0003), and `just ci`, which runs them all |
| `generate` | What is made from other files of the repository: the types of both halves from the copy of the contract, the app's icons, and the license notices |
| `product` | What a product sets of its own: its name and the key of its updates, once, at its start, and the API that its installers reach ([the guide](../guides/starting-a-product.md)) |
| `release` | Asking for a release ([Releases](releases.md)) |

`just fmt` formats the code of both halves as `just checks` holds it. `just build` builds this system's installer, with the license notices in it (CODE-12), as `just update-check` builds its own, and where the environment holds no `TAURI_SIGNING_PRIVATE_KEY`, which only the key's holder has, it says so and builds as OPS-01 says. The release job builds a release's installers by a task of its own ([Releases](releases.md)).

`just look` photographs the screens of the built app, for a person to look at: a window test lays nothing out, and the development server of `just dev` lets in styles that an installed app refuses (SEC-03). It runs on Linux, or in the container, against a stand-in for the API, and puts each screen of `tests/app/look/` into `target/look/`, in the light and the dark theme, at the size at which the window opens, and at its smallest size, zoomed to 100%, 150% and 200%. `just look members` photographs those whose names hold the word. An area adds its screens in the change that builds them. No job of CI runs the task, since what it makes is for a person to read.

`just check-repository` runs the checks of the program in `xtask/` that read the repository's files and run no other program, but for the check of the licenses, which `just licenses` runs after `cargo deny`. `just tools` installs the tools of the tasks at the versions that the `justfile` pins, as `just setup` does, and `just notices` writes the license notices into `target/notices/`, as `just build` does before it builds (CODE-12). Each check says, in the comment above it in that program, what it reads and what it fails on.

## The copy of the contract

The copy of the contract, `contract/openapi.json`, is the contract of an API that the client is built against, and the client uses nothing of an API that the copy doesn't hold (ADR-0002). `just contract <file>` takes the contract at `<file>`, such as the `openapi.json` that an API publishes, as the copy, once it has made the types of both halves from it, and `just contract` alone makes the types again from the copy as it stands. Either way, the task writes the types of each half into `src-tauri/src/contract/` and `src/contract/`, in place of what those directories held (ARCH-04), then runs `check-contract`, and fails with its failures, such as an operation of the copy that no area holds ([The areas](../plan.md#the-areas)).

The file that `just contract` takes is the contract of a release of the API, as the release's tag holds it, and not that of a commit between two releases: the copy is the AntWorker API's `openapi.json` at its tag `v0.1.0-rc.16`.

`check-types`, one of the checks that `just check-repository` runs, fails where those two directories hold other than what the task makes of the copy, so that CI fails on a copy whose types are behind it, and on a type that a hand edited. What the task reads of the copy, what it passes over, what it does with each other form, and what a type checks of a value, `xtask/src/types.rs` says.

## The checks

The tasks of CI that the rules' `Check` lines name, each with the rules that name it (DOC-12):

| Check | Task | Enforces |
|---|---|---|
| The formatters of both halves: rustfmt, with `rustfmt.toml`, and Biome | `fmt-check` | CODE-02 |
| The lints of both halves, with warnings as errors: Clippy, with `clippy.toml` and `src-tauri/clippy.toml`, the type check of TypeScript, and Biome's | `lint` | CODE-04, CODE-05, CODE-06, CODE-07, CODE-14, CODE-15, CODE-16, CODE-17, CODE-18, CODE-19, CODE-20, DOC-02, SEC-05, TEST-05 |
| The links of the doc comments, in the documentation that rustdoc builds of the workspace's crates | `check-doc-links` | DOC-12 |
| The checks of `xtask` that read the repository's files and run no other program, but the check of the licenses, each of which says in its doc comment what it reads | `check-repository` | ARCH-01, ARCH-04, ARCH-09, ARCH-10, ARCH-11, CODE-01, CODE-07, CODE-08, CODE-10, CODE-13, DOC-01, DOC-04, DOC-05, DOC-06, DOC-08, DOC-09, DOC-10, DOC-12, DOC-14, DOC-15, SEC-01, SEC-02, SEC-03, SEC-04, SEC-05, SEC-10, TEST-07 |
| The licenses of the dependencies of both halves, of the parts of others that the window holds as its own files and of the parts that a package of the window's build puts into its bundle, and the crates that `deny.toml` bans | `licenses` | CODE-11, CODE-12, SEC-13 |
| The advisories of the dependencies of both halves | `advisories` | SEC-12 |
| The build of the window, as the app tests build the app, which fails where the window's bundle holds a module that is neither a file of the window's own, nor one of a package whose license text the installed app carries, nor one of a part that `xtask/src/notices/bundled/parts.json` lists, and where a stylesheet of the bundle holds the text `data:`, or a module of it, but those that the check lists, code that writes a style element, as `vite.config.ts` says | `app-test` | CODE-12, SEC-03 |
| The notices of the crates and, on Linux, of what the `.AppImage` carries, which the check of an update writes for its builds, and which fail where CODE-12's `ci: update-check` says | `update-check` | CODE-12 |
| A copy of the repository that `just rename` renamed, and in which `just new-area` started areas, passes `just checks` and `just app-test` | `check-rename` | ARCH-14, OPS-04, OPS-09 |
| A release's installer, installed on each system and started, before the release is published | `release-check` | OPS-03 |

## What a machine needs

- Rust, through rustup, which installs the toolchain that `rust-toolchain.toml` pins, and the Node.js that `.node-version` pins, with the npm that comes with it (CODE-01).
- `just`, at the version that the `justfile` names.
- On Linux, the system's packages of `tools/linux/packages.txt`: what Tauri builds against, the tools that unpack and pack the `.AppImage` again, a display server that draws to memory, a window manager, the X tools that read a window's title and type into a window, and a session bus, for the tests that run the app, a store of secrets and a program that reads the clipboard, for `just device-test`, which takes the session bus too, the driver of the system's webview, and the libraries of the browser that `just kit-check` installs. The `.AppImage` that `just build` and `just update-check` build carries files of the machine's system, which `tools/linux/appimage/files.txt` lists for Ubuntu 22.04: on another system, `just notices` fails where `dpkg-query` doesn't know a package of the list, or the machine holds no license file of it, and the build fails where `dpkg-query` lists no schema of a package that the list names for the compiled schemas (CODE-11).
- On Windows and on macOS, what Tauri's page of prerequisites names for the system, which the images of CI's runners hold: Microsoft's C++ build tools and the WebView2 runtime on Windows, and Xcode's command line tools on macOS.

On such a machine, two tasks take a clone to the running app (OPS-02):

```
just setup
just dev
```

`just setup` first checks the machine: it fails, and names what it found, where Rust or Node.js is not the pinned version, or, on Linux, where `pkg-config` doesn't find a library that the shell builds against. It then installs the tools that the tasks use, each at the version that the `justfile` names, and the window's packages as `package-lock.json` names them. The tools are built from their source the first time, which takes most of the task's time on a new machine.

After a pull that moved a tool's version in the `justfile`, or `package-lock.json`, the machine is behind what the repository pins. `just dev` and `just checks` then fail before they do anything else, but for the bound that `just dev` puts on the build's directory first: they name what is behind, and `just setup`, which installs it again (OPS-02).

The tasks that OPS-06 names as bounding the build's directory, `target/`, keep it within a size: past it, the next of them removes the directory, and builds afresh.

On a Linux machine that lacks the packages, `just container` builds an image that holds everything in the list above, from `tools/linux/Dockerfile`, and `just in-container <task>` runs a task in it. The image is built on Ubuntu 22.04, which is also the runner that builds the `.AppImage` of a release: Tauri's page on the `.AppImage` advises to build one on the oldest system that has the webview's packages.

## Running the app against an API

`just dev` runs a development build, which sends its requests to the API at the address that `plugins.shell.api` of `src-tauri/tauri.conf.json` names, `http://127.0.0.1:8080` ([the `shell` spec](../spec/shell.md#design)). An API answers there where it runs on the same machine at that address, and serves the contract of the copy, such as one built from the release of the API that the copy is from ([The copy of the contract](#the-copy-of-the-contract)). The window's start reads the API's capabilities, and says that it can't reach the server where no API answers ([the `startup` spec](../spec/startup.md)).

`just api-address` leaves that address as it is (OPS-08). Where Cargo runs the build script, a build for which Cargo sets `PROFILE` to `debug`, as it does for its profile `dev`, such as `just dev`'s, fails where the address is neither an `https://` one nor `http://` on a loopback address. [The `shell` spec](../spec/shell.md#design) says which addresses the other builds may name, and what guards a build in which Cargo doesn't run its build script (The check of the API's address).

## What CI runs

`.github/workflows/ci.yml` runs on every pull request, and on every push to `main`. What its jobs build and check, they do by tasks (CODE-03), after `.github/actions/setup` has installed what the list above names and run `just setup`:

| Job | Runs on | Tasks |
|---|---|---|
| Checks | Ubuntu 22.04 | `just checks`, `just advisories`, `just kit-check` |
| Renamed copy | Ubuntu 22.04 | `just check-rename` |
| Tests | Ubuntu 22.04, Windows Server 2025, and macOS 15 on Apple's chips and on Intel's | `just lint`, `just test`, `just device-test`, `just app-test`, `just dev-check`, `just update-check` |

`just ci` runs the tasks of these jobs on one machine, for that machine's system: `just checks`, which holds `just lint` and `just test`, then `just advisories`, `just device-test`, `just app-test`, `just dev-check`, `just update-check`, `just check-rename` and `just kit-check`.

In a run on `main`, the release job follows once these jobs have passed ([Releases](releases.md#what-the-run-does)).

A newer push to a pull request replaces its run. A run on `main` that has started finishes, since it may be releasing, and a newer push replaces a run on `main` that still waits.

A job can fail without a check failing: its runner never came, or something that it downloads didn't come, such as a tool's source, a package of the window's, or what Tauri's command line fetches to make an installer. Once the failed step's log shows that, and no check that failed, the run's failed jobs are run again: the run's page on GitHub offers it, and `gh run rerun <run> --failed` does it from a terminal. A job whose runner never came has no log: it reads `cancelled`, holds no step, and says on its page that it was not acquired by a runner. That is most often the job of macOS on Apple's chips, for which GitHub has no machine free. A license file that `about.toml` names in a crate's source repository is downloaded too: where it doesn't come, the check of the notices fails on the placeholder of the standard text that stands in its place, and the failed jobs are run again where the step's log shows that `cargo about` couldn't fetch the file. A test that failed is not run again to see it pass (TEST-05).

The tests of the three levels are where [the architecture](../architecture.md#tests) says. The shell tests run one at a time, since each app that a test starts puts every panic of the process into its log, so a test that fails would put a line into the log of each app that ran beside it. The app tests run one at a time too: they share the display that the tests bring on Linux, the two loopback ports that their settings name, the API's and the one at which their builds ask for updates, on macOS and on Windows the one place of the log that the system gives the tests' identifier (SHELL-006), and on Windows the places of the device store and of the secrets too. Both ports that `tests/app/tauri.conf.json` names lie below the range of local ports that the setting of each of CI's systems names, as a run on each printed it: Linux's `net.ipv4.ip_local_port_range`, from 32768 to 60999 on Ubuntu 22.04, macOS's `net.inet.ip.portrange.first` to `net.inet.ip.portrange.last`, from 49152 to 65535 on macOS 15 on Apple's chips and on Intel's, and Windows' dynamic ports of the Transmission Control Protocol (TCP), from 49152 to 65535 on Windows Server 2025, whose excluded ranges of TCP hold neither port.

The app tests that read the window through a driver run on Linux and on Windows, but for those that only one of the two can run ([Tests](../architecture.md#tests)). On Windows, `just app-test` runs them by `tools/windows/app-test.ps1`, which fetches the driver of the version of WebView2 that the machine runs into `target/webview-driver/`, and fails where Microsoft didn't sign it. In a terminal that is elevated, as CI's is, WebView2 reads the driver's arguments in the machine's part of the registry alone (ADR-0068). There the script writes the value `client.exe` of `HKLM\SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments`, and removes it once the tests have ended. A run that is stopped by force leaves it, and the next run that ends removes it.

`just device-test` runs the shell tests that change what the person at the machine has: they write and remove secrets in the system's store, each under an identifier of the test's own, put texts on the clipboard and empty it, open a page that the test serves on a loopback address in the system's browser, and have the system's program for files show a folder of the test's own (ADR-0059). On Windows and on macOS, what the person copied last is lost, and the page stays open in the browser. On Linux they run in a desktop session of their own, which `xtask/src/session.rs` makes for them, and touch nothing of the person's: it holds a session bus, a store of secrets, a display that draws to memory, as the browser a program that asks for the page and shows nothing, and as the program for folders one that leaves a file in the folder.

`just dev-check` starts `just dev`, waits until the app's log names its start, fails unless the development server answers then, and ends both.

`just check-rename` copies the repository's files into `target/check-rename/`, names the copy as another product with `just rename`, runs `just setup` in it, starts an area in it in each place that `just new-area` takes, and runs `just checks` and `just app-test` in it (OPS-04, OPS-09). The copy goes once they have passed, and a copy that failed stays until the next run takes its place.

`just update-check` is the check that shows an update from end to end (ADR-0004). It makes a key of its own, builds the app twice as the system's installer, as the versions 0.0.1-rc.1 and 0.0.1-rc.2, so that what it shows holds for a prerelease too (ADR-0020), under a name of the check's own and the identifier of the tests' builds (OPS-04), installs the older one as a person does, serves the newer one from a loopback address, and presses `Restart to update` in the installed app, through the driver on Linux and through the system's accessibility interface on macOS and on Windows. The key signs nothing else, and no person installs these builds (ADR-0009).
