# Standards

The rules every area follows. Each rule has an ID, a statement a reviewer can answer yes or no, the reason for it, and how it is checked.

A review finding cites the statement that its scope breaks: a rule of these files, by its ID, a behavior of an area's spec, by its ID, or the section that it contradicts of another document of DOC-05's list, such as [the plan](../plan.md). A finding that cites none of them is a proposal, not a defect.

## Files

| Prefix | File | Covers |
|---|---|---|
| `ARCH` | [architecture.md](architecture.md) | The two halves and what passes between them, the areas and the uses between them, what the window holds, the build |
| `CODE` | [code.md](code.md) | Toolchains, lints, size, names, dependencies and their licenses, the shape of the code, the log and telemetry |
| `UI` | [ui.md](ui.md) | Screens: their look and words, what they offer, how they answer, motion, keys, accessibility and dates |
| `SEC` | [security.md](security.md) | The security bar, secrets, the window's limits, the network, what comes from outside, updates, privacy, dependencies, disclosure |
| `TEST` | [testing.md](testing.md) | What a test proves, the levels, what stands in, how tests are written |
| `OPS` | [operations.md](operations.md) | The tasks, a machine's setup and what the tasks leave on it, how an area starts, a release, and what a product sets at its start |
| `DOC` | [docs.md](docs.md) | Documents, comments, architecture decision records (ADRs), changelog |

## Rule format

```
### DOC-03 Inline comments say only what the code can't show
The rule, stated so a reviewer can answer yes or no.
- Why: the reason, in one line, with the decision it comes from where an ADR records one.
- Check: how it is enforced.
```

A `Check` line that names several kinds of check, or a check that covers part of the rule, may say what each covers in a list nested under it. The line itself names each kind of check that the list names.

`Check` names the strongest enforcement available, in this order of preference:

| Check | Meaning |
|---|---|
| `compiler` | The code does not compile, or does not pass its type check, if the rule is broken |
| `lint` | A configured lint fails CI |
| `ci: <task>` | A task of the repository fails CI |
| `test` | A test fails |
| `review` | Only a reviewer can check it. Used when nothing above can |

## Reviews

A review checks a change or an area against what is written: these rules, the specs, and the other documents of DOC-05's list. It never asks for open-ended improvements, and its scope is never the whole codebase: a defect that is found outside a review is fixed as a defect, with a test wherever a test can show it (ADR-0001). A review is due for:

- what a step of [the plan](../plan.md) built, once it is built, but in the fifth and the seventh step, which build areas: there, each area, once the step's part of it is built, which reads the files of the area's directories and each other file that the commits that built that part changed, such as its spec and its tests;
- in the fifth step, the part of the `shell` area that the step built, as an area, before the review of any other area, since they stand on it; and once its areas are reviewed, how they join: the composition files (ARCH-12), and each file that the step changed and that no review of the step has read since its last change;
- a change that proposes an ADR, before the ADR is accepted (DOC-10);
- any other change, when the repository's owner asks for its review.

A review judges no screen's look. What a reviewer checks of a screen is what a statement says of it: its states and its words (DOC-14), and the rules. Whether a screen looks as its boards draw it is the owner's to say, once for what a step or an area built: the owner looks at it in their installed app, or in the app that `just dev` runs, beside its boards, in the light and the dark theme, what they point out is fixed, and their yes is written into the issue of that step or area (ADR-0006, ADR-0062).

### Passes

