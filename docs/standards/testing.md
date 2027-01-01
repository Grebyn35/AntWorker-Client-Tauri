# Testing rules (`TEST`)

A test exists to prove a behavior of an area's spec, or a rule of these standards (DOC-09). The map of those IDs to the tests says which behaviors have a test, and no share of the code's lines measures what is proven (ADR-0001).

## What a test proves

### TEST-01 The tests prove every part of a behavior's statement
For each part of a behavior's statement, a test fails where the code breaks that part. It brings about what the part names, reads the outcome, and fails on another outcome. At least one test of a behavior starts with its test prefix (DOC-09), and any other test, of whichever behavior and level, may prove a part of it. For a part of one of these kinds, the tests have this form:

| The part names | The tests |
|---|---|
| A state of a screen | One brings the screen into the state, and reads what the statement says that it shows |
| Words that a person reads | One reads those words on the screen |
| An answer of the API, or a frame | One in which the stand-in gives that answer or sends that frame (TEST-04) |
| A condition, such as a feature that is on or a permission that is held | One on each side of it, and where it joins several conditions, one on each side of each |
| A number, such as 4 seconds, 100 characters or six boxes | One at the number and one just past it, or one that moves the clock by it |
| Every one of a kind, such as each row of a list | One that holds two of the kind |
| An order, or which of two sources is read | One in which the other order, or the other source, would show |
| Something that the app does not do, such as a request that it does not send | One that fails if it did, which reads once what follows in the same work has come, or, where nothing marks that, after a turn of the event loop |
| Where a part stands, such as under a button | One that reads the order of the two in the page |
| A key, or where focus is | One that presses the key, and reads where focus is, which was elsewhere before |

The list is closed: a review asks no other form of a test. It asks for no test of two parts at once, such as one request during another, but where the statement names the two together, of no example that a statement gives after "such as", and of no part that a statement takes from a rule or another behavior by citing it, which the cited statement's own tests prove.

The tests of a check in `xtask/` prove the rule that it holds, by a case that breaks the rule and one that follows it. A finding against a check names what breaks the rule and passes, or what follows the rule and fails, and no change of the check's own code.
- Why: whether a part is proven is shown by a change of the code that breaks it, and not by the name of the test that fails or by a reviewer's sense of what is missing (ADR-0001, ADR-0018, ADR-0069).
- Check: `review`.

## Levels

### TEST-02 Three levels, each with what is real in it
| Level | What is real | What it proves |
|---|---|---|
| Shell test | The shell's code, with no window | What the shell does by itself: a request and its tries, the session, the stream, a duty on the device |
| Window test | The window's code, drawn as a page | What a screen shows and does: its states, its words, its keys and its focus |
| App test | The built app, in a development build, or in the check of a release's installer the release's own (OPS-03), with its shell and its window | What takes both halves: what passes between them, the window's limits, and a flow from a screen to the API and back |

A behavior's own test is at the first of these levels that holds everything that its statement names. A part that a test of another level proves on its way needs none beside it (TEST-01).

The shell tests that change what the person at the machine has, such as what they copied last, are marked `#[ignore]`, and `just device-test` runs them, on Linux in a desktop session of their own (ADR-0059).
- Why: each behavior is proven where it is cheapest to prove for real, and the levels above stay few (ADR-0018).
- Check: `review`.

### TEST-03 A test stands in only for what is outside the code under test
A test replaces nothing of the code that its level names as real. What stands in is outside that code:

- an API, for which the stand-in API answers on a loopback address (TEST-04);
- the shell, in a window test, for which a stand-in answers the bridge's commands and sends its messages;
- the window, in a shell test, in whose place the test sends the shell its commands and takes its messages;
- the device: what the shell reaches of the system, such as its store of secrets, its browser, its file picker, its save panel and its clipboard. A shell test of what the system does with the shell's call, or of what the shell reads of the system, asks the system itself (ADR-0059);
- a provider, for which a stand-in answers on a loopback address;
- the place that serves updates, for which a test serves its own, signed with a key of its own (ADR-0009);
- in a window test, what a webview gives the page and the page of the test lacks, such as `ResizeObserver`, the address of a `Blob`, the setting of the system's theme and the window's width, which the support in `tests/window/` and the test give it.
- Why: a test that replaces the code under test proves the replacement (ADR-0018).
- Check: `review`.

