# ADR-0058: The code of an area is probed by mutation testing before its review: the window's from a copy outside the repository, the shell's on CI's runners from a branch of its own

## Context

The tests of a behavior prove every part of its statement (TEST-01), and the tests share their support instead of copying each other's setup (TEST-07). A review checks both by reading, and review #67, of `workspaces`, `profile` and the window's part of `shell`, found both a few at a time and didn't converge: its six passes found 66, 48, 37, 26, 24 and 22 findings, of which 40, 32, 22, 14, 19 and 12 were `must-fix`, and the two reviewers of its sixth pass shared none of their 22. Most of the `must-fix` findings of its last two passes were of two kinds: a part of a behavior that no test can fail on, which the reviewers who made changes of the code by hand found, and those who read the tests didn't; and a test that writes by hand what a function of the support gives.

Mutation testing reads the tests another way. A tool makes the code again with one small change, a mutant, such as a `<` made `<=` or a call left out, runs the tests against it, and does so for each change that it can make. A mutant under which every test passes points at code whose behavior no test holds. A run of Stryker 10.2.0, with its runner of vitest, over `src/workspaces/reads.ts` at 9c22988, after the six passes of #67, one of whose reviewers had made mutants of that file by hand, made 387 mutants: 333 failed a test, 6 outlasted their time, 47 failed no test and 1 ran no test, in 22 minutes 59 seconds, with 4 runners. Two of the 48 are parts of behaviors that no test fails on: the frames held during a read of the person's workspaces, which no test shows to be dropped once it has ended, and an ask about a workspace while that read is under way with none gone. One is a condition that only an answer that the copy of the contract doesn't document makes false. Most of the others are changes that no outcome can show, such as a starting value written over before it is read.

The copies have another cause. Each function of the support that a fix of #67 made was used by the tests that the fix touched, while the tests beside them kept doing the same by hand, and the next pass found those: `failuresOfEachKind` came with the fix of pass 1, `switcherOf` with that of pass 5, and pass 6 found tests that still wrote each by hand. The diff of `tests/window/` since 2026-12-17 adds 260 lines that start with `export`. A detector of copied code, jscpd 4, over the window's code and tests but `src/contract/` and `src/components/`, at 9267b5c, the commit that pass 6 read, found 42 copies of 50 tokens and 5 lines or more, which held one of pass 6's seven findings of copies, 385 of 30 tokens and 3 lines, and 1,310 of 20 tokens and 2 lines. The copies that the reviewers found are a few lines each, and at that size a detector lists more than anyone reads.

The shell's tests were reviewed by reading too, and nothing has measured whether they hold the same gaps. `members` and each area after it stand on the shell: its requests and their tries, the session and the stream. cargo-mutants 27.1.0 lists 1,183 mutants of the shell's code, but the types made from the copy of the contract, and each mutant of the shell rebuilds its crate before the shell tests run, one at a time, as `just test` runs them, which took 132 seconds on CI's runner of Ubuntu at 9c22988.

The tests of an API that serves the contract were probed once by mutation testing, after its modules were built, with a tool that stayed out of its repository. The client's areas are still being built: `members` comes next in the fifth step, and the seventh step builds the rest, each with its review.

## Decision

- **Before the first pass of a review whose scope holds the code of an area,** the working session probes that code by mutation testing: of the window, the files of the area's directory in `src/`, and `src/main.ts` where the scope holds it, but none of `src/contract/`; of the shell, the files of the area's directory in `src-tauri/src/`, and the shell's composition file where the scope holds it, but none of `src-tauri/src/contract/`. The directories `contract/` hold the types that `just contract` makes from the copy of the contract (ARCH-04). The `conformance-review` skill in `.claude/skills/` says how.
- **Each mutant that no test fails on gets one resolution,** in commits before the first pass:
  - a test, named by the behavior whose statement names the part that the mutant breaks (TEST-01). Where only an answer that the copy of the contract doesn't document shows the part, the test gives that answer, and says so, as TEST-04's exception allows;
  - where no statement names what the changed code does, the code goes (CODE-13), or the area's spec gains the behavior, with its test;
  - where no outcome can show the change, such as a value of a type that the code's types refuse, a starting value written over before it is read, or a form that gives the same result, the commit that resolves the file's mutants says so, by kind, with the reason.
- **A mutant that outlasted its time is made again alone, with a longer bound,** and counts as one that a test fails on only where a test fails or it outlasts that bound again. A mutant of the window's code under which the test runner stopped is made by hand, and counts as one that a test fails on where a test fails or the run of the tests ends with an error that no test catches. A mutant of the shell that failed no test, in code that the runner's system doesn't compile, is made again on a runner of a system that compiles it.
- **The tools and their settings stay out of the repository.** For the window's code, the working session installs Stryker in a copy of the repository outside it, in the image of the tasks. For the shell's code, it pushes a branch `probe/<name>` that adds a workflow of CI, which runs cargo-mutants on CI's runners, and deletes the branch once it has read the run's results: each mutant of the shell rebuilds its crate, whose writes CI's runners take in a development machine's place.
- **The code that the steps built before `members`,** of the window, `shell`, `components`, `startup`, `sign_in`, `navigation`, `workspaces` and `profile`, and `src/main.ts`, and of the shell, all of it, is probed so before `members` is built, though its areas' reviews have ended. The owner chose the whole of the shell's code over a sample of its busiest files first (#71).
- **No check reads the tests for copies.** A working session that adds a function, a value or a component to the window tests' support, in `tests/window/`, has each test that does the same by hand use it, in the same change, as `CLAUDE.md` says.

The other designs:

- **Another pass of the review, or reviews read with more care.** Two reviewers who read the same tests shared none of their findings in #67's last pass, so a pass that finds nothing says little of what remains.
- **Stryker in the window's packages, with a task of the `justfile`, or a job of CI.** A product would get the tool, and the 222 packages that it added to the window's, through the checks of licenses (CODE-11) and of advisories (SEC-12), for a probe that a working session makes before a review. A run over the window's code built before `members` takes hours, which no push waits for.
- **A sample of the shell's busiest files, such as the sender's, with the rest of the shell probed only where it found gaps.** A sample's few mutants would say little of the files that it left out.
- **A probe once, after the seventh step.** The areas built until then would each be reviewed without it, and their reviews would find the same parts a few at a time.
- **A check of copied code.** At the size of the copies that the reviewers found, the list holds hundreds of matches that share no setup.

## Consequences

- What the probe changes stays in the repository: tests named by the behaviors that they prove, statements that the specs gain, and code that goes. Its reports and its settings don't.
- A mutant of the window's code shows what the window tests fail on, and one of the shell's code what the shell tests fail on, those that ask the system among them. The app tests run under neither, so a mutant that breaks what an app test proves is made by hand, against that test (ADR-0059).
- The probe covers the changes that the tool makes, on the code as it stands when it runs. Code that a later change writes is probed before the review of that change's area.
- A probe of the code built before `members` runs for hours, on this machine for the window and on CI's runners for the shell, and reading its mutants takes working sessions of their own, before `members` is built.

## Status

Accepted.
