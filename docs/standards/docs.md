# Documentation and comment rules (`DOC`)

## Current state only

### DOC-01 Docs and comments describe the client as it is
A document or a comment says nothing of the client that it doesn't do, but of what is not yet built: [the plan](../plan.md) says what each step builds, and until a part is built, what the architecture document and the rules say of it is its intended design. No document or comment records what changed, what something replaced, what an earlier version did, who asked for it, or when it was written. An edit rewrites the text it affects so that it reads as if it had always said that: it adds no "update", "note" or dated paragraph, and strikes nothing through. History has its homes in DOC-07: the commit messages, the architecture decision records (ADRs) and `CHANGELOG.md`.
- Why: history goes stale, readers need the current state, not the path to it, and an edited document must read as one description (ADR-0001).
- Check: `ci: check-repository`, as far as `xtask/src/check_docs.rs` says what it reads, and `review`.

### DOC-13 Docs describe only this codebase
Documents and comments describe only this codebase. Of what the client is built from, they may name what the contract holds, and what `design/` holds, a single board by its file in `design/export/`. They say nothing of how an API that serves the contract is built, or of any other client. An ADR is the exception, as DOC-10 says.
- Why: a fork's developers never saw any other codebase, and the client works with every API that serves the contract (ADR-0002).
- Check: `review`.

## The documentation set

### DOC-02 Doc comments state what and the contract
A doc comment on an item that other files use states what the item does and its contract: inputs, outputs, errors and invariants. It doesn't describe how the item is implemented. Each item that a crate of the workspace offers another crate has one, and so has each item that an area's index file offers (ARCH-10).
- Why: callers need the contract. The implementation can change without the comment going stale.
- Check: `lint`, for what a crate offers another crate, of which the compiler's `missing_docs` asks a doc comment, and `review`.

### DOC-03 Inline comments say only what the code can't show
An inline comment exists only where the reader needs something the code can't express, such as an invariant, a non-obvious constraint, or why the obvious approach is wrong. A comment that restates the code is deleted.

In the window's code and the shell's, a piece of code whose loss would be a defect that no test can show has a comment that says what it is for, beside it or in the doc comment of what holds it, unless the code says that itself, as the type `Zeroizing` says that memory is cleared. What gives a look alone needs none, and where a test can show the loss, the test stands in the comment's place.
- Why: every comment that restates code is a second copy that drifts out of date, and code that no test fails without looks like code that does nothing (ADR-0071). How a screen looks is the owner's to accept (ADR-0006).
- Check: `review`.

### DOC-04 No reviewer voice and no to-do markers
Comments don't appeal to authority ("industry standard", "best practice"), don't label fixes ("security fix"), and don't contain `TODO`, `FIXME` or `XXX`. Known work is tracked as an issue (DOC-07).
- Why: a comment explains the code. It doesn't argue for it or hold a backlog.
- Check: `ci: check-repository`, as far as `xtask/src/check_docs/closed.rs` says what it reads, and `review`.

### DOC-05 The documentation set is closed
These are the only documents:
- `README.md`: what the template is and holds, the first tasks on a machine, how a product starts, where each document is, the template's license, and what a suggested change gets.
- `CLAUDE.md`: the working rules for Claude Code.
- `SECURITY.md`: the disclosure policy.
- `CHANGELOG.md`: the release notes for forks.
- `docs/plan.md`: what the client is built from, the steps in which it is built and what each ends with, its areas, the systems it is built for, what the app does on the device, and what is done with the repository.
- `docs/architecture.md`: the design, including the glossary.
- `docs/coverage.md`: the coverage map, which holds the areas that a client of the contract has to decide, each read from a fixed list, and where each is decided.
- `docs/standards/`: these rules.
- `docs/spec/`: one file per area.
- `docs/adr/`: decision records.
- `docs/operations/`: the tasks and CI, releases, how an installed app updates, the threat model, and the map of the security bar's requirements (SEC-16).
- `docs/guides/`: starting a product from the template, and adding an area.
- `.claude/`: the Claude Code agent and skill definitions, including the conformance reviewer, with the program that the review's skill has a working session run (ADR-0074).
- `design/`: the design's export and the kit that its boards are built from, each as its tool wrote it, with the license texts of what the kit is made of, and `design/README.md`, which says what each is, what the export lacks, and which license covers which part (ADR-0011).