### TEST-04 What a test gives as an API's answer is what the copy of the contract documents
An answer or a frame that a test gives the client's code in an API's place, from the stand-in API or from the stand-in for the shell, is checked against the copy of the contract: its status and its body are ones that the copy documents for the operation, and a frame is one of its event catalog. A page of the person's workspaces, of their own files, invitations or sessions, or of a workspace's members, files or invitations, that the stand-in for the shell gives is one that the request which it answers can get. A request that the code under test sends the stand-in API is checked the same way, and one that the copy doesn't take fails the test. The requests of the window's code are held to the copy by their types (ARCH-04). The exceptions are a test that proves what the client does with an answer that the contract doesn't document, and a test that brings the shell to SHELL-046's bound on the sets of the values of its measures' attributes, or past it, whose sets the answers that the copy documents make only with further steps of the shell's, such as a refresh of the tokens or a wait between two tries (ADR-0038). Each says so, in its name or in a comment beside the answer, of a header of the answer as of its status and its body.
- Why: the client is built against the contract alone, so its tests may assume of an API only what the contract says (ADR-0002, ADR-0018).
- Check: `test`, and `review`.
  - `test`: that the stand-in API, in `tests/support/src/api/`, refuses a value that breaks the `pattern`, the `minItems`, the `maxItems`, the `propertyNames` or the `format` of its schema, and a schema that holds a keyword, a `format` or a `pattern` that it doesn't read, as `conforms` in `copy.rs` says, and that it reads each `pattern` and each `format` of the copy. The tests show, too, that it refuses a request's header as `headers` in `request.rs` says, and the bytes of a connection of which `read` there reads no whole request, and takes a connection that ends before its first byte for no request, as `answer` in `api/answer.rs` says, and that a problem of `Reply::problem` and each frame of the stream's own give the trace ID of the request that they answer, as `TRACE_ID` in `trace.rs` says.
  - `test`: that the stand-in for the shell, in `tests/window/`, refuses the same of a value and of a schema, as `conforms` in `contract.ts` and `checkFormat` and `pattern` in `formats.ts` say, and a failure of the kind `answered` whose code the copy documents for no refusal of the operation, as `checkAnswered` in `contract.ts` says. It refuses a refusal's `retry_after` where the copy documents no `Retry-After` of that answer of the operation, or one that is no whole number of seconds, 0 or more, and its `errors` that the copy's schema of a field error, less its `message`, doesn't describe, as `checkRefusal` in `contract.ts` says. It refuses an `etag` of a success where the copy documents no `ETag` of that answer of the operation, as `checkEtag` in `contract.ts` says. It refuses an answer of the command `picture`, bytes or a failure that is an object, of a path that `pictureOperation` in `picture_answers.ts` reads as the path of neither `GET /v1/public/avatars/{avatar_id}` nor `GET /v1/public/workspace-pictures/{picture_id}`, and a refusal of it that `checkRefusal` refuses for that operation, as `checkPicture` there says. It refuses a page of the person's workspaces, of their own files, invitations or sessions, or of a workspace's members, files or invitations, that the request which it answers can't get, by its `limit`, its `search`, its `role`, its `cursor`, the workspace of its path or the order of the list, as `pageAsked` in `reply_checks.ts` says.

## How tests are written

### TEST-05 Tests are deterministic
A test passes or fails by the code under test alone. It never waits for a length of time: it waits for what it expects, within a bound, and where the code under test counts time, the test moves the clock that the code reads, but in an app test, whose clocks are the system's and the webview's own (TEST-03): that waits for what the time brings, within a bound past it. It reaches no address but a loopback one, but in the check of a release's installer (OPS-03), whose app is the release's own, and asks the place that serves the updates that it was built for. It depends on no other test, and on no order among them: the window tests of a file run in a random order, whose seed the run prints.

A window test may let a turn of the event loop pass before it reads that nothing happened, as `settled` in `tests/window/draw.ts` does, which is no wait for a length of time. A program that a test runs has a bound too, as `tests/support/src/program.rs` gives one.

