# ADR-0059: The shell's calls of the system are proven by shell tests that ask the system itself, on Linux in a desktop session of their own

## Context

A shell test stands in for the device behind the trait `Device` (TEST-03), so the shell tests run the code that calls the device, and none of `SystemDevice`, the code that asks the system. The probe of the shell's Rust code by mutation testing (#71, ADR-0058) left 218 mutants that no shell test fails on, and 172 of them are in the four files that ask the system or read what it holds: `device.rs`, `secrets.rs`, `system_clipboard.rs` and `machine_info.rs`. What that code does was shown by programs that a working session built for one run on CI's runners, and deleted, such as the ones that the Design of the `shell` spec cites for the store of secrets, the clipboard and the opener. Nothing runs them again, so a change of that code, or of a crate that it calls, could lose a secret, or leave one on the clipboard, with every test passing.

The app tests ask the system, but most of what the shell asks of it takes a session with an API and a person's presses, which a test can bring about in the window on Linux and on Windows alone, where the app tests have a driver of the window (ADR-0021, ADR-0068). The store and the clipboard are the ones whose code differs most from system to system.

Two things keep such tests from being like any other shell test. They change what the person at the machine has: a test of the clipboard empties it of what the person copied last, and a test of the opener shows a page in their browser. And on Linux they need services that a machine without a desktop lacks, such as CI's runner and the container of the tasks: a Secret Service, a display, and a browser.

## Decision

- **A shell test may ask the system itself, through `SystemDevice`,** where what it proves is what the system does with the shell's call, or what the shell reads of the system. Where another program of the system can read the outcome, the test reads it by that program, such as the text that it pastes. What the store of secrets keeps, and a random number, it reads through `SystemDevice`, as the app does (TEST-03, TEST-06).
- **The tests that change nothing of the system are among the others:** the device's name, the setting of the region, and the random numbers. `SystemDevice::on` takes a `Computer`, which names the places that the shell reads of the computer, where a test gives files or a key of its own.
- **The tests that change what the person has are marked `#[ignore]`,** in `src-tauri/tests/shell/system/`: those of the store of secrets, of the clipboard and of the opener. `just device-test` runs them, on each system, one at a time. `just ci` and CI's job of the tests run it, and `just checks` doesn't.
- **On Linux the task runs them in a desktop session of their own,** which `xtask` makes and ends: a session bus, GNOME Keyring's Secret Service, unlocked, an X display that draws to memory, and as the browser a program that asks for the page and shows nothing. On Windows and macOS, whose services belong to the account, they run in the account's own.
- **A mutant that an app test fails on needs no shell test.** The probe of the shell's code runs the shell tests alone, those of `just device-test` among them. Where one of its mutants breaks what an app test proves, such as the place of the log file, the working session makes the mutant by hand, runs that app test, and the commit that resolves the file's mutants names the test.

The other designs:

- **App tests alone.** On macOS no driver opens a session with the window, so what the store and the clipboard do there would stay unproven, or take presses through the accessibility interface. On each system, the test of one call would take an API and a sign-in.
- **A package of its own for these tests,** as the app tests are. On Windows the test program then lacks the manifest that Tauri's build script gives the targets of the shell's crate, without which the system doesn't start a program that links Tauri.
- **A second test target of the shell's crate,** in place of `#[ignore]`. It would build the support of the shell tests a second time, and split the area's shell tests between two directories.
- **The trait's boundary closer to the system,** such as one method for each call of a crate, with the code between under the stand-in's tests. The calls themselves, their arguments and the system's answers would stay unproven, and they are what differs between the systems.
- **The runs of a working session's own programs, as before.** They show what the code did on one day.
- **The tests in `just checks`.** Each run of it would empty the clipboard of whoever works on Windows or macOS, and open a page in their browser.

## Consequences

- A change of the shell's calls of the system, or of a crate that makes them, is tested on each system in the push's run of CI.
- A Linux machine needs three more packages: `dbus`, `gnome-keyring` and `xclip`. A machine that uses the container builds its image again.
- Tests that share the system's one clipboard run one at a time, and a copy that a person makes during `just device-test` on Windows or macOS can fail a test.
- What the store of a Linux desktop other than GNOME's does is shown by no test.

## Status

Proposed.