A review runs in passes over its whole scope, or, where it reads the scope in groups, over the groups that haven't ended ([When the review stops](#when-the-review-stops)). Each pass is two independent reviews, by reviewers that use different models, read in different orders (one rule by rule, the other file by file), and don't see each other's findings. A pass's findings are the union of the two, with duplicates merged, and a finding is `must-fix` if either reviewer marks it so. The pass records how many findings each reviewer made and how many both made: when they share few, each one misses much, and more probably remains to find. [Findings](#findings) says what `must-fix`, `should-fix` and a regression are.

A review is recorded in an issue, which it opens with its scope, and with its groups where it reads the scope in groups. Each pass is written there as it ends, before anything it found is fixed: its number, those counts, how many of its findings are `must-fix`, how many of those are regressions, and its outcome under [When the review stops](#when-the-review-stops). The commits that act on a pass are added to it once they exist, and their messages hold each finding, its verification and its resolution. The issue closes when the review is complete.

### Findings

- Each finding falls into a fixed category: a broken rule, a contradiction, a rule that can't be checked, a missing rule, or a reference that doesn't resolve.
- Each finding cites the statements involved, as above, and may name the decisions behind them.
- A finding that no test proves a part of a behavior (TEST-01) names a change of the code that breaks the part and that no test fails on, a mutant (ADR-0069). TEST-01 says what a finding against a check names. A finding that a piece of code lacks the comment which DOC-03 asks of what no test can show names a mutant too, one without what the piece does (ADR-0071). The commit that answers a run of mutation testing over an area's code says of each mutant that no test fails on, in a row, whether the app would have a defect with it (ADR-0074). A row that wrongly says that it wouldn't shows a finding of TEST-01 where a statement names the part that the mutant breaks, and otherwise of DOC-03 where the code has neither the test nor the comment that the rule asks for.
- Each finding is marked `must-fix` or `should-fix`. A finding is `must-fix` when an implementer following the documents would build the wrong thing, or would find two rules impossible to satisfy together. In a review of code, a finding is `must-fix` when the code breaks a cited statement, or when two statements can't both hold for it. Every other finding is `should-fix`.
- Each finding is tagged `regression` if a commit since the previous pass, such as its fixes, brought its defect in, or `found` if the defect was there before them, even where those commits changed the text or code around it.

### Fixing

- A fix rewrites the whole group of rules a finding touches, so they stay coherent with each other. It never patches a single sentence in isolation.
- A fix writes each fact in its home, and nowhere else (DOC-07).
- A fix for a defect that a check could have caught also adds that check, such as a lint or a test, or proposes it. The next pass then doesn't have to look for that kind of defect again. A fix that neither adds nor proposes a check states, in the finding's resolution, why no check can cover the defect.
- A fix adds a new rule only when a `must-fix` finding requires one. Any other "missing rule" finding becomes a proposal, as in [Changing a rule](#changing-a-rule).

### When the review stops

The review stops at the first of these:
1. **A pass reports no `must-fix` findings.** That pass's `should-fix` findings are applied and checked one by one, without another full pass. The review is complete.
2. **A pass finds more regressions than other defects.** Of its `must-fix` findings, more are tagged `regression` than `found`.
3. **Six passes have run.**

The second condition ends a review whose fixes bring in more defects than its reviewers still find, since another round of fixes would do the same; a pass with as many findings of the one tag as of the other goes on. How many `must-fix` findings a pass reports, against the pass before, ends nothing: two reviewers find different defects, so a count can rise while every fix holds. The third condition bounds every review: a scope that still yields new `must-fix` findings after five rounds of fixes points at loose rules more than at its code, and the resolutions below settle what remains.

A review that reads its scope in groups, since no one reviewer's agent holds the scope, applies the three conditions to each group by itself. The groups are sets of the scope's files, set before the first pass, each file in one group. A finding counts in the group that holds the file its defect is in: the code that breaks a statement, the document whose statement says other than code that is right, or, of two documents that contradict each other, the one that the fix changes. After each pass, a group whose findings hold no `must-fix` one is complete, a group whose `must-fix` findings are more regressions than other defects stops, with the resolutions below for them, and the next pass reads the groups that are left, each to its sixth pass at most. A fix that changes a file of a group that has ended is checked as a changed item, as the last step below checks one. The review is complete once every group has ended.

If the review stops under 2 or 3, each remaining `must-fix` finding gets exactly one resolution. No further full pass runs, and that pass's `should-fix` findings are applied and checked one by one, as after a pass without `must-fix` findings.
- **Fix.** A defect is fixed: one in code with a test that fails before the fix wherever a test can show it, and one in a document by rewriting the statements that it touches.
- **Decide.** A choice between valid designs is written up with its options and a recommendation, and decided as in [Changing a rule](#changing-a-rule). The decision becomes an ADR.
- **Prove.** A question about how something behaves is settled by a small throwaway test, and the rule is written from the result.
- **Defer.** A question that only building can settle is removed from the rule, which keeps only what is certain. The question goes into the open design questions of the spec it concerns, or into an issue where it concerns no spec, together with what will settle it.

The changed items are then checked one by one. The documents never state something known to be wrong: what is known to be wrong is fixed, decided, or listed as an open question with what will settle it.

## Changing a rule

1. Write a proposal: the rule, the reason, and the areas it affects.
2. Decide it:
   - The repository's owner decides a change to what the client guarantees: a capability, a guarantee that a rule or a behavior states, the security bar, the handling of personal data, or the licenses dependencies may use. They decide what a screen shows or does where no board of the design answers, too ([A gap in the design](#a-gap-in-the-design)).
   - The developer making the change decides any other change, such as how code is written, tested, checked or documented, or new wording that keeps a rule's meaning. The commit message gives the reason.
3. Apply an accepted change in the commit that accepts it: rewrite the rule, and every spec and document it affects (DOC-07). Built code that doesn't follow the new rule yet is recorded as an issue (DOC-07). No document goes on stating a rule that has been replaced, but an accepted ADR, which keeps its text (DOC-10).
4. A change that reverses a decision gets a new ADR that supersedes the old one. A change of one point of a decision, which leaves the rest of it standing, gets a new ADR that names the old one and the point in its Context, and supersedes none: an ADR is superseded by one that replaces it (DOC-10). An ADR that is still `Proposed.` takes either change in its own text instead, since it is corrected as any document is (DOC-10).

A proposal that isn't decided at once waits as an issue, which names the step of [the plan](../plan.md#the-steps) whose change builds or changes code that the rule covers, because that change has the evidence.

Rule IDs are never reused, so a retired rule leaves a gap in the numbering.

## A gap in the design

While an area is built, its working session may meet a state or an answer that no board of the area draws. Nobody searches the design for such gaps beforehand (ADR-0007). The working session handles one in one of two ways:

- **A general board of the design answers it,** such as `Dlg-11-Pages-that-load.dc.html`, which says how a page that is made of sections loads or fails to. The working session builds it from that board, and states it as a behavior of the area's spec, whose Boards section names the general board. Its report at its end lists each gap that it filled so, with the board.
- **It needs a look or a behavior that no board gives.** That piece waits: the working session opens an issue for the owner that says what is missing, and builds the rest of the area.
