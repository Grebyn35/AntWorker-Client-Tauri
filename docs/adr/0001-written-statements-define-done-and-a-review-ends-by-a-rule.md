# ADR-0001: Written statements define done, and a review ends by a rule

## Context

The client is a template: products start from a copy of it and diverge, so a flaw that is found after several products exist is fixed once in each. It has to be finished to a standard, and the standard has to be one that a second reader reaches the same answer by.

The client that came before this one had no written definition of done. Each evaluation of it judged the code by a standard of its own, a fix in one place made another place look unfinished, and the evaluations never converged. Its code ended up inconsistent, and its documents can't be trusted to say what the code does.

The alternatives were:
- reviews that ask a reviewer what could be better, which have no end, since a reviewer can always name something;
- a share of the code's lines that tests run as the measure of the tests, which says how much code ran and not which guarantees are proven.

## Decision

What the client guarantees is written before it is built, and a piece of it is done when what is written about it holds:

- **Rules and behaviors have IDs.** A rule every area follows is in `docs/standards/`, and what an area guarantees is a behavior in its spec, in `docs/spec/`. Each has an ID, and a statement that a reviewer answers yes or no.
- **A test's name starts with the ID of what it proves,** in the form that DOC-09 gives, and each behavior has such a test.
- **A finding cites a statement.** A review checks a change against what is written: the rules, the specs, and the other documents of the set. A finding that cites no statement of theirs is a proposal, which is decided as "Changing a rule" in the [standards README](../standards/README.md#changing-a-rule) says.
- **A review ends by a rule.** It runs in passes of two independent reviewers, and stops at the first of a pass without `must-fix` findings, a pass whose `must-fix` findings are more regressions than defects that were there before, and its sixth pass ([When the review stops](../standards/README.md#when-the-review-stops)). Each part is reviewed once it is built, and no review's scope is the whole codebase: a defect that is found outside a review is fixed as a defect, with a test wherever a test can show it.
- **Each fact has one home,** in a closed set of documents that describe the client as it is (DOC-01, DOC-05, DOC-07).
- **The repository's owner decides what the client guarantees,** and the developer who makes a change decides the rest, with the reason in the commit message.
- **What is left to do is in the repository's issues,** and the client is built in the steps of [the plan](../plan.md). A working session takes one step, or one area of the step that builds the areas one at a time, and ends by writing what it learned into its home.

## Consequences

- A reviewer's preference changes nothing until it is a rule.
- A behavior is written, with its test, before or with the code that meets it, so the specs say only what is proven.
- A review costs at most six passes, and what it leaves is fixed, decided, proven or deferred, each in writing.
- Until the plan's third step builds the checks, a reviewer checks every rule by reading, so each rule's `Check` line reads `review`. That step builds the checks of the documents and of the map from behaviors to tests, and the rules that a check then holds name it.

## Status

Proposed.
