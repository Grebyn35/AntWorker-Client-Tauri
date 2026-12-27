---
name: conformance-review
description: Runs a conformance review of a scope (what a step of the plan built, an area, or a change) from its first pass to its end, under the procedure in docs/standards/README.md. Each pass is two independent reviewers, whose findings are verified, merged and recorded in the review's issue before anything is fixed. Use it when the standards README's "Reviews" says a review is due, and whenever one is asked for.
argument-hint: "[scope]"
---

# Conformance review

One review, from its first pass to its end. "Reviews" in `docs/standards/README.md` defines what a pass, a finding and the end of a review are; this file says how to carry one out. Read that section in full before the first pass, and apply it as written. Point reviewers to it; never restate it in a reviewer's brief.

The caller states the scope. Without one, ask the owner.

## Before the first pass

1. Pin the scope: the files in it, and each file left out with its reason, such as code that a change under way rewrites.
2. Make the checks pass: the ones that `CLAUDE.md` lists under Commands before the pass starts, and the CI run of the pushed commit, which may end while the reviewers read. Reviewers skip what a check enforces, so it has to hold: a failure it reports is fixed once both reviewers have reported, before the pass is recorded.
3. Fix the defects already known in the scope, so the reviewers see fixed code. Where the scope holds the code of an area, probe that code by mutation testing first, and give each mutant that no test fails on its resolution, in commits of their own. ADR-0058 says which resolutions, to which ADR-0071 adds a comment that says what code is for whose loss no test can show. The code is that of the review's scope (ADR-0072): the files of the area's directories, and `src/main.ts` and the shell's composition file where the scope holds them, whole, and in each other file of the window's and the shell's code the lines that the commits which built the area's part wrote, which step 2 of "When the review is complete" says how to give the tools:
   - For the window's code, make a copy outside the repository: `git archive HEAD` unpacked into an empty directory, with the working tree's `node_modules/` copied into it by `cp -a`. Install the tool in the copy, in the tasks' image, which `just container` builds: `npm install --no-save --no-audit --no-fund @stryker-mutator/core@10.2.0 @stryker-mutator/vitest-runner@10.2.0`.
   - Write its settings into the copy as `stryker.json`: `{"testRunner": "vitest", "plugins": ["@stryker-mutator/vitest-runner"], "vitest": {"pool": "forks"}, "mutate": [...], "coverageAnalysis": "perTest", "concurrency": 6, "timeoutMS": 20000, "dryRunTimeoutMinutes": 30, "reporters": ["json", "clear-text"], "incremental": false}`, where `pool` is `forks`, which runs the tests in a child process, as `just test` does, while Stryker's runner takes `threads` where none is given, which runs them in a thread, and `mutate` names the files, by a path or by a pattern beside a pattern of their tests that starts with `!`, as `"src/members/*.tsx", "!src/members/*.test.*"`. The code that Stryker instruments runs slower than under vitest alone: where its first run of the tests fails on a test that outlasted its bound, the copy's `vite.config.ts` gives its tests a longer `testTimeout`, such as 60000. The copy's `vite.config.ts` leaves `sequence` out, so that the tests of a file run in one order against each mutant. The settings leave `ignoreStatic` out: with it `true`, Stryker 10.2.0 lists a static mutant, of a module's top level, as `Survived` though tests fail on it. A static mutant runs every test, so it takes minutes.
   - Run it in the image, with bounds on its memory and its processors: `docker run --rm --memory 6g --cpus 6 --user $(id -u) -v <copy>:/work -w /work <image> npx stryker run stryker.json`. It writes `reports/mutation/mutation.json`, where a mutant whose `status` is `Survived` or `NoCoverage` failed no test, one whose `status` is `Timeout` outlasted its time, and one whose `status` is `RuntimeError` stopped the test runner. Make each of `RuntimeError` by hand, and run the tests of its area against it: it counts as one that a test fails on where a test fails, or where the run ends with an error that no test catches.
   - Read each mutant by its span, its `location` from `start` to `end`, beside its `mutatorName` and its `replacement`, and not by its line, which holds several mutants that change different parts of it. Make by hand each mutant that is taken for a part that no test fails on, and run the tests against it, before its test is written, and again with the test, which then fails.
   - Make the mutants of `Timeout` again, one at a time, with `"concurrency": 1` and `"timeoutMS": 60000`, and as `mutate` the line of each, as `"src/members/list.ts:42-42"`, which makes again each mutant of that line. One of `Timeout` counts as one that a test fails on where it is `Killed` or `Timeout` again.
   - For the shell's code, probe on CI's runners: push a branch `probe/<name>` from `main`, which adds one workflow, run on a push of that branch, whose jobs each run on Ubuntu, after the repository's `./.github/actions/setup`: `cargo install --locked cargo-mutants --version 27.1.0`, then `cargo run --locked --package xtask -- in-session cargo mutants --package client --in-place --no-shuffle --shard <k>/<n> -- -- --include-ignored --test-threads=1`, which runs the tests of `just device-test` too, in the session that they need (ADR-0059), with `--file` and the path of each file that is read whole, and keep each shard's `mutants.out` as an artifact. The lines of the other files are a run of their own, with `--in-diff` in the place of `--file`. `in-session` exits with 1 whatever status but 0 cargo-mutants ends with, as it does where a mutant failed no test, so the job reads the lists of `mutants.out` for its conclusion: it fails where they hold no mutant, or fewer than `mutants.json`. Choose `n` so that each shard's job ends within 6 hours: a mutant that outlasts its bound takes the whole bound, which cargo-mutants sets from its run of the code as it is (`Auto-set test timeout` in `debug.log`), minutes for each, and a shard can hold tens of them, those of the log and of the session's tokens above all. The shards' jobs share the jobs that the account runs at once with `main`'s CI, whose run waits while the shards hold them all.
   - Make each mutant in code that Ubuntu doesn't compile, which it lists as one that failed no test, on a runner of a system that compiles it, `windows-2025` or `macos-15`, with the same command but for `cargo run --locked --package xtask -- in-session`, since the session is for Linux alone.
   - Read the artifact of every shard: the mutants of their lists, added up, are as many as `cargo mutants --list` prints with the same arguments, but `--shard` (ADR-0072). `missed.txt` lists the mutants that failed no test, and `timeout.txt` those that outlasted their time. A shard that stopped at the job's bound has an outcome in its `outcomes.json` for each mutant that it finished, and none for the others of its `mutants.json`. A run of the mutants of `timeout.txt`, and of those that a stopped shard never ran, alone, each named by a `--re` of its whole name from `^` to `$`, with `--timeout` at twice the longest bound that the first run printed, makes them again; `cargo mutants --list` with the same arguments shows which it makes, since cargo-mutants 27.1.0 lists the deletion of a field from a struct's expression whatever `--re` and `--exclude-re` say. In a checkout that held a run with `--in-place` before, `touch` the shell's sources first: the build can still hold that run's last mutant, and a test then fails on the code as it is. Delete the branch once its run is read.
   - Probe again each file whose code or tests the resolutions changed, until each mutant that no test fails on is one of these:
     - one of which a commit's message says that no outcome can show it;
     - one of which a commit's message names the app test that fails on it (ADR-0059);
     - one that would be a defect and that no test can show, of code that says itself what it is for, or has a comment that does (DOC-03).
