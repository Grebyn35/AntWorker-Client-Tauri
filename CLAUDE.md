# Working in this repository

This repository is where a desktop client is built, in the steps of its plan: a Tauri app, as a template to fork. Read these before changing anything:

1. [docs/plan.md](docs/plan.md).
2. [docs/architecture.md](docs/architecture.md).
3. [docs/standards/README.md](docs/standards/README.md).
4. The rules in [docs/standards/](docs/standards/) that your change touches.
5. The spec in [docs/spec/](docs/spec/README.md) for the area you are changing.

The [README](README.md#what-the-repository-holds) says what each of them holds.

What is left to do is in the repository's issues (DOC-07). Each step of the plan has an issue, open until the step is done.

## Rules for every change

- **One working session takes one step of the plan,** or a part of one that the step's issue names, such as an area of the fifth or the seventh step. The step's issue holds what its working sessions need beyond the plan.
- **Every fact has one home** (DOC-07). A rule change, a decision or a design choice is written into its home in the commit that makes it, never parked in an issue. The reasons and the evidence go in the commit message.
- **Spec first.** A change to behavior writes the area's spec first, and brings the spec, the tests and the code in one change.
- **What isn't built yet is the plan.** The plan states what a part must do and guarantee; the tools and libraries it uses are chosen when the part is built. When building shows the plan is wrong, correct the plan in the same change as the code, but for a question of the foundation, which a change of its own settles first (ADR-0023). A rule changes through "Changing a rule" in the standards README. A behavior is proven only when a test whose name starts with its test prefix passes, and it enters its spec in the change that brings that test (DOC-09).
- **Tests prove IDs.** Every test name starts as DOC-09 says: with the test prefix of the behavior that it proves, or with the ID of the rule that it proves, in that form. A setup that a second test needs goes into the support of its level, which is searched by what the setup does, and not by a name (TEST-07).
- **A new screen is looked at before its commit.** The change that builds a screen adds it to `tests/app/look/`, runs `just look`, and reads the photographs: what a screen reader hears passes the window tests while a name stands 25 pixels wide.
- **The client knows an API by its contract alone** (ADR-0002). A working session decides what the client does from the copy of the contract, and reads no API's code to fill a gap in it: the gap becomes an issue for the API.
- **The design is a reference** (ADR-0003, ADR-0011). A working session reads the boards and the kit, in `design/`, to write a spec and to check a component. It copies into the client's code no file of `design/` but what [the plan](docs/plan.md#what-the-client-is-built-from) says the client takes of the kit, and changes no file of `design/export/` or `design/kit/`: [design/README.md](design/README.md) says how a newer export or kit comes in.
- **A gap in the design is built from a general board, or waits for the owner** (ADR-0007). "A gap in the design" in the standards README says which, and the working session's report lists each gap that it filled.
- **A review judges no screen's look** (ADR-0006). A screen is checked against its states and its words (DOC-14), and how it looks is the owner's to accept, once for what a step or an area built.
- **What a person has to do is a task, in the change that brings it** (OPS-01). When a working session builds something that a developer, whoever releases, or a product then has to do something for, such as making a key, that is a task of the `justfile` with its section in `docs/operations/` or `docs/guides/`, in the same change, and never a command in an issue or in a report. What a later step owes of it is a line of the plan's [With the repository](docs/plan.md#with-the-repository).
- **The key that signs updates is the owner's** (ADR-0009). No working session makes, reads or prints its private half, and a check that needs a signature makes a key of its own where it runs.
- **A sentence about the code holds for all the code it names.** Before its commit, a sentence that says what every function, screen or line of a kind does is read against each of them, and a word such as "no", "every" or "each" against its exceptions. What a task, a function or a check does is written with its code open.
  - A sentence that says what a check fails on is tried first against an input built to break the sentence and pass the check. What a check reads is said in its own terms, such as the text that it matches, in one place, which every other mention points to.
  - A sentence names a case by the condition that the code reads, and not by an outcome that other cases share.
  - A sentence that says what the boards draw of a thing is checked by a search of the boards' text for the thing.
  - A list of what a check lets pass, such as `contract/unused.json` or `advisories.json`, is read against each member of its kind that the contract or the code holds.
- **A change is followed to its other places before its commit,** by a search of the code, the comments, the specs, the rules, the glossary and each architecture decision record (ADR) that is still `Proposed.`, whose matches are read with what stands around them:
  - for a name, a place or a term that changed, each mention of the old one;
  - for a claim that was false, the same claim in other words. It is corrected in its home, and each other document cites the home;
  - for a thing that got a second instance, each statement that names the first, from which the second is derived where it can be;
  - for a flow that got another answer, each sentence, table and doc comment that lists what the flow answers;
  - for a test or a screen that was fixed, the same part on the screens beside it.
- **A fix states the case that it fixes,** and no rule about all of a kind. It cites what another document says, and adds no sentence about it. A behavior that it adds or limits is read against the forms of TEST-01, on both sides of the limit. One that holds a rule against code which another statement keeps from following it first writes into the rule how the two hold together. One that moves a thing reads the new place against the statements that the old one broke, and where both places break one, the place waits for the step that builds the thing, in an issue that says what settles it.
- **What the app reads from outside itself is tried against what its format forbids.** Before the commit of code that reads an API's answer, a frame of the stream, a request to a listener that the app opens, or a file that the app stored, that code is tried against input that the format forbids and a reader takes, such as a field named twice, a value of another type, or a frame cut short.
- **A guarantee is checked on the value that the program acts on.** A check that guards a guarantee reads what the program holds when it acts, and not a form of it in the source that the program could reach another way.
- **What a document says of Tauri, or of a system, is run first.** A sentence about what Tauri, one of its plugins, a system's webview, a system's store of secrets or an installer does is written once a run has shown it, on the system that the sentence names. Its documentation says what it is meant to do.
  - A command that a document gives a person, where no task can do the thing (OPS-01), is run as it is written, by an account that is not the administrator's, before the commit that writes it, and after each fix of what it reads.
- **A probe leaves the tree as it found it.** A throwaway test or script that shows what the code does goes outside the repository, or in a file that holds no other change, and is removed by deleting its own lines: `git checkout` of a file takes the working session's other edits of it with the probe. Before a commit, `git status` is read against the files that the change was meant to touch.
  - A run that mounts a file over the working tree, such as an earlier commit's test file run against a mutant, leaves Cargo's build of the mounted file, which is newer than the working tree's: the file is touched before Cargo builds the working tree again, or that build runs the mounted file's tests. Each mounted file is touched before its own run too: files written together, such as several mutants, are older than the build of the one before, which Cargo then runs again.
  - A test that failed once, and passes when run again, is probed by its own steps in a loop, in several tests that run at once, each printing what it read at each step. Its whole message is read first. Where the loop shows nothing, a probe that forces the state that the failure needs shows what the code does then.
- **A number that a working session writes is one that a command printed.** A count in a commit message, an issue or a report to the owner comes from a command's output, and a claim about what a set of logs shows is read from each log it covers.
- **Findings cite what they break.** A review finding cites a statement, as the standards README says. Anything else is a proposal, decided as "Changing a rule" in the same README says.
- **Ask the owner only what the work at hand needs.** The owner decides what the client guarantees, as "Changing a rule" in the standards README says. A working session puts to the owner only a decision that blocks the work at hand, in plain words, with an example and a recommendation, and decides the rest itself, with its reasons in the commit message. A question that blocks nothing waits as an issue, which names the step before whose end it is answered.
- **An issue says when it is done.** An issue that a working session opens names the step of [the plan](docs/plan.md#the-steps) that takes it, or, where it waits on the owner, the step before whose end the answer is needed, and gets its place, in the same working session, in the order of the work left that the step's issue holds, which places each open issue that names the step, and which the working session writes where the step's issue holds none. That step is not done while the issue is open. No issue waits for a time that nothing names, such as the next change of the code that it speaks of, or the next case of its kind.
- **An open decision's state is in its issue as soon as it changes.** When a discussion changes a recommendation, or the owner settles part of a decision, the working session writes that into the decision's issue then, not at its end, even when it changed no code: another working session may start meanwhile, and it reads the repository and its issues, not this working session. A working session checks `git log` before its first edit, since another may have committed since it started.
- **No open-ended evaluations.** Reviews follow the procedure and the stopping rule in the standards README. A conformance review runs through the `conformance-review` skill in `.claude/skills/`, which launches the `conformance-reviewer` agent in `.claude/agents/`, whose prompt is fixed.
- **Docs and comments describe the current state only** (DOC-01, DOC-13). Edits rewrite in place. History belongs in git, architecture decision records (ADRs) and `CHANGELOG.md`.
- **End every working session with the `handoff` skill** in `.claude/skills/`, so the next working session, on any machine, starts from the repository and its issues alone.
- **A working session pushes `main` once its commits are ready.** The owner allows it without asking, in the middle of a working session as at its end. A run on `main` that has started finishes, and a newer push waits for it: a working session cancels a run that its newer push makes redundant, unless a commit of that run asks for a release. It runs again a job that failed without a check failing, as [docs/operations/ci.md](docs/operations/ci.md#what-ci-runs) says. An advisory that is published against a locked dependency fails `just advisories` in every run from then on: the working session settles it in a commit of its own, by an update where a release fixes it, by its line in `advisories.json` where it doesn't touch the app, with the reason (SEC-12), and otherwise by asking the owner. A release still waits for the owner (below).
- **No to-do markers in comments** (DOC-04). Known work is tracked as an issue (DOC-07).
- **Releases are the owner's to start.** A release reaches every installed app as an update (ADR-0004), and nothing takes it back from a device that installed it, so a working session runs `just release` with a version only when the owner asks for that release. Without a version, the task changes nothing but what it fetches.
- **A working session removes what it starts by hand.** A container, a process or a file outside the repository that a working session starts or creates for a measurement or an experiment goes before the working session ends.
- **Agents send no personal data.** An agent that may make web requests is told to put no email address, name or other personal information in any request, header or URL.

## Commands

`just` alone lists the tasks, by group, each with a line of what it does (OPS-01). A machine needs what [docs/operations/ci.md](docs/operations/ci.md#what-a-machine-needs) lists. A Linux machine that lacks the system's packages builds the tasks' image once, with `just container`, and runs a task in it with `just in-container <task>`, as in `just in-container checks`. `just release` runs outside the container, since it pushes with the machine's own sign-in to GitHub, and it builds nothing of the app. The ones that a change most often needs:

| Task | Does |
|---|---|
| `just setup` | Checks the machine's Rust, Node.js and, on Linux, the system's libraries, then installs the tools and the window's packages |
| `just new-area` | Starts an area of the window, with a page, a test and a spec ([the guide](docs/guides/adding-an-area.md)) |
| `just fmt` | Formats the code of both halves |
| `just checks` | Runs the checks that need neither a built app, nor a database of advisories, nor a browser: the formatters, the lints, the links of the doc comments, the checks that read the repository's files, the licenses, the shell tests but those of `just device-test`, the window tests and the tests of the checks |
| `just ci` | Runs what CI's jobs run on a push but the release job's, on this system: `just checks`, `just advisories`, `just device-test`, `just app-test`, `just dev-check`, `just update-check`, `just check-rename` and `just kit-check` |
| `just advisories` | Fails while a dependency has an advisory that a database lists, a vulnerability or another kind |
| `just device-test` | Runs the shell tests of the system's store of secrets, clipboard and browser. On Windows and on macOS they lose what the person copied last, and open a page in the browser |
| `just app-test` | Builds the app as the app tests run it, and runs them |
| `just dev-check` | Runs the app from the working tree as `just dev` does, until its log names its start |
| `just update-check` | Shows an update from end to end, with this system's installer |
| `just kit-check` | Compares each component with the kit's preview of it, in the light and the dark theme, in a browser that it installs first, and writes the pictures that differ to `target/kit-compare/` |
| `just check-rename` | Shows that a copy of the repository that `just rename` renamed, and in which `just new-area` started an area, passes `just checks` and `just app-test`. A change that writes the product's name or its identifier anywhere, or reads either in a test, runs it before its push |
| `just dev` | Runs the app from the working tree |
| `just look` | Photographs the built app's screens, in both themes and at four sizes, into `target/look/`, on Linux or in the container |
| `just build` | Builds this system's installer |
| `just release` | Shows what OPS-03 says it shows without a version, such as the versions that can come next. With a version, it asks for that release, which only the owner starts |
| `just update-key` | Makes the key that signs a product's updates, and sets the repository's two secrets from it. Its owner runs it, on a machine of their own, and no working session runs it or `just update-secrets` (ADR-0009) |

A working session runs `just checks` before each commit. The push's run of CI stands in for a local `just ci`, by the owner's choice: it runs the same tasks, on each system that [docs/operations/ci.md](docs/operations/ci.md#what-ci-runs) names, where a machine shows its own. The working session watches that run to its end, and fixes what it fails on in a commit of its own. A change of what `just app-test`, `just dev-check`, `just update-check` or `just check-rename` itself runs, such as the code of the update's check, runs that task on the machine before its push. So does a change of what the window's bundle holds, such as a package that the composition file reaches for the first time: `just checks` builds no bundle, and CODE-12's check of the bundle runs in the build of `just app-test`.
