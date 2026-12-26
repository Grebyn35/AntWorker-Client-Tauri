# Code rules (`CODE`)

These rules cover how the code of both halves is written, built and kept. Where a rule names one half, it says so. A file that a tool generates, such as the types that are made from the copy of the contract, is held to no rule of this file but the formatting of CODE-02 and the lints of CODE-04, whose checks read it as they read the code.

## Toolchains and formatting

### CODE-01 Each half has one toolchain, pinned
The repository pins what builds each half: the Rust toolchain for the shell, and for the window the runtime and the package manager that build it. The workspace's `Cargo.toml` names that toolchain's version as its `rust-version`. Each half's dependencies resolve from a lock file in the repository, and a build in CI fails where the lock file would change. The workflows of CI name each action by a commit's full ID, and each runner by a version of its image. The tasks' image names the image that it is built on by a digest, and checks the two files that its build fetches with `curl`, rustup's installer and Node.js's archive, each against the checksum that its maker publishes for the version that the repository names.
- Why: every developer and CI build the same code with the same tools.
- Check: `ci: check-repository`, as far as `xtask/src/check_pins.rs` says what it reads, and `review`.

### CODE-02 Code is formatted by a formatter
The shell's code is formatted by `rustfmt`, and the window's code by the one formatter that the repository sets up for it. Neither has a style rule that its formatter doesn't apply. `rustfmt.toml` names the edition, so that `rustfmt` formats a file that it is given alone as `cargo fmt` formats it. `.gitattributes` has git check each text file out with line feeds on every system: a checkout whose lines end as Windows ends them fails `just fmt-check`.
- Why: nobody reviews or argues formatting.
- Check: `ci: fmt-check`.

### CODE-03 CI runs the repository's tasks
Each check that CI runs is a task of the repository that a developer runs under the same name, and CI holds no step of its own that checks the code. `xtask`, which runs the checks that read the repository's files, reads the copy of the repository that it runs in: the nearest directory, from the one that it runs in up, that holds `xtask/Cargo.toml`.
- Why: a change that passes on a developer's machine passes in CI for the same reason, and a copy inside the repository, such as a worktree, is checked as itself.
- Check: `test`, and `review`.
  - `test`: which directory `xtask` reads as the repository's root.
  - `review`: the rest.

## Lints

### CODE-04 Warnings are errors
The shell's code passes Clippy with no warning. The window's code passes the TypeScript compiler's strict checks and the repository's linter with no warning.
- Why: a warning that is let through hides the next one.
- Check: `ci: lint`.

### CODE-05 A check is silenced on one line, with its reason
A lint or a compiler's check is silenced only for the one item or line that needs it, with the reason beside it. A setting of the compiler that silences a check for each file of a kind, which no setting narrows to one file, such as TypeScript's `skipLibCheck` for the packages' declaration files, stands in the compiler's settings, with its reason in the message of the commit that sets it, since the settings are JSON, which holds no comment. The window's code uses no `any`, and no comment that turns the compiler's checks off for a file.
- Why: the type checks are what holds a screen to the contract (ARCH-04), and a silenced check with no reason can't be reviewed.
- Check: `lint`, for the lints that `Cargo.toml` and `biome.json` turn on, and `review`.

### CODE-06 No `unsafe` in the shell
The shell's code holds no `unsafe` block, function or trait.
- Why: the shell holds the session's secrets, and nothing that it does needs to give up the compiler's guarantees.
- Check: `lint`.

### CODE-07 No blocking call in the shell's async code
Async code of the shell makes no call that blocks its thread, such as reading a file with the standard library. A call that blocks runs where the async runtime puts blocking work, or on a thread of its own, as the log's writer does. `src-tauri/clippy.toml` holds the shell's crate to that: it bans the calls of the standard library that it lists as blocking, each of which opens, reads or changes a file or a directory by its path, and code of that crate that may block calls one under an `#[expect]` that says why (CODE-05):

- the log's writer, and a shell test or what the shell tests share, which run on a thread that no async code waits for, or, of the stand-in device, where the async runtime puts blocking work;
- the reads and the writes of the device store, the read of the device's name on Linux, the opening of a file that the person uploads, and the making of the directory in which a download waits, which run where the async runtime puts blocking work;
- the removal of a download's copy before what ends the app, which runs on the thread that ends it or where the async runtime puts blocking work;
- what the build script reads and writes, such as the build's settings, since it runs no async code.

