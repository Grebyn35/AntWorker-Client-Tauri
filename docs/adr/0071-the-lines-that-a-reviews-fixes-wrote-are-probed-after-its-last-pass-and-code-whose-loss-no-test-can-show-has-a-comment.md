# ADR-0071: The lines that a review's fixes wrote are probed by mutation testing after its last pass, and code whose loss no test can show has a comment that says what it is for

## Context

ADR-0058 has the code of an area probed by mutation testing before the first pass of its review, and names no probe of what the review's fixes write after that. Each pass reads the fixes of the pass before it, but no pass reads those of the last one, nor, in a review in groups, those of a group that has ended. ADR-0058 also has the commit that resolves the mutants say of each that no outcome can show why that is, and names no place for the reason of code whose loss would be a defect that no test shows.

What the probes that followed a review's last pass found:

| Review, and what was probed after it | Mutants | Parts of behaviors that no test failed on |
|---|---|---|
| #80, `members`: the files whose code its fixes had changed since their last probe, whole | 806 | None |
| #85, the sixth step: the window's lines that its fixes had written, changed by hand | 6 | 2 |
| #99, `workspace_files`: the files whose code its fixes had changed, whole | 1588 | 4 |
| #82, how the areas of the fifth step join, and #85: the files whose code their fixes had changed and that #99's probe hadn't read, whole | 1497 | None |

None of the six was a defect of the app: the code did what its statement says, and a later change could have broken it with every test passing. In each review the reading passes had found such parts until the end, as 12 of the 14 `must-fix` findings of #99's last pass were.

Five of the six stood on lines that the fixes had written. The sixth, in `src/shell/downloads.ts`, stood on an older line, to which a fix of #99's fourth pass had opened a way. Each of #99's four stood in the directories of `shell`, which `workspace_files` uses, and none in the area's own.

The reviews differ in how much their fixes wrote: 940 lines of the code of both halves, its comments among them and without the tests and the stylesheets, in #99, 266 in #82 and 14 in #85.

What a probe costs is the time in which the working session waits for it. For #99, Stryker 10.2.0 made the window's 1330 mutants in two hours on the development machine, and cargo-mutants 27.1.0 the shell's 258 in 33 to 150 minutes on each of 12 of CI's runners. For #82 and #85, the window's 1094 took two hours too, and the shell's 403 51 minutes to four and a half hours on each of 14 runners, since 97 of them outlasted their time. On the lines that the fixes of #99 wrote, on the tree that its probe read, Stryker made 226 mutants of the window in 35 minutes, and 20 failed no test, among them those of the two parts of the window that stood on such lines. Of the shell, cargo-mutants, which takes a diff by `--in-diff`, lists 89 mutants on the lines of #99's fixes, and 20 on those of #82's.

A mutant that no test fails on is no ground by itself to take the code away: in #80, code that went so caused two regressions, which the next pass found.

The messages of the commits that resolved the probes give the reasons of the mutants that no test fails on. Nearly all are changes that no outcome shows. A few are of code whose loss would be a defect that no test shows, such as a buffer that clears the memory which it leaves as it grows. All of those but one had a comment beside them that said what they are for, by the care of whoever wrote it, and no rule asked for it. The one keeps the webview from what it does by itself at ← and → on the segmented control, such as the scroll of a page that is wider than the window in WebKitGTK and Chromium, and a test could show it after all, by whether the key's default action was prevented.

## Decision

- **After the last pass of a review whose scope holds the code of an area, once that pass is acted on, the working session probes the lines of the window's and the shell's code that were written since the probe before the first pass.** It probes them in whichever area's directory they stand, since a review's fixes reach the areas that the reviewed one uses, where ADR-0058 names the files of the area's own. The types in the directories `contract/` stay out, as there, and the tools are ADR-0058's. The `conformance-review` skill says how.
- **No code goes on the ground that no test fails without it in that probe,** since no pass follows that would read the change. Otherwise each mutant that no test fails on gets its resolution as in the probe before the first pass.
- **Code of the window or of the shell whose loss would be a defect that no test can show has a comment that says what it is for, unless the code says that itself** (DOC-03). This adds a resolution of a probe's mutant to those of ADR-0058, for either probe. Where a test can show the loss, the code gets the test. What gives a look alone needs no comment, since how a screen looks is the owner's to accept (ADR-0006). The code of a check in `xtask/` is left out, since a check is reviewed by what it passes and what it fails (ADR-0069).
- **A mutant that no outcome shows keeps its reason in the commit's message,** as ADR-0058 has it.

The other designs:

- **No probe after the last pass.** The fixes of the last pass would be read by nobody for what no test fails on, which is what most findings of the last passes are.
- **The files that the fixes changed, whole, as after #80 and #99.** It would have found the sixth part too, for six times the window's mutants and three times the shell's, most of them read once before.
- **Changes by hand of the lines that the fixes wrote, as after #85.** Whoever wrote a fix chooses the changes, and a tool makes each that it can.
- **A probe of each pass's fixes before the next pass.** The next pass reads those fixes, so it would find by a tool a part of what the reviewers find, at the cost of a run for each pass.
- **The reason in the Design section of the area's spec.** Whoever takes the code away reads the code, and a fact has one home (DOC-07).
- **A comment for each mutant that no test fails on.** Most would say that a value is written over before it is read, or that a type asks for a check, which the code shows (DOC-03).

## Consequences

- A review of an area ends later by its probe, such as the 35 minutes of #99's window, and by more where its fixes changed the shell's log, its session, its stream or its telemetry, whose mutants outlast their time.
- A part that a fix leaves without a test on an older line stays unfound, as the sixth would have.
- A reviewer may cite DOC-03 of a piece of code whose loss would be a defect that no test can show, and that neither has such a comment nor says itself what it is for. The finding names the mutant that shows it, as the standards README, the review's skill and the reviewer's prompt say.

## Status

Proposed.