A test keeps what it writes, such as a store of secrets or a file, apart from every other test's, but for what an app which a test runs keeps in the one place that the system gives the app's identifier: the log file on macOS and on Windows (SHELL-006), and on Windows the device store and the secrets too. On Linux, the support of the app tests names to the app a session bus that isn't there, or one of the test's own that holds a desktop's portal and starts no service, so that the app reaches no store of secrets, the one of the person at the machine among them. Each test that reads the log file removes it before its app starts, the support of the app tests removes the device store and the secrets before each test's app starts and after it, and the app tests run one at a time. The tests of `just device-test` share the system's one clipboard, so they run one at a time too, and each puts there what it reads. A test that fails in some runs and passes in others counts as failing, and no task and no job of CI runs a failed test again.

`clippy.toml` bans the reads of a clock and the waits for a length of time that it lists (CODE-20). In the Rust code of the tests, one function calls them, under an `#[expect]`: the wait of `tests/support/`, which looks for what a test expects until a bound has passed.

A shell test holds one app at a time. The support of the shell tests, in `src-tauri/tests/support/`, starts the app of a test that panics on purpose once no other test's app runs, and starts no other app while that test waits or runs, so a second app of a test could wait for its first to end, behind such a test. The support refuses a start of an app, by `start`, `start_alone` or `build_with_updater`, on a thread that holds what one of them gave and hasn't dropped it, with the panic `a test holds one app at a time: it drops its app before it starts another`.
- Why: a test that fails without a defect teaches people to run it again.
- Check: `lint`, for the calls that `clippy.toml` bans, `test`, and `review`.
  - `test`: that the support of the shell tests refuses `start` on a thread that holds what `start_alone` gave, with the panic that this rule names, and takes it once the thread has dropped that.

### TEST-06 A test reads what a person, or the API, would meet
A window test finds what it reads and what it presses as a person does, by its role and its words. What has neither, such as a still bar (UI-08), an icon, a picture or the element that holds a row, it finds by what the code draws for the person: its element, or a class or an attribute that gives it its look or its state, as the components' `Skeleton` gives a bar `skeleton`. No class, attribute or name is put into the code for a test.

A shell test reads what the shell sent or wrote to what is outside it: the stand-in API, what takes the window's place, what stands in for the device, such as the store of secrets, and a file or the standard output that the shell wrote to. No test reads a value that is private to the code, but for what a function gives back in one of three cases:

- a side of a condition of the build's profile that a test's build can't reach, such as of `debug_assertions` or of the `PROFILE` that Cargo gives the build script: the test calls the function that the code gives the condition, with each side, as `src-tauri/tests/shell/address.rs` does (SHELL-020);
- what the build script makes of the repository's files for the shell's code: the test calls the function that makes it, as `src-tauri/tests/shell/canvas.rs` does (SHELL-107);
- what the system does with the shell's call, or what the shell reads of the system (TEST-03): the test reads what `SystemDevice` gives back, where no program of the system reads it.

A test is laid out as arrange, act, assert, and its name says the one behavior, or the one rule, that it is for (DOC-09). It may act again, and assert after each act, where the statement names what comes after something, and go through the cases of one part in turn. What it reads or presses of another behavior on its way, such as a message that it waits for or the premise that it arranged, is part of its arrangement.
- Why: a test that reads internals breaks when the code is rearranged, and passes when the screen is wrong. A test that fails then points at one behavior.
- Check: `review`.

### TEST-07 The tests hold no copy of each other's steps
No two blocks of the tests' code, such as the bodies of two tests, hold the same four statements in a row: a function that both call holds them, in the file where both stand, or else in the support of their level ([Tests](../architecture.md#tests)). Fewer equal statements are no copy, and neither is a line that a function of the support would give.
- Why: a copied setup drifts from its original, and a fix to one copy misses the others. A bound that a check holds ends the search for smaller ones, which a test reads better with than without (ADR-0069).
- Check: `ci: check-repository`, as far as `xtask/src/check_copies.rs` says what it reads, for the statements, and `review`, for where such a function stands.
