# Operations rules (`OPS`)

These rules cover what is done with the repository: its tasks, a machine's setup and what the tasks leave on it, a release, and what a product sets once, at its start. CODE-01 holds the pins, CODE-03 what CI runs, and ARCH-14 where the product's name is written.

## Tasks

### OPS-01 What is done with the repository is a task
Each of these is a task of the `justfile`: setting up a machine, running the app from the working tree, formatting, checking and testing the code, building an installer, making the app's icons, naming a product, making the key of its updates, and releasing a version. A document of `docs/operations/` or `docs/guides/` that has a person do one of them names its task, and gives no other command for it. `just` alone lists the tasks by their groups, each with a line of what it does, and leaves out those that the `justfile` marks `[private]`, which a person has no use for by themselves: the steps of other tasks, such as the bound on the build's directory, the tasks of the release job, which only CI runs, and the list itself, which `just` alone runs. What such a document has a person do without a task is something that a task can't do for them: installing what a machine needs before a task runs, a choice that is theirs, such as a version or a name, something that is kept outside the repository, such as a certificate's secret or a setting of the repository on GitHub, a file of their own, such as a text or a picture, or the use of git, such as a commit. `just build` builds the installer where the environment holds no `TAURI_SIGNING_PRIVATE_KEY` too, which nobody but the key's holder has (ADR-0009): it then says so, and builds it with no signature of the updater's, and on macOS with no archive of the app, which is what the updater installs there.
- Why: a step that only a document holds is done another way each time, and the next product misses it (ADR-0022).
- Check: `test`, and `review`.
  - `test`: what `just build` gives Tauri's command line, where the environment holds that key and where it doesn't.
  - `review`: the rest.

## A machine

