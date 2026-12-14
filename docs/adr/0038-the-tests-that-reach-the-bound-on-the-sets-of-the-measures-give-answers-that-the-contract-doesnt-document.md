# ADR-0038: The tests that reach the bound on the sets of the measures give answers that the contract doesn't document

## Context

ADR-0018 decided that each answer that a test gives the client's code in an API's place is one that the copy of the contract documents, but in a test that proves what the client does with an answer that the contract doesn't document, which says so (TEST-04). This decision changes that point, and leaves the rest of ADR-0018 standing.

The shell holds the measures of 1,024 sets of the values of their attributes at most, and drops a measure of another set (SHELL-046), which the line `telemetry.dropped` counts (SHELL-050). A measure is of a try, and its set is the request's method, the operation's path, the answer's status, and how the try failed (SHELL-047, SHELL-052). TEST-01 asks for a test at the number and one just past it: measures of 1,024 sets, and of 1,025. The shell holds them only while it keeps a session's tokens (SHELL-046), so each try of such a test carries the access token, where the operation takes one.

The copy, the AntWorker API's of its release `v0.1.0-rc.14`, documents 1,312 sets of an operation, a status and a refusal's code for the 86 operations whose tries are spans. A script over the copy counted 706 of them that end a try with no further step of the shell's: no other try (SHELL-036), no refresh and no request sent again (SHELL-044), and nothing told to `startup` (SHELL-055). A `timeout` and a `connection_error` of each operation make 172 more, 878 in all. A test of 1,025 sets from what the copy documents would also refresh the session's tokens or end them, pass the waits between the tries of the refusals that fail on their way, and build, for each operation whose body the copy requires, a body that the copy takes.

The alternatives were:

- **Answers that the copy documents alone:** tests of more than 1,025 requests across the 86 operations, most of whose steps prove what other behaviors' tests prove, and whose support builds a body for each operation.
- **Answers that the copy doesn't document, for this bound:** reads of three operations, each answered with a status of its own and a body that the copy doesn't document, so that each is a set of its own, and ends with a failure of the kind `undocumented` (SHELL-023).

## Decision

**A test that brings the shell to SHELL-046's bound on the sets of the measures, or past it, gives answers that the copy doesn't document,** and says so. TEST-04 names it as its second exception. This decision supersedes none: ADR-0018 stands but for that point.

## Consequences

- TEST-04 has two exceptions, and each test of either says so.
- Each try of a test that reaches the bound on the sets is a span and a line of the log (SHELL-026, SHELL-047), so such a test passes the bounds of the spans and of the lines too, with the same answers. A test that brings the shell to the bound of the lines or of the spans, and not to that of the sets, gives what the copy documents.

## Status

Proposed.