The one wait that may stand in async code is the panic hook's (SHELL-008): it waits on the thread that panicked, which may be the async runtime's, until the log's writer has written the panic's line, since the handling of a panic after it may end the process, but on the writer's own thread, where it waits for nothing. Clippy reads one such file for a crate, so that file also holds each line of the workspace's `clippy.toml` that is no comment.
- Why: a blocked thread stalls every command and the stream with it.
- Check: `lint`, for the calls that `src-tauri/clippy.toml` bans, `ci: check-repository`, as far as `xtask/src/check_bans.rs` says what it reads, and `review`.

### CODE-16 No `unwrap`, no `expect` and no panic macro outside the tests
Outside its tests and what the tests share, the Rust code calls no `unwrap` and no `expect`, and uses none of the macros `panic!`, `todo!` and `unimplemented!`: what can fail gives its caller a failure (CODE-14). An exception is an `#[expect]` on the one item, with its reason (CODE-05).
- Why: a panic in the shell ends the app under the person's hands (SHELL-008).
- Check: `lint`, for the lints that `Cargo.toml` turns on, with what `clippy.toml` lets the tests do.

### CODE-17 No cast that can lose a number
The Rust code converts no number with `as` where the value can be cut, wrap around or lose its sign: it uses a conversion that can fail, and handles the failure.
- Why: a number that was cut is a wrong value that nothing reports.
- Check: `lint`, for the lints that `Cargo.toml` turns on.

## Size and names

### CODE-08 Files stay under 500 lines
A file of code or of tests has fewer than 500 lines.
- Why: a file that one screen of an editor can't summarize is doing more than one thing.
- Check: `ci: check-repository`, as far as `xtask/src/check_lines.rs` says what it reads, and `review`.

