# ADR-0069: A copy in the tests is four equal statements in a row, which a check finds, and any test may prove a part of a behavior, which a mutant shows

## Context

The seven reviews of the fifth step, from #49 to #82, each ran six passes and made 1,444 findings, of which 825 were `must-fix`. Of those 825, 546 cited a `TEST` rule: 275 TEST-01, that the tests of a behavior prove each part of its statement, 188 TEST-07, that no test copies another's setup, and 83 one of TEST-04 to TEST-06. In the passes from the fourth on, TEST-01 and TEST-07 made 151 of the 238 `must-fix` findings, and each review had groups that its stopping rule ended with `must-fix` findings left. The seventh step builds eight more areas, each with its review.

Both rules left their measure to the reader. TEST-07 gave a copy no size. The reviewers read three equal statements as one, and a line written by hand where a function of the support would give it, and each function that a fix added made the tests beside it into the next pass's copies. TEST-01 counted a part as proven only by a test whose name starts with the behavior's own prefix, so a part that a test of the behavior beside it proved was a finding, whose fix was a second test of the same steps. It also set no bound on two parts at once, such as each order of three reads and a search.

ADR-0058 has the code of an area probed by mutation testing before its review, and each mutant that no test fails on answered, where a statement names the part, by a test of that behavior's prefix. It decided that no check reads the tests for copies, and that a working session which adds to the window tests' support has each test that does the same by hand use it: a detector that compares tokens found 385 copies of 30 tokens and 3 lines in the window's code and tests, more than anyone reads. A comparison of whole statements, of the blocks of the tests alone, finds less. On 2026-12-25, at 39f07c8, 117 runs of three equal statements in a row stood in two blocks of the four suites' code, which hold 1,122 window tests, 462 shell tests, 65 app tests with those of the support, and 535 tests of the checks, and 11 runs of four. The runs of three are mostly what any test holds, such as a drawing, a press and a read. Those of four are setups, or the whole of two tests that differ in one line.

ADR-0016 has each state of a screen that a window test draws pass the automated accessibility check, and each test asked for the check itself, in 180 places. Eleven findings of the reviews named states whose tests asked for none.

ADR-0018 has a behavior proven at the first of three levels that holds everything that its statement names, and says nothing of a part that a test of another level proves on its way. The checks' own tests are at none of the three. In the first two passes of the review of this decision, 16 of the 27 findings on the checks named a change of a check's code that none of its tests failed on, most of a part of its comment and none of a file in the repository that the check read wrong.

## Decision

- **A copy is four equal statements in a row in two blocks of the tests' code** (TEST-07). `check-copies`, one of the checks of `just check-repository`, finds them, as far as its comment says what it reads, and no review looks for one. Fewer equal statements are no copy, and neither is a line that a function of the support would give. This takes the place of ADR-0058's two points of copies: that no check reads the tests for them, and what a working session does that adds to the window tests' support.
- **A part of a behavior is proven where a test fails on a change of the code that breaks the part** (TEST-01), whichever behavior's prefix the test's name starts with, and at whichever level it stands. ADR-0018's level stays the one at which a behavior's own test is written (TEST-02). Each behavior keeps at least one test of its own prefix (DOC-09), so the map from the behaviors to the tests stands. So the test that answers a mutant of ADR-0058's probe may be of any behavior whose statement names the part.
- **A finding that no test proves a part of a behavior names such a change, a mutant, that no test fails on,** and whoever verifies the finding makes it. The rule asks for no test of two parts at once that the statement doesn't name together.
- **The window tests' support runs the accessibility check as each test ends,** on what the page holds then (UI-11), and a test may ask for the check in a state that it passes through. This takes the place of ADR-0016's point that each state which a window test draws passes the check.
- **A check of the repository is reviewed by what it passes and what it fails.** Its tests hold a case that breaks its rule and one that follows it, and a finding against it names what breaks the rule and passes, or what follows the rule and fails. A change of the check's code that no test fails on is no finding.

The other designs:

- **Three equal statements.** The check would list 117 runs, and their fixes would put a drawing, a press and a read into functions that a reader has to look up.
- **No rule of copies at all.** The setups of ten statements that the first passes found would come back with each area.
- **A detector of copied code from outside, such as jscpd.** It compares tokens, and ADR-0058 has what it finds at each size.
- **TEST-01 as it was, with more passes.** Six passes of two reviewers left it the most frequent finding of the last pass too.
- **The mutation probe in place of TEST-01's review.** The probe makes the changes that a tool can make. A state that no test draws, or an order that no test brings about, is found by reading the statement.

## Consequences

- A reviewer reads the tests for what no test proves, and shows it by the change of the code. The conformance review's skill and the reviewer's prompt say so.
- A test may be named for one behavior and prove a part of another. Who searches for the tests of a part reads the test that fails, and not its name alone.
- The support of the window tests grows by what several tests need, and not by every line that two of them share.
- A step that is copied and changed in one value passes the check. Such a pair says its difference where it stands.

## Status

Accepted.
