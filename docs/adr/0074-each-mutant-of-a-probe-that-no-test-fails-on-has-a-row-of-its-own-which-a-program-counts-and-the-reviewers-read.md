# ADR-0074: Each mutant of a probe that no test fails on has a row of its own, which a program counts and the reviewers read

## Context

A probe by mutation testing lists the mutants that no test fails on (ADR-0058, ADR-0071, ADR-0072). ADR-0058 has the commit that resolves them say of those that no outcome can show why that is, by kind. ADR-0071 has the commit that acts on the probe after a review's last pass give those reasons too, as ADR-0058 has it, and it has each piece of code whose loss would be a defect get its test, or a comment that says what it is for (DOC-03).

The probe before the review of `your_files`, on 2026-12-27, read that area, `file_list` and `workspace_files`, which were built or changed with it, and `src/main.ts`. It made 939 mutants, of which no test failed on 62. 2 of the 62 got a test. The commit that resolved them, 923ae2a, says in one sentence that no outcome shows the other 60, and gives the reasons by kind, such as guards that the types ask for. Asked one by one whether the app would have a defect with them, the answer is yes of 6 of the 60 (d6facd9). One is of a page of a kind that the template doesn't have, and a doc comment says what its code is for. The other 5 are of code that runs as its page goes or once it has gone, such as when an upload is answered after the person left. Two of the 5 fail a test that was then written, and three end the run of the tests with an error that nothing catches.

The code of the 5 stood in `workspace_files` until `file_list` took it. The two probes of `workspace_files` before that, 15a02b2 and c13c88e, gave the same reasons by kind, and its review, #99, didn't find the 5 either. The reasons by kind read like an answer to a question that had been asked of no single mutant, and nothing showed that it hadn't.

The rows that d6facd9 then gave the 62 name each mutant by the line and the column where it starts, and 8 of them share 3 such places. So a reader who doubts one of those can't tell which change it is of.

## Decision

- **Each mutant of a probe that no test fails on has a row of its own,** in the message of a commit that acts on the probe, whether the probe is the one before a review's first pass or the one after its last. So has a mutant that a tool couldn't settle and that is made by hand, such as one under which the test runner stopped. This takes the place of ADR-0058's reasons by kind, which ADR-0071 has the probe after the last pass give too. A row says:
  - which mutant it is: the file, the line and the column where it starts, and what it changes into what;
  - whether the app would have a defect with it: `yes`, `no`, or `look`, for a mutant that changes how a screen looks alone (ADR-0006);
  - why, but of `look`, which is its own reason;
  - of `yes`, what shows the defect: a test, the run of the tests that ends with an error, or, where no test can show it, the comment or the code that says what the code is for (DOC-03).
- **A `no` of a guard says what could still call the code** once the page, the list or the session that it guards has gone. A guard is a condition on something that may be missing, or may have gone.
- **A program beside the `conformance-review` skill, `unanswered.ts`, holds the rows to the reports of the tools,** and prints each mutant that has none, or one that lacks a part. The first pass of the review waits until it prints none, and so does the end of the review, for the probe after its last pass. It reads the reports alone, so the tools and their settings stay out of the repository, as ADR-0058 has it.
- **The reviewers get the rows,** and try the mutants of those that they doubt. "Findings" in the standards README says when a wrong row shows a finding.

The skill says how for each. The rest of ADR-0058, of ADR-0071 and of ADR-0072 stands.

The other designs:

- **Rows with no program that counts them.** What went wrong was an answer that was missing and that nobody saw to be missing.
- **The program in `xtask`,** with tests of its own. It would be neither a check of the repository's files nor a step of a task that a person runs, which is what `xtask` holds, and each product would build it for the review's skill alone. Beside the skill it has no test, so a change of it is held by hand against a second program, which counts the same another way, over random rows and reports.
- **A comment in the code for each such mutant.** ADR-0071 has why not: most would say what the code shows.
- **The rows in the review's issue.** The reviewers make no request to GitHub, and the evidence behind a change stands in its commit's message (DOC-07).
- **A second reader of every row before the first pass.** The first pass is two readers, and what they read of the code is what a row speaks of.

## Consequences

- A probe takes longer to answer, by the reading of each mutant that is left by itself, and the message of its commit grows with them: d6facd9 has 62 rows.
- The program shows that an answer is missing, and not that one was given without thought. That is left to the reviewers, who read no row of the probe after the last pass, since no pass follows it.
- The reasons of the probes before this decision stay as their commits give them. #105 holds what is read again of them, one by one: their guards.

## Status

Proposed.