### CODE-09 One name for one thing
Code names a thing as the [glossary](../architecture.md#glossary) does, and names what the contract names, such as a field or an error code, as the contract does. One thing has one name in both halves.
- Why: a reader who knows the contract and the glossary can search for anything.
- Check: `review`.

### CODE-18 A function stays within a size
A function of the Rust code passes Clippy's `too_many_lines` at 80 lines and its `too_many_arguments` at 6 arguments. A function of the window's code passes the linter's `noExcessiveLinesPerFunction` at 80 lines and its `useMaxParams` at 6 parameters. A function past a bound is split, or what it takes is grouped into a type.
- Why: a long function hides more than one responsibility, and a long list of arguments hides what belongs together.
- Check: `lint`, for the lints that `Cargo.toml` and `biome.json` turn on, at the bounds that `clippy.toml` and `biome.json` set.

### CODE-19 A name has the form that its language gives its kind
A name of the Rust code has the form that the compiler's naming lints ask of its kind, such as `UpperCamelCase` for a type and `snake_case` for a function. A name of the window's code has the form that the linter's `useNamingConvention` asks of its kind, as `biome.json` sets it: a member of an object or of a type may also be written with underscores, which is how the contract writes a field (CODE-09).
- Why: a name's form says what kind of thing it names, in the form that a reader of the language expects.
- Check: `lint`, for the compiler's naming lints, which fail as every warning does (CODE-04), and for the lint that `biome.json` turns on.

## Dependencies

### CODE-10 Dependencies are few, and each states its purpose
A dependency is declared once in its half: a crate in the table `[workspace.dependencies]` of the root's `Cargo.toml`, from which each crate of the workspace takes it, and a package in `package.json`. A third-party crate's default features are off in that table, and the features that the code needs are named, there or in the manifest of the crate that alone uses them. A crate declares only the dependencies that its code names, the root's table only those that a crate takes, and `package.json` among its `dependencies` only the packages that the window's code imports. The commit that adds one says, in its message, what it is for, and why the language's standard library or a dependency that the half already has doesn't cover it.
- Why: every dependency is code that the template's products maintain and didn't write.
- Check: `ci: check-repository`, as far as `xtask/src/check_deps.rs` says what it reads, and `review`.

### CODE-11 Dependencies use the licenses of the list
Each third-party crate that a build of the shell compiles, each third-party package whose code the window's bundle holds, and each third-party part that the client holds as its own files, such as a component that was taken as source, is under a license of this list: MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, 0BSD, ISC, Zlib, Unicode-3.0, BSL-1.0, CDLA-Permissive-2.0 and MPL-2.0. A typeface that the app ships may also be under OFL-1.1, `target-lexicon`, which only runs while the shell is built for Linux, under `Apache-2.0 WITH LLVM-exception`, and the AppImage's runtime as the next paragraph says. A dependency that offers a choice of licenses needs one of them on the list. Any other license needs a rule change, which is the owner's.

A file of the system that the `.AppImage` carries (ADR-0008) is under the LGPL, under a license that asks no more of the product than its notice, or, for GCC's `libatomic`, under the GPL with the GCC Runtime Library Exception. None is of a package whose license file names no license but the GPL. The build leaves out `libtiff` and `libjbig`, which only the loader of pictures in TIFF (Tagged Image File Format) needs, and `libdbus`, whose library is under `GPL-2+ or AFL-2.1`, and which the app takes from the person's system, as `xtask/src/builds.rs` says, and it takes out of the `.AppImage` the kinds of file that `xtask/src/builds/appimage.rs` names, which nothing in it can read. Each part of the AppImage tools that the `.AppImage` carries is under a license of the list above, but libfuse, which the AppImage's runtime links into itself under the LGPL 2.1. The repository holds that runtime, which the build puts at the head of the `.AppImage`, in `tools/linux/appimage/`. `tools/linux/appimage/files.txt` lists each file that the `.AppImage` may carry but the app's own, by the package or the tool that it is of, each read against this rule.
- Why: a product may be closed, so a dependency must ask nothing of the product's own code, and no license of the list does (ADR-0017). The LGPL lets the `.AppImage` carry a library that the person can replace with another build of it, and a runtime that the person can build again with another libfuse, where the app says where their source is had (ADR-0027).
- Check: `ci: licenses`, for the crates, the packages, the parts of others that the window holds as its own files and the parts that a package of the window's build puts into its bundle, as far as `xtask/src/licenses.rs` says what it reads, `test`, for the files that the `.AppImage` carries, and `review`.

### CODE-12 The installed app holds the license notices of what it ships
Each installer holds, in the app that it installs, the license text and the notices of every third-party part that the app is built from or carries: each dependency of either half that reaches the app, the two typefaces, the icons, and the kit that the tokens and the components come from. For a part under MPL-2.0, for each file of the system that the `.AppImage` carries, and for the AppImage's runtime and each part that it links into itself, they say where its source is had.
- Why: each of those licenses lets the part be passed on only with its text and its notices (ADR-0017), and the LGPL a file of the system, or a part that the runtime links, only with the word on where its source is had (ADR-0027).
- Check: `ci: app-test`, `ci: licenses`, `ci: update-check`, `test`, and `review`.
  - `ci: app-test`: the build of the window fails where its bundle holds a module that is neither a file of the window's own, nor one of a package whose license text the installed app carries, nor one of a part that a package of the build puts in and that `xtask/src/notices/bundled/parts.json` lists, as `vite.config.ts` says.
  - `ci: licenses`: a part of that list fails where `package-lock.json` holds the package that puts it in at another version than the one whose part's license the repository holds, as `xtask/src/notices/bundled.rs` says.
  - `ci: update-check`: the notices of the crates fail where a license's text holds a placeholder in place of its copyright line, and where a crate that carries a part under a license of its own is at another version than the one whose part's license the repository holds, as `xtask/src/notices.rs` says, and, on Linux, where the license texts of the AppImage tools don't match the tools that `tools/linux/appimage/files.txt` names, or were read for another version of Tauri's command line than `package-lock.json` holds, as `xtask/src/notices/appimage.rs` says.
  - `test`: the notices that each installed app holds.
  - `review`: the rest.

## Shape

### CODE-13 No dead code, and no code in comments
Neither half holds code that nothing uses, or code that is commented out. A name that a file of the window exports is one that another file takes, and a name of an area's index file one that a file outside the area takes, a test's among them. The exceptions are the index file of `components`, which offers a product each component of the kit (ADR-0003), and the icons that take the place of HeroUI's (ADR-0028). The traits that a type of Rust derives, and a condition that a type of TypeScript asks for, are no code of this rule.
- Why: unused code is read, kept up and misunderstood like any other.
- Check: `ci: check-repository`, for what the window's files export, as far as `xtask/src/check_exports.rs` says what it reads, and `review`.

### CODE-14 No failure is dropped
A failure is handled where it happens, passed on to the caller, or logged. No code discards a `Result` or a promise's rejection without one of those, the tests' code among it, and no handler of an error is empty. A handler that has nothing to do, since a behavior has what is held stay, says so in a comment beside it. The value of a lock that a thread held when it panicked is taken in one place of the shell's code, `Held`, in `src-tauri/src/shell/`, and the doc comment of each lock that is taken there says why that value is whole. `src-tauri/clippy.toml` bans the calls that take such a value: the support of the shell tests, in `src-tauri/tests/support/`, calls one under an `#[expect]` that says the same of its lock, and the support that the shell tests and the app tests share, in `tests/support/`, which that file doesn't reach, says it in the doc comment of each function that takes one.
- Why: a failure that vanishes shows up later as a screen that does nothing.
- Check: `lint`, for the lints that `Cargo.toml` and `biome.json` turn on and the calls that `src-tauri/clippy.toml` bans, `test`, and `review`.
  - `test`: that a task of `xtask` fails, with why, where what it reads can't be read as it takes it, such as settings that are no JSON or a secret that is no Unicode, and where a file that it writes to can't be opened, and that it loses nothing that such a file held.

### CODE-15 Each half writes its log through one logger
Code writes to the log through its half's one logger. No code writes to the standard output, to the log's file, or to the webview's console, by itself. What a build script tells Cargo there is no line of a log.
- Why: what goes into the log is decided in one place, where SEC-11 holds it to what a log may carry.
- Check: `lint`, for the lints that `Cargo.toml` and `biome.json` turn on, and `review`.

### CODE-21 Each level of the log has one meaning, and a failure that is logged is one line
A line of the log has the level that this table gives what the line says:

| Level | The line says |
|---|---|
| `error` | The code has a defect, or something failed that the app neither makes good nor works around by itself: a panic, an update that could not be put in place, a log file that can't be written, an error that nothing in the window's code caught, a request that the shell can't make, an answer that the copy of the contract doesn't document |
| `warn` | Something failed that the app makes good or works around by itself, such as a check for an update, which the next check makes good, or a store of secrets that fails, whose tokens the shell keeps in memory; or a try that the shell sent and to which no answer came (SHELL-024): the way to the API is no part of the client's |
| `info` | What the app did, such as its start, and no failure |

A failure that is logged is one line of the log: the code that handles the failure writes the line, and code that passes a failure on to its caller writes none. Where a command gives the window a failure of which the shell wrote a line, the window's code writes no line of its own. A refusal of the API is no failure of the client's, and no line at `warn` or `error`, whether a screen shows it to the person or the shell sends the request again (SHELL-036). A line about a request that the API answered names the request's operation, and holds the trace ID that the answer gave, where it gave one.
- Why: a level tells whoever reads a log what to look at, and one line for a failure tells them how often it happened.
- Check: `review`.

### CODE-22 Telemetry is recorded through the shell, under the names of one list
Code records a span or a metric through the `shell` area alone: through its part of the shell, or through its part of the window, which passes what the window records to the shell. Each span and each metric is declared once, in one list in `src-tauri/src/shell/`: a span with its name, or with what names it where that is a value of a set that the list bounds, as the operation names the span of a request, and a metric with its name, its kind and its unit, each with its attributes. Code records none that the list lacks. An attribute of a metric holds one of a set of values that the list bounds, such as the name of an operation, and never an ID. The shell sends the log's lines, the spans and the metrics only while SHELL-048 of [the `shell` spec](../spec/shell.md#telemetry) lets it, and a failure to send them stops nothing else in the app.
- Why: what the app sends of itself is recorded, named and bounded in one place, which SEC-11 holds to what telemetry may carry, and an operator reads each name in one list (ADR-0023).
- Check: `review`.

### CODE-20 The shell reads the time and waits through `Device`
The shell's code reads the system's clock, and waits for a length of time, through the trait `Device` alone ([The code, by area](../architecture.md#the-code-by-area)). `SystemDevice` is the one place of it that reads that clock or waits on it, and a shell test gives the app a device whose clock shows the time that the test moves it to, and whose waits the test ends (TEST-05). A time limit that a dependency keeps by itself is no wait of this rule. `clippy.toml` bans the reads of a clock and the waits for a length of time that it lists.
- Why: a shell test knows the time that the shell reads, and ends its waits, so it waits for no time to pass.
- Check: `lint`, for the calls that `clippy.toml` bans, and `review`.
