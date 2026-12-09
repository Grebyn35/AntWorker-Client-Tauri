# The map of the security bar

The security bar is Level 2 of version 5.0.2 of the Thick Client Application Security Verification Standard (TCASVS): the 121 requirements of its Levels 1 and 2 (ADR-0015). This map gives a requirement its place: the rules and the behaviors that meet it, that it speaks of nothing that the client has, with the reason, or the decision that leaves it out (SEC-16).

The map holds the requirements that speak of what is built. A requirement that is not here gets its place in the change that builds what it speaks of, and [the plan](../plan.md#the-steps)'s last step ends with a place for each one. Until then, where what is built meets a requirement in part, or not yet, the row says which part it meets, if any, and an issue of the repository holds the rest (DOC-07).

The requirements' own texts are in the standard, which is published under a license that asks more than its notice of a copy, so this map names each by its ID and says in its own words what the requirement speaks of.

| Requirement | Speaks of | Place |
|---|---|---|
| V1.1.1 | A threat model that names entry points, assets and boundaries | [The threat model](threat-model.md) |
| V1.1.4 | The threat model kept in the repository | [The threat model](threat-model.md), which SEC-16 keeps with the code |
| V1.3.4 | The design of the updates, written down | [How an installed app updates](updates.md), ADR-0004, ADR-0009 |
| V2.1.1 | Builds and releases made by a pipeline, the same each time | In part: CODE-03, OPS-03, and the release job of [Releases](releases.md). Each build starts from pinned toolchains and lock files (CODE-01). No run has compared two builds of one commit |
| V2.1.2 | A release that can be made again from scripts, within a stated time | In part: a run of CI makes a release from the commit that asks for it alone ([Releases](releases.md#what-the-run-does)). The template states no time |
| V2.1.3 | No test code and no development settings in a build for a person | A build for a person holds no test: the shell tests are test targets of the shell's crate, which Cargo builds for tests alone, the window tests are files of `src/` that end in `.test.ts` or `.test.tsx`, which no file of the window imports, and the app tests and the settings that their builds take are in `tests/` ([the architecture](../architecture.md#tests)). The shell is built without the feature of Tauri that, by Tauri's documentation, puts the webview's developer tools into a release build |
| V2.1.4 | Dependencies from known places, checked when downloaded | In part: CODE-01: the lock files hold each dependency's checksum, and `deny.toml` refuses a crate from any place but crates.io. The programs that Tauri's bundler downloads to make the `.AppImage`, among them AppImageKit's `AppRun`, which the `.AppImage` carries, are checked by nothing ([the threat model](threat-model.md#what-is-not-answered)) |
| V2.1.5 | A list of what each release is built from | In part: the two files that [a release](releases.md#what-a-release-holds) holds list the crates and the window's packages. The files of the system and of the AppImage tools that the `.AppImage` carries are in neither: `tools/linux/appimage/files.txt` lists them, and the notices in the `.AppImage` name the package and source package of each file of the system, with its version, and the version of each tool's part (CODE-12) |
| V2.1.6 | No debug symbols and no credentials in a build for a person | `Cargo.toml` strips the symbols of a release build. SEC-14 |
| V2.1.7 | Installers signed with a certificate, with its key in hardware | Left out by ADR-0008: the template holds no certificate. A product that supplies one meets the part that the release job can ([Releases](releases.md#signatures)) |
| V2.1.8 | Dependencies pinned with checksums | CODE-01 |
| V2.2.1 | Compiler and linker protections, and a build that refuses unsafe operations on memory | In part: CODE-06, by which the compiler refuses the shell every such operation. No check reads which protections the built programs carry |
| V2.2.2, V2.2.3, V2.2.4 | Programs that load at a random address, with data that can't run, and with checked jumps | Not yet: no check reads the built programs for them, which an issue of the repository holds |
| V2.2.6 | No code that weakens the system's protections | CODE-06: the shell has no `unsafe` code, which such a call would need |
| V2.3.1 | An installer that checks itself before it runs | Not yet: no check has shown what each kind of installer does before it runs, which an issue of the repository holds |
| V2.3.2 | No temporary file of an installer or an update that others can change | In part: the shell keeps a downloaded package in memory until the restart ([the `shell` spec's Design](../spec/shell.md#design)). No check has shown where each system's install puts its files meanwhile |
| V2.3.3 | Updates whose signatures are checked against a key that the package doesn't bring | SEC-10, SHELL-012, SHELL-014 |
| V2.3.4 | Updates downloaded over TLS, from a server that is told from every other, and refused where that fails | In part: a build for a person asks for the file that names the newest version over HTTPS alone (SEC-10). No rule and no check holds to HTTPS the address of the package that the file names, which the release job writes as one of HTTPS, or an address that a server redirects to, which an issue of the repository holds. The app tells a package of the key's holder from every other by its signature, and installs nothing else (SHELL-012), which is the stronger of the two bonds: it holds whoever serves the package |
| V2.3.5 | Libraries loaded from places that the person's other programs can't write to | In part: met but where the system installs the app into a directory of the person's own, as the setup program does on Windows, which [the threat model](threat-model.md#what-is-not-answered) says, and an issue of the repository holds for the owner |
| V2.3.6 | An installer that asks for no more privilege than it needs | On Windows the setup program installs for the person's account alone, and asks for no administrator (`src-tauri/tauri.conf.json`). The disk image and the `.AppImage` install by a copy |
| V2.4.1 | The least privileges that the app needs | The app runs as the person, and asks for no more |
| V2.4.2 | Not all three at once: input from outside, a language without memory safety, and no sandbox | CODE-06 for the shell. The window's page is drawn by the system's webview |
| V2.4.3 | Files that only their owner may read or change | In part: SHELL-006 makes the log file, and the file that takes its place when its oldest lines go, the person's account's alone on macOS and Linux. Not shown yet, which an issue of the repository holds: those files on Windows, the files that Tauri's updater writes while it installs, and what the system's webview keeps for the app |
| V2.4.4 | Services and daemons under accounts of their own | Nothing of the client: it installs no service and no daemon |
| V2.4.5 | Settings and local databases that other accounts can't change | In part: the app keeps no file of settings and no database of its own. Not shown yet, which an issue of the repository holds: what the system's webview keeps for the app |
| V2.4.7 | Pipes and shared memory that other programs can't join | Nothing of the client's own: its two halves speak through the webview that the shell holds |
| V3.2.3 | Logs that hold no personal data and no secret | SEC-11, SHELL-008, SHELL-009, SHELL-010 |
| V4.1.8 | No code that is put together and run at run time | SEC-03, SEC-05, SHELL-002 |
| V4.6.3 | Static analysis in the pipeline | CODE-04: `just lint` runs Clippy, the TypeScript compiler's strict checks and the window's linter on every pull request and every push to `main` |
| V5.6.4 | Updates that are signed, and checked before they run | SEC-10, SHELL-012, SHELL-014. For the installers' own signature, see V2.1.7 |
| V6.1.1, V6.1.2 | TLS on every connection, with no way back to plain text | In part, for the one connection that is built, to the place that serves updates: SEC-10 for the file that names the newest version, with the library of TLS that SEC-13 names, and no rule for the package's address or a redirect, as V2.3.4 says |
| V6.5.1, V6.5.2 | A license server | Nothing of the client: it has no license of its own to check |