[The plan](../plan.md) says which step writes each of these that the repository doesn't hold yet. The files of `design/export/`, `design/kit/` and `design/licenses/` are a reference and others' texts, which the other rules of this file don't bind, and so are the license texts that the installers carry (CODE-12). The copy of the contract, the list of what the client leaves unused of it (ADR-0002), the list of the advisories that don't touch the app (SEC-12), and the list of the files that the `.AppImage` may carry but the app's own (CODE-11) are data that a check reads and no documents, and these rules don't bind them either. A new kind of document needs a rule change.
- Why: every fact has one home, so nothing is duplicated and nothing drifts (ADR-0001).
- Check: `ci: check-repository`, as far as `xtask/src/check_docs/closed.rs` says what it reads, and `review`.

### DOC-06 Docs are written for a developer new to the codebase
Each technical term is defined in the glossary or in the sentence where a document first uses it. An acronym is spelled out where a document first uses it: it stands in parentheses right after the words it abbreviates, as in "architecture decision records (ADRs)", or those words stand in parentheses right after it. The [glossary](../architecture.md#glossary) lists the exceptions, each of which a document uses: the acronyms that a developer is assumed to know, and the names that are written in capitals, such as MIT in a license's. An ID, such as `DOC-07` or `ADR-0002`, and a file's name, such as `README.md`, use no acronym. The same term is used throughout.
- Why: the reader is often someone who forked the template yesterday.
- Check: `ci: check-repository`, as far as `xtask/src/check_docs.rs` says what it reads, and `review`.

### DOC-07 A fact lives in one place
Each kind of fact has one home, listed below. A fact is written in its home as soon as it is known, and every other mention links to it or cites its ID instead of restating it. The README says in a line what each document is for, beside the link to it.

| Fact | Home |
|---|---|
| A rule every area follows | its rule in `docs/standards/` |
| What an area guarantees | a behavior in the area's spec |
| How an area meets its behaviors | the Design section of the area's spec |
| What a board draws of an area that no window test can see, such as where a part stands, how it scrolls or how it moves | the Design section of the area's spec, which review checks |
| What a run showed of a system, of Tauri or of a library, on which a design stands | the Design section of the spec that it concerns, or the Context of an ADR, as what holds on the system that it was seen on |
| A question only building can settle | the Open design questions of the spec it concerns, or an issue where it concerns no spec |
| The steps in which the client is built, and what each ends with | `docs/plan.md` |
| What the client is built from, which areas it has, and the systems it is built for | `docs/plan.md` |
| What is done with the repository | a task of the `justfile`, with its section in `docs/operations/` or `docs/guides/`, and its line of `docs/plan.md` until it is built (OPS-01) |
| What the app does on the device | a behavior of an area's spec, and its line of `docs/plan.md` until a spec states it |
| Which area an operation or a frame of the contract belongs to | the area's row in `docs/plan.md`, and the Contract section of the area's spec from the change that DOC-14 names |
| What the client leaves unused of the contract, each with its reason | the list that the check of the contract's coverage reads (ADR-0002) |
| Which advisory doesn't touch the app, each with its reason | the list that the check of the advisories reads (SEC-12) |
| Which files the `.AppImage` may carry but the app's own, each by the package or the tool that it is of | the list that the test of the `.AppImage`'s files reads (CODE-11) |
| The name of each span and of each metric that the app records, with a metric's kind, its unit and its attributes | the one list of them in `src-tauri/src/shell/` (CODE-22) |
| How the parts fit together, and what a term means | `docs/architecture.md` |
| Which areas a client of the contract has to decide, and where each is decided | `docs/coverage.md` |
| A decision between valid designs | what it settles goes into the rules, the architecture, the specs and the plan it settles, and its record into an ADR (DOC-10) |
| Why a change was made, and the evidence behind it | the commit message, and the description of the pull request that brings it |
| What a release changes, and what a fork ports from it | `CHANGELOG.md` (DOC-11) |
| A rule of how a working session works | `CLAUDE.md` |
| How to operate the project: a machine's setup, the tasks, CI, releases and updates | `docs/operations/` |
| The threats to the client, and what the client does about each requirement of the security bar | the threat model and the map in `docs/operations/` (SEC-16) |
| How a developer carries out a piece of work, such as starting a product or adding an area | `docs/guides/` |
| How a working session carries out a review or a handoff, and what a reviewer is given, checks and reports | the skills and the agent in `.claude/` |
| The template's license, and what a suggested change gets | `README.md` |
| How a vulnerability is reported | `SECURITY.md` |
| What `design/` holds, and which license covers which part of it | `design/README.md` |
| What an item that other files use does | its doc comment (DOC-02) |
| What the code can't show | an inline comment, or, of code whose loss no test can show, the doc comment of what holds it (DOC-03) |
| Known work, built code that doesn't follow a rule yet, a proposal that waits, and the state of a decision that is open | an issue |
| A review while it runs: its scope, and each pass's counts and outcome | the review's issue ([Reviews](README.md#reviews)) |
| The owner's yes to how what a step or an area built looks | the issue of that step or area (ADR-0006) |
| A number a tool computes, such as how many tests prove behaviors | no document: the tool reports it. An ADR may record what such a number was when its decision was made (DOC-10) |

- Why: a fact written in two places drifts apart, and a reader can't tell which copy is true. A fact written anywhere but its home is missed by whoever reads the home (ADR-0001).
- Check: `review`.

### DOC-08 Documents keep their format
- A spec has the sections that the [spec README](../spec/README.md#sections) lists, in that order, and no others, and none of them is empty: one with nothing in it reads "None.".
- Every table of behaviors has the columns `ID`, `Behavior`, `Rules` and `Test prefix`. A behavior's ID starts with its area's name in capitals, and its test prefix is the ID in lowercase, with `_` in place of `-` and after the number, such as `members_005_` for `MEMBERS-005`.
- A spec's retired IDs are named in one line at the top of its Behaviors, `ID 009 is retired.` or `IDs 014 and 015 are retired.`, which no behavior of the spec takes, and every number from 001 to the highest that the spec names is a behavior's or retired ([spec README](../spec/README.md#ids)).
- The spec README's index links every spec.
- A rule follows the format in the [standards README](README.md#rule-format): a heading with its ID and its name, the statement, a `Why` line, and a `Check` line that starts with one of the kinds of check the README lists. Its ID starts with the prefix the README gives its file.
- Every table of a document, a run of lines whose first character other than whitespace is `|`, has a delimiter row under its header, and a blank line after it unless it ends the document. Every row, the delimiter row among them, has as many cells as the header: a `|` ends each line of the table, and a `|` that follows a `\` belongs to its cell. Outside the specs and the changelog, a table has a row under its delimiter row, and a heading has a line under it that is neither blank nor a heading, before the next heading of its level or a higher one.
- Why: every document of a kind reads the same way, and an edit that changes a document's shape fails CI instead of waiting for a reader to notice (ADR-0001).
- Check: `ci: check-repository`, as far as `xtask/src/check_docs.rs` says what it reads, and `review`.

### DOC-15 Sentences, paragraphs and cells are bounded
A sentence of a document holds at most 100 words, a paragraph, a heading or an item of a list at most 300, and a cell of a table at most 200. What counts as a word, as a sentence and as each of those blocks is what the doc comment of `xtask/src/check_docs/words.rs` says.
- Why: a reviewer answers a statement one guarantee at a time, and a reader new to the codebase holds only so much of a sentence. A bound that a check holds every document to has each place over it split, where a reader's taste would choose some.
- Check: `ci: check-repository`, as far as `xtask/src/check_docs.rs` says what it reads.

## Specs, ADRs and the changelog

### DOC-09 Every spec behavior has an ID and a test
Each behavior in `docs/spec/<area>.md` has an ID (for example `MEMBERS-005`), a statement, and at least one test whose name starts with the behavior's test prefix (DOC-08). Every test's name starts with the test prefix of a behavior that exists, or with a rule's ID in that form, such as `doc_12_`, where the test proves a rule. A rule whose `Check` line names `test` has a test whose name starts with its ID in that form. A test whose name starts with the ID of a rule whose `Check` line names no `test` is a test of the checks, in `xtask/`, and that line names a task of CI.
- Why: the spec, the tests and the review findings all refer to the same IDs, so what each test is for is read from its name, and a reviewer's sense of what is missing measures nothing (ADR-0001).
- Check: `ci: check-repository`, as far as `xtask/src/check_tests.rs` says what it reads, and `review`.

### DOC-14 A spec covers what its area is built from
[The plan](../plan.md#the-steps) gives each area but `components`, `file_list` and `entry_list` an issue of its own in its seventh step, under which the area is built whole, and builds `file_list` under that of `your_files`, and `entry_list` under that of `workspaces`. The review of that issue holds the area's spec to this:

- It has a behavior for each operation and each frame that the plan's row gave the area, and for each answer that the contract documents for those operations. One behavior may cover several answers that the app treats alike, and says which. Three things are excepted. An operation or a frame that the list of what the client leaves unused names has no behavior (ADR-0002). What UI-06 gives another area to answer of a general refusal has its behaviors in that area's spec, once for all the requests that UI-06 gives it. A refusal of one of UI-06's two kinds that come on several areas has a behavior only for what the area does beside the answer that UI-06 gives the kind. The spec of `startup`, whose area holds the stream, also has one for a frame that the copy of the contract lists and that doesn't parse (SEC-09, ADR-0026).
- It has a behavior for each state that a board draws of the area. Of the states that a board draws of another area, or of no one area, it has a behavior only for what was built from them to fill a gap ([A gap in the design](README.md#a-gap-in-the-design)).
- It states, as behaviors, what each row of the table of [the foundation](../architecture.md#the-foundation) that names the area's spec gives it, but what no window test can see, which its Design states (DOC-07). A state that a board draws of such a part, such as an upload under way in `App-06-Files-states.dc.html`, is drawn of the area whose spec the row names.
- Where a screen depends on a feature of the API's capabilities, the spec has a behavior for what the screen shows while the feature is off, beside those for what it shows while it is on (ADR-0010).
- The words that a board gives a screen are the screen's words, but for the made-up data that a board shows, such as a person's name: a behavior that shows them is proven by a test that reads them. An apostrophe is written `'`, however a board draws it.

Before that review, a spec covers what is built of its area. An operation or a frame stands in [the plan's row](../plan.md#the-areas) of its area until a behavior of that area's spec names it, or the list of what the client leaves unused does. The change that brings that behavior moves it from the row to that spec's Contract section, whose row of it lists the behaviors of the spec that name it in code font, and the change that leaves it unused moves it to the list (ADR-0002). A behavior of another area that uses the operation or the frame names it, and moves nothing.
- Why: what a reviewer checks of a screen is what the contract and its boards give it, which a second reader can count, and how it looks is the owner's to accept (ADR-0006).
- Check: `ci: check-repository`, as far as `xtask/src/check_contract.rs` says what it reads, and `review`.

### DOC-10 ADRs are immutable once accepted
An ADR records one decision between valid designs, which may settle several points that were decided together: why it was needed, what was decided, and what follows from it. `ADR-NNNN` is the file `docs/adr/NNNN-<slug>.md`, whose first line is `# ADR-NNNN: ` and its title, and whose sections are Context, Decision, Consequences and Status, in that order. A new decision takes the number after the highest that an ADR has, and documents and comments cite it by its ID, `ADR-` and that number's four digits. An ADR may say what held before its decision, and what the decision was made from, such as a measurement or another system that was read for it, which DOC-01 and DOC-13 keep out of every other document.

Its status reads `Proposed.` while its text is reviewed, which is when it is corrected as any document is, then `Accepted.`, or, once a later ADR that replaces it is accepted, `Superseded by ADR-NNNN.`, with that ADR's number. Once accepted, only its status changes, and only from `Accepted.` to superseded, and the ADR is neither deleted nor renamed. It then records what held when it was accepted, so the other rules of this file bind it no more: the IDs and links that it cites may have gone since.
- Why: the decision record stays a true record of what was decided and why. Its status is in its file, so a repository made from the template, which holds none of its history, reads the same records as accepted as the template does.
- Check: `ci: check-repository`, as far as `xtask/src/check_docs/adrs.rs` says what it reads, and `review`.

### DOC-11 The changelog serves forks
`CHANGELOG.md` follows the Keep a Changelog format. Each final release has a section, whose upgrade notes tell a fork what to port, and in which security fixes are marked. A change that a person who uses the app, or a fork that ports it, would notice adds its line to the changelog's `Unreleased` in the same change, and what a prerelease holds stays there until the final release of its number.
- Why: forks diverge, and porting by hand is how they receive fixes.
- Check: `review`.

### DOC-12 Links and IDs resolve
Every link in the docs resolves, to one heading where it names an anchor. Every rule ID, behavior ID or ADR ID that a document or a comment cites exists, and so does the ID whose test prefix a comment cites, or a test's name starts with (DOC-09). In a document, an ID or a test prefix in code font is an example of a format, as this file gives `MEMBERS-005` and `members_005_`, and cites nothing. A board that a document names by its file is a file of `design/export/`, for as long as the repository holds that directory (ADR-0012). A file of code that a document or a comment names in code font, by its path or by its name, is a file of the repository. Each task of CI that a rule's `Check` line names, as `ci: <task>`, or as `lint`, which `just lint` runs, has a row in the table of [the checks](../operations/ci.md#the-checks), which lists each rule whose `Check` line names the task, and no other. A doc comment's link to an item of the shell's code, or of the checks', resolves. An accepted ADR is exempt, as DOC-10 says.
- Why: a broken reference is a silent lie.
- Check: `ci: check-repository`, as far as `xtask/src/check_docs.rs` says what it reads, `ci: check-doc-links`, and `review`.
  - `ci: check-doc-links`: the links of the doc comments in the documentation that rustdoc builds of the workspace's crates, private items included, which holds no item that is compiled for the tests alone.