4. List what reviewers don't report again: each open issue of known work, of built code that doesn't follow a rule yet, of a proposal that waits, and of a decision that is open, with the findings it covers.
5. For a scope that no one agent holds, set its groups: sets of its files, each file in one group, each of a size that one agent reads whole. Check with a script over the tracked files that each file of the scope is in one group. The README's "When the review stops" then applies to each group by itself.
6. Open the review's issue, as the README's "Passes" says: the scope, each file left out with its reason, and the groups that step 5 set, each with its files.

## Each pass

1. **Launch two reviewers at once,** as background agents, each with its model passed explicitly. Use the `conformance-reviewer` agent type when it is listed. A working session started outside the repository doesn't list it; then use a general-purpose agent told to read and follow `.claude/agents/conformance-reviewer.md`. Never use a fork: a fork inherits this conversation, and the reviewers must be independent.
   - Reviewer A: model `opus`, reading rule by rule.
   - Reviewer B: model `sonnet`, reading file by file.

   Each gets the scope, the pass number, its reading order, the list from step 4 of "Before the first pass", and, from the second pass on, every commit since the commit that the previous pass read, among them those that fixed its findings. Tell each: "Make no web requests of any kind, `gh` and the GitHub API among them, and put no email address, name or other personal information in any request, header or URL." Neither sees the other's report: until the pass is recorded, keep what each reported in a directory that no reviewer is told of, since the agents read the files of one machine.

   Each gets the way to try the mutant that a finding of TEST-01 or of DOC-03 names, a change of the code, which changes nothing in the checkout. It writes the changed file outside the repository, and mounts it over the checkout's. For the window's code, that is `docker run --rm --init --cpus 2 --memory 3g -v <repository>:/work:ro -v <changed file>:/work/<its path>:ro --tmpfs /work/node_modules/.vite:exec,mode=1777 --tmpfs /work/node_modules/.vite-temp:exec,mode=1777 -w /work <image> npx --no -- vitest run <directory of the tests>`.