### OPS-02 Two tasks take a clone to the running app
On a machine that holds what [docs/operations/ci.md](../operations/ci.md#what-a-machine-needs) lists for its system, `just setup` and then `just dev` take a clone of the repository to the running app, on Windows, macOS and Linux. `just setup` first fails, naming what it found, where the machine's Rust or its Node.js is not the version that the repository pins (CODE-01), or, on Linux, where a library that the shell builds against is not found. It then installs the tools of the tasks, at the versions that the `justfile` pins, and the window's packages. `just dev` and `just checks` first fail, naming `just setup`, where a tool of the tasks is not installed at the version that the `justfile` pins, or where npm's record of the window's installed packages is not what `package-lock.json` names, as after a pull that moved a pin. That check builds the checks' program, so `just dev` bounds the build's directory before it (OPS-06).
- Why: a product's developer runs the app within minutes of the clone, and a machine that would build something else says so before it builds (ADR-0022).
- Check: `test`, and `review`.
  - `test`: what `just setup` finds of a machine's Rust, Node.js and libraries, what is read of the `justfile`'s pins, of Cargo's list and of npm's record, as far as `xtask/src/installed.rs` says, and `just dev` itself, on each system.
  - `review`: the rest.

### OPS-06 The tasks bound what they leave in the build's directory
Before it builds, each of the tasks `just lint`, `just check-doc-links`, `just test`, `just app-test`, `just dev`, `just build` and `just update-check` removes the build's directory, `target/`, once it holds more than 20 gibibytes, so that the build after it starts afresh. `just check-rename` keeps one copy of the repository at most in that directory, and removes it once its tasks have passed. What the tasks leave outside that directory stays until the developer removes it. In the checkout, that is the window's packages in `node_modules/`, its bundle in `dist/`, and what Tauri generates in `src-tauri/gen/`. On the machine, it is the image that `just container` builds, what Cargo, npm and Tauri's command line download, in their own directories or in those in which `just in-container` keeps it between its runs, a Rust toolchain that `rust-toolchain.toml` pinned before its pin moved, and the log file that an app which a task runs keeps in the place that SHELL-006 gives it, where a test gives it no directory of the test's own, as for the app that `just dev` runs. `just update-key` leaves the private half of the key that it makes in the file that OPS-05 says it writes, which belongs where its holder keeps passwords, and the system's webview keeps what it keeps for each app that a task runs.
- Why: Cargo keeps what every earlier set of dependencies and settings built, and removes none of it, so a machine that runs the tasks every day would fill its disk (ADR-0022).
- Check: `review`.

## A release

### OPS-03 A release is asked for by one task, and made from a commit that passed every job
`just release` with a version asks for the release of `main` as that version: it sets the app's version, commits `Release` and the version, and pushes `main`. It refuses, and says why, where:

- the checkout holds a change that isn't committed, another branch than `main` is checked out, or GitHub's `main` holds a commit that this one lacks;
- the version is no `X.Y.Z`, and no `X.Y.Z-rc.N` for a prerelease;
- a release has the version already, or a later one;
- nothing has changed since the latest release, or `main` asks for the version already;
- the build's settings hold no public half of the key of the updates;
- the version is a final release's, and `CHANGELOG.md` lacks its section, or the section its upgrade notes (DOC-11).

Without a version, it changes nothing but what it fetches from GitHub, and shows: while a commit since the latest release asks for the version that the app holds, that version and the versions that can follow it; where no release exists yet, that the first can be any version; where nothing has changed since the latest release, that alone; and otherwise the latest release, how many commits `main` has since, and the versions that can follow it.

CI releases a version in a run on `main`, in jobs that wait for every other job of the run to pass, where a commit since the latest release asks for the version that the app holds, by the subject that `just release` writes, or by that subject with the number of a pull request after it, as GitHub writes a squashed one, and no release has that version yet. Where such a commit asks for the version that the app holds, the run fails where that version comes before the latest release, and where it is a final release whose section the changelog lacks, or whose section lacks its upgrade notes. Such a run fails too where the settings hold no public half of the key of the updates, where the public half that they hold is not one that an installed app reads, where the repository's secrets hold no private half, and where the private half, opened with the password that the secrets hold, or with an empty one where they hold none, is not the private half of the settings' public half.

A run that releases a version builds each system's installer, and gives Tauri's command line none of the Apple secrets of [Signatures](../operations/releases.md#signatures) that holds nothing but white space. It then installs each installer as a person does, on a runner of its system that didn't build it, and starts the app. It publishes nothing unless the log of each such app holds the line of the shell's start, with the release's version, and the line of the window's start (SHELL-005, SHELL-018). And it publishes nothing unless the package of each system is there and carries the signature, for that version, of the key whose public half the settings hold, checked as an installed app checks it (SEC-10). That run makes the release's tag, and nobody makes one by hand.
- Why: a release reaches every installed app, and nothing takes it back (ADR-0004, ADR-0020), so nothing is released that a job refused or that an installed app would refuse. An app that doesn't start can't update itself, so nothing is released that doesn't start.
- Check: `test`, `ci: release-check`, and `review`.
  - `test`: what `just release` refuses and shows, which commit asks for a release, what fails a run, which secrets the release's build takes out of Tauri's environment, and that a package that is missing, or signed by another key, over other bytes or for another version, keeps the run from publishing.
  - `ci: release-check`: in a run that releases, the installer of each system installs an app whose log holds the two lines.
  - `review`: what the task does with git, and the workflow: which jobs the release job waits for, that the job that publishes waits for each system's `release-check`, and that they run tasks alone (CODE-03).

### OPS-07 A release reads what the releases before it kept on the device
What a release of the app keeps on the device, each release after it reads: the session's tokens and the device tokens in the system's store of secrets, the installation's ID and what the person chose on the device ([On the device](../plan.md#on-the-device)), in the device store, and the log file (SHELL-006). A change of the form in which one of them is kept reads the earlier form too. Where a release drops one of them instead, its upgrade notes say so (DOC-11). From the plan's fifth step, which keeps the first of them beside the log file, a test gives the app what an earlier release kept, and reads what the app makes of it.
- Why: an update reaches every installed app without a question (ADR-0020), so a release that can't read what the one before it kept signs every person out, or gives every installation a new ID.
- Check: `review`.

## A product

### OPS-04 One task names a product, and a renamed copy passes the checks
`just rename` takes a product's name, its identifier and the place that serves its updates, and writes them into the build's settings (ARCH-14): the name, the identifier, and the address that an installed app asks for the newest version. It gives the tests' builds the product's identifier with `.test` after it, and empties the public half of the key of the updates, since a product makes a key of its own (ADR-0009). It refuses, and changes no file, where one of the three has another form than the doc comment of `names` in `xtask/src/rename.rs` gives, and in a checkout in which a tag names a release. A copy of the repository that the task renamed passes `just checks` and `just app-test`. `just icons` makes each icon of `src-tauri/icons/` again from `source.png`, the one picture that a product replaces.
- Why: every product that starts from the template renames it, and it does so before its first release: on Windows an update to a build under another name installs a second app beside the first, and on each system an update to a build under another identifier moves where the app keeps its log ([the guide](../guides/starting-a-product.md#the-name), ADR-0022).
- Check: `ci: check-rename`, `test`, and `review`.
  - `ci: check-rename`: the renamed copy.
  - `test`: what the task takes, what it refuses, and what it writes.
  - `review`: `just icons`.

### OPS-05 One task makes the key of a product's updates, and sets its secrets
`just update-key` makes the key pair of a product's updates (ADR-0009), with Tauri's command line, which asks for the password of the private half. It refuses, and makes no key, where the build's settings hold a public half already, where the file for the private half is inside the repository (SEC-14), and where that file is there already. It writes the private half to the file that it is given, or else to one in the person's home directory that is named for the product's identifier, and the public half into the settings. It then asks for the key's password, hidden, up to three times, until the password opens the private half and the private half is the one of the settings' public half, and sets nothing before: where no password is read, or none of the three fits, it sets nothing. Where GitHub's command line is signed in on the machine, it then sets the repository's two secrets, the private half from the file and the password as typed, or the private half alone where the password is empty. Where it sets the two not both, but for a key whose password is empty, it says why, that `just update-secrets` sets them, and how they are set by hand. It ends by saying where the file is, that the file belongs where its holder keeps passwords, and, where the file is inside a git checkout, outside the repository's own directory, `.git`, that it is, and where git can't be run in its folder, or says neither that a checkout holds the folder nor that none does, as in a checkout that another account owns, that this is not known.

`just update-secrets` sets the two secrets again, after the same password, from the file that it is given, or else from the file of the home directory that is named for the product's identifier, where that file is there. Where neither is, it asks the person to paste the private half's text, hidden, up to three times, until the text is a private half that Tauri's signer reads, and sets nothing where none is. It refuses where the settings hold no public half, where the file that it is given is not there, and where the public half beside the file is another than the settings'. Each of the two tasks sets nothing, and asks for no password, where the file holds no private half that Tauri's signer reads.
- Why: a key that is lost or replaced ends the updates of every installed app (ADR-0004), and GitHub shows a secret to nobody again, so the file is the one copy that its holder can read. A private half that is pasted by hand is one way to a release that another key signed (OPS-03).
- Check: `test`, and `review`.
  - `test`: which file is taken, and where none is, which text is taken as the private half, what `just update-key` and `just update-secrets` refuse, which password fits, what is set and in which order, and what is said where the two are not both set.
  - `review`: the calls of Tauri's command line and of GitHub's, and the reading of the hidden password and of the pasted private half, which no test makes.