2. **Wait for both reports,** and change no tracked file until both are in: the reviewers read the working tree, so a change under one of them changes what it reviews. Then verify every finding before accepting it: read the statement it cites, and the code or the text at the line it points to, and make the mutant that a finding of TEST-01 or of DOC-03 names, against every test of its half, and read the app tests for one that fails on it. Drop a finding only for a reason you write down, such as the statement not saying that, the code not doing that, or a listed item resolving it. Try each proposal that says how code in scope could break a statement, with a test where one can show it: one that fails is a defect, fixed with the pass's findings, and named in the fixing commit's message.
3. **Merge.** Findings that cite the same statement about the same code or text are one finding. Count A's findings, B's, and the ones both made. A finding is `must-fix` when either reviewer marked it so and it survived verification.
4. **Record the pass** as a comment on the review's issue, before fixing anything that it found: its number, A's count, B's and the count that both made, how many findings are `must-fix`, and how many of those are regressions. Its result is the outcome under "When the review stops": `next pass`, `clean`, `stopped: regressions` or `stopped: six passes`. Once the pass is acted on, the commits that acted on it are added to the comment, and their messages hold the details: each finding, its verification and its resolution.
5. **Act on the outcome:**
   - `next pass`: fix each finding, or turn it into a proposal as the README says. A code fix comes with a test that fails before it and passes after it, wherever a test can show the defect. Run the checks, commit, push, and start the next pass with those commits as its baseline.

   A commit that acts on a pass names in its message each test it deletes or renames, with the test that proves its behavior now, since no check sees a part of a behavior's statement lose its only test.
   - `clean`: apply the `should-fix` findings one by one, and check each. The review is complete.
   - `stopped: regressions` or `stopped: six passes`: give each remaining `must-fix` finding exactly one of the README's resolutions, and check each. Apply that pass's `should-fix` findings as after `clean`. The review is complete.

## A review in groups

Where step 5 of "Before the first pass" set groups, each pass goes as above, with these differences:

- Reviewer B reads each group with an agent of its own, and reviewer A reads rule by rule, in slices of its own, across the groups. From the second pass on, both read only the groups that haven't ended.
- Each finding is recorded with its group, as the README says which group a finding counts in.
- The pass's comment holds the counts of the pass as a whole, and reads `next pass` while a group is left. It holds each group's state after the pass too: its `must-fix` findings, and `next pass`, `clean`, `stopped: regressions` or `stopped: six passes`.
- Act on each group by its own outcome, as step 5 of "Each pass" says for a review.
- A fix that changes a file of a group that has ended is checked by itself before its commit, against the statements that the change touches.

The review is complete once every group has ended. Its last comment then reads `clean` when every group ended `clean`, and otherwise `stopped`, with the number of groups that ended each way.

## When the review is complete

1. The last pass's comment reads `clean` or `stopped`. A review never ends on `next pass`.
2. Where the scope holds the code of an area, probe the lines of the window's and the shell's code that were written since the probe before the first pass, wherever they stand, once the last pass is acted on (ADR-0071). It goes as step 3 of "Before the first pass" says, but for this:
   - `git diff -U0 <commit> -- src src-tauri/src` gives the lines, where `<commit>` is the one whose code that probe read last. Those of the tests, of the stylesheets and of the directories `contract/` stay out. For the window's code, `mutate` names each range of them, as `"src/members/list.ts:42-57"`. For the shell's code, the branch `probe/<name>` holds the diff of `src-tauri/src` as a file, which cargo-mutants takes by `--in-diff` in the place of each `--file`.
   - No code goes on the ground that no test fails without it, since no pass reads the change.
   - A part that no test failed on gets its test, which fails on the mutant made by hand, and no file is probed again.
   - A comment on the review's issue says how many mutants the probe made, and each part that no test failed on.
3. Where the scope proposes architecture decision records (ADRs), set each one's status to `Accepted.`, and the status of each ADR that one of them replaces to `Superseded by` it, in one commit (DOC-10).
4. Report to the owner:
   - each pass's counts, and what the probe after the last pass found;
   - each `must-fix` finding and its resolution;
   - the decisions that need the owner;
   - an estimate of the problems still unfound, from the last pass: (A + 1) × (B + 1) / (both + 1) − 1, minus the A + B − both findings made.

   A review that stopped without a clean pass says so plainly.
5. Run the checks, commit and push, and watch the CI run that the push starts to its end. Then close the review's issue.
