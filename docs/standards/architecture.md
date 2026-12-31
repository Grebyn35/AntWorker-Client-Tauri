# Architecture rules (`ARCH`)

[docs/architecture.md](../architecture.md) describes the two halves, the areas and how they fit together. These rules are what a reviewer holds the code to.

## The two halves

### ARCH-01 The window reaches the shell through the bridge alone
One module of the window, the bridge, in `src/shell/`, sends commands to the shell and takes its messages. No other code of the window calls the shell or listens to it.
- Why: what passes between the halves is read, typed and stood in for in one place (ADR-0013).
- Check: `ci: check-repository`, as far as `xtask/src/check_layout.rs` says what it reads, and `review`.

### ARCH-02 The window asks the network for nothing
The window's code makes no request to any host, and loads no script, style, typeface or picture from one. What a screen shows of the API's, a picture among it, comes to it as the answer of a command, through the bridge (ARCH-01). The one exception is a development build, whose window may load the window's own code from a development server on a loopback address.
- Why: one place holds the API's address, the session's tokens and the network's settings, and the window can be refused every address (ADR-0005).
- Check: `review`.

### ARCH-03 One module of the shell sends every request to the API
One module of the shell, the sender, in `src-tauri/src/shell/`, sends every request to the API. No other code of the shell builds a request to the API, or holds the API's address. An area's part of the shell that names an operation, with its parameters and its body, and gives them to the sender, as `startup`'s refresh does, builds none.
- Why: the address, the session's token on a request and the tries of a request that fails on its way are each in one place (ADR-0013).
- Check: `review`.

### ARCH-04 A request names an operation of the copy of the contract
The window asks for a request by naming an operation of the copy of the contract, with parameters and a body in types that are made from the copy, but for a picture, which it asks for by the path that an answer gave it, and which the shell reads as the path of an operation of the copy (SHELL-086). The sender sends no request to the API that is not an operation of the copy. A task makes those types from the copy, into the directory `contract/` of each half, and a run of CI fails where that directory holds other than what the task makes of the copy.
- Why: the client uses what the copy documents, and nothing else of an API (ADR-0002), and a screen that uses a field that the copy lacks fails its type check, also the day after the copy changed.
- Check: `ci: check-repository`, for the directories of the types, as far as `xtask/src/types.rs` says what it reads, and `review`.

### ARCH-05 A request ends for the window as an answer or as one failure value
The command by which the window sends an operation that it names, `plugin:shell|send`, gives the window the answer of a success, or a failure value of one type, which has four kinds, and so does the command by which it asks for a picture by its path, `plugin:shell|picture`, whose success is the picture's bytes (SHELL-087), and the commands by which it uploads a file and downloads one, `plugin:shell|upload` and `plugin:shell|download`, the second of which gives nothing of a success, whose file is at its place (SHELL-125), but for the failures of the shell's own that ARCH-15 names:

- a refusal, which is an answer of 400 or more whose body is a problem, whatever its code, and whose `Retry-After`, where it has one, is a number of seconds, in the forms that SHELL-022 states: with the answer's status, the problem's code, its trace ID, its field errors where it has them, and those seconds;
- no answer, where the request reached no API, or its answer never came;
- an answer that is neither a refusal nor a success that the copy of the contract documents for the operation. An answer with a field more than the copy documents, or with an entry of an audit log whose `action` the copy doesn't list, is still the answer that the copy documents (ARCH-07);
- answered, which holds a refusal's code: the request ended with a general refusal that an area answered before the code that sent the request learned of it (UI-06), or that came for a session that has ended since, and nothing more comes of it (ADR-0034).

No failure reaches the window as a text to be read apart.
- Why: every screen meets the same four kinds of failure, and shows each on the surface that UI-05 gives it (ADR-0013, ADR-0034).
- Check: `review`.

### ARCH-06 Code decides by a refusal's code
Code that decides what to do with a refusal reads its `code`. It never reads a problem's `title` or `detail`, or a field error's `message`.
- Why: the contract gives a problem's `detail` and a field error's `message` to humans, and says of both that clients act on the code. A `title` is the same for every occurrence of a code, so it says no more than the code.
- Check: `review`.

### ARCH-07 What the copy of the contract doesn't hold is passed over
A field of an answer or of a frame that the copy of the contract doesn't document is ignored. A frame whose name the copy doesn't list is dropped. An entry of an audit log whose `action` the copy doesn't list is passed over, and the other entries of the answer are taken. A refusal whose code the copy doesn't list for the operation that it answers is treated as `request.internal_error` is (UI-06), and so is an answer of ARCH-05's third kind.
- Why: the client works with every API that serves the contract, also one that serves a newer contract with more in it, and what an API adds reaches no person until a change of the client takes the newer contract (ADR-0002).
- Check: `review`.

### ARCH-08 One part of the shell decides when the session's tokens are refreshed, and the device's clock ends no session
The `startup` area's part of the shell alone decides when the session's tokens are refreshed, and no code of the window keeps a timer for it. No code ends a session, or treats a token as expired, because a time that the API gave has passed on the device's clock: a session ends by what the API says or by the person. A request that the API refuses as `request.access_token_expired`, on an operation for which the copy of the contract documents that refusal, is sent again once at most: after a refresh, or with the access token that the shell keeps, where its try carried another, or none while the shell kept one (SHELL-044, SHELL-045).
- Why: a device whose clock is wrong keeps its session, and the timing is where the tokens are (ADR-0013).
- Check: `review`.

### ARCH-15 A failure of the shell's own is a value of a type
A command of the shell that fails gives the window a value of a type of its area's own, whose variants name what went wrong in the area's terms, as `restart_to_update` fails with `nothing_ready`, with `install_failed` or with `not_opened_again`. The commands by which the window sends an operation that it names and asks for a picture fail as ARCH-05 says, and the two that upload and download a file do too, or with a failure of the shell's own, such as `broke` (SHELL-127). A command that sends an operation through the sender and answers in its area's own terms fails as this rule says, as `plugin:startup|session` fails with `unread` where its read of the session ends with a failure that is not of the kind `answered` (STARTUP-008). What an area's index file offers the other areas, and what the trait `Device` declares, fails with such a value too, or with the name of the kind of a failure that the system or a dependency gave, which is what the shell's code passes on of one, and what its log holds of one (SEC-11). A failure that an area gives back through the trait of `shell` by which the sender asks for the answers to the general refusals, such as `startup`'s refresh's, is of the type that `shell` declares for the trait's answers (ADR-0034). No signature of them holds a text to be read apart, or the error type of a dependency, such as Tauri's or the updater's. The exception is the functions by which the composition file joins an area into the app and starts it: they fail with Tauri's own error, which ends the app's start. Where code of one area gets a failure from another area, it turns it into a failure of its own.

A command whose input doesn't parse into the command's type (SEC-09), and a command that the window is not granted (SEC-04), is refused by Tauri before any code of the command runs, with a text of Tauri's own, which no code of the window reads.
- Why: what can go wrong in an area is read in one place, in the area's own words, and neither a screen nor another area depends on what a library calls its errors.
- Check: `review`.

## Areas

### ARCH-09 An area's code is in the directory named for it
The code of an area is in the area's directory of each half, which [The code, by area](../architecture.md#the-code-by-area) places, each named as [the plan](../plan.md#the-areas) names the area. The code of a half that is in no area's directory is the half's composition file (ARCH-12), the types that are made from the copy of the contract, in the half's directory `contract/` (ARCH-04), the script that the page runs before the window's code has loaded, in `public/` (SHELL-107), and what another tool generates or the build needs.
- Why: a spec, its code and its tests are found by one name, and a product may delete an area by hand (ADR-0010).
- Check: `ci: check-repository`, as far as `xtask/src/check_layout.rs` says what it reads, and `review`.

### ARCH-17 A file of an area is named for what it holds
An area's directory holds its index file, `index.ts` in the window and `mod.rs` in the shell, its words in `words.ts`, where it has any (UI-03), and one file for each thing that it draws, holds or does, named for the thing: a page or another screen, as `page.tsx` or `verify_email.tsx`, what reads and holds something of the API's, as `live.ts` of the members' rows, or a duty of the shell, as `clipboard.rs`. A test's file has the name of the file, or of the part of a behavior, that it proves. The words of a name are joined by `_`, but in `src/components/`, where they are joined by `-`, as in the kit's names.

The function of a command stands in the file of its duty.
- Why: whoever looks for a screen, a duty or its tests finds it by the name of a file.
- Check: `review`.

### ARCH-10 An area is used through its index file alone, but by the page, the build, the tasks and a test of a stylesheet
Code of the halves outside an area's directory, and a test of the window or of the shell outside it, uses the area only through the directory's index file, and reaches no other file of it. The window's code uses the types that are made from the copy of the contract (ARCH-04) the same way, through `src/contract/index.ts`. The page, the build's settings, the build script and a task's code may name and read any file of an area, as the page links the stylesheet of its own spinner (STARTUP-034), as `vite.config.ts` names the components' icons and stylesheets (ADR-0028), as the shell's build script reads the tokens (SHELL-107), as the comparison with the kit builds the components' stylesheet with the kit's previews among its sources, and as a check reads the files that it checks. A test may read a stylesheet or the tokens of `components`, where what it proves is what they draw, as the page of a window test lays nothing out: whether the sidebar's words are hidden on its rail, what the page draws before the window's code has loaded (STARTUP-034), or the color of the window's background (SHELL-107).
- Why: what an area offers the others is read in one file, and the rest of it changes freely (ADR-0013).
- Check: `ci: check-repository`, as far as `xtask/src/check_layout.rs` says what it reads, and `review`.

### ARCH-11 Uses between areas follow the list
An area uses another area only as the list in [The code, by area](../architecture.md#the-code-by-area) allows. A use that the list lacks comes with a change of the list. The bridge names the commands and the messages of every area's part of the shell (ARCH-01), which is no use of the area. A window test that starts the window's composition file tests what the file joins, and so may use each area of the window, as the file does: through it, and through the support of the tests that answers and drives what it draws, such as `sign_in`'s screens and the window's frame ([Tests](../architecture.md#tests)).
- Why: the areas that every screen stands on use no screen's area, so that one of those can be deleted or added without them (ADR-0010, ADR-0013).
- Check: `ci: check-repository`, as far as `xtask/src/check_layout/uses.rs` says what it reads, and `review`.

### ARCH-12 One composition file in each half names the areas
Each half has one composition file, beside its areas' directories, which may use each area of its half (ARCH-11). What an area adds to the window's frame, such as a page and its entry in the sidebar, reaches `navigation` through the window's composition file, and `navigation` names no area whose pages it shows. What an area does for another, which the list of ARCH-11 doesn't let that other area use, such as answering a refusal, showing a dialog or giving what it holds, reaches it through the composition file of its half too.

The shell's code keeps no state that changes in a `static`: what its areas share is state of the app, which an area gives the app as it joins it. A `static` of the shell's code holds what never changes, or a lock with no value in it, as the one around the change of the process's handling of a panic.
- Why: the areas that every screen stands on name no screen's area, so an area is taken out in its own directories and in the composition files (ADR-0010, ADR-0013). State that only the app holds is given to each test's app anew.
- Check: `review`.

### ARCH-16 A trait stands for a dependency only where a test may stand in for it, or an area may not name it
A trait of the shell's code that stands for something that the code depends on has one of two reasons. It covers what is outside the code under test, for which TEST-03 lets a test stand in, as `Device` covers the system. Or it lets an area take, through the composition file, what the list of ARCH-11 keeps the area from naming (ARCH-12). No trait stands for code of the shell's own so that a test can replace that code (TEST-03). A trait that stands for no dependency, such as one that gives several types a function in common, is not held by this rule.
- Why: a trait with one implementation and neither reason is a second name for one thing, which a reader follows for nothing.
- Check: `review`.

## What the window holds

### ARCH-13 What the API gave is held in one place
Each thing that the API gave, such as a list of members, is held once in the window, in the area that its operation belongs to. A picture that a screen shows is held by `shell`'s part of the window, for every screen ([The foundation](../architecture.md#the-foundation)), and what a screen of another area asks for itself alone, as Set up authenticator starts a setup (SIGN_IN-033), by that screen while it shows. Where operations of more than one area give the same thing, one of those areas holds it: the session, which operations of several areas give, is `startup`'s. Only an answer or a frame changes it there, and a screen that shows it reads it from there and keeps no copy of its own. The row of a list that an answer gave, such as the switcher's row of the open workspace, is no such copy, and neither is a ref in which a screen has a handler read what was last drawn. Two operations of two areas give the version of the terms of service, each in an answer of its own, which is held once: the capabilities, which `startup` holds, and the account's terms of `GET /v1/users/me/terms`, which Accept terms holds while it shows, and by which it accepts (SIGN_IN-054, ADR-0045). Two answers give the address that a code of Verify your email goes to: the session's `email_to_verify`, which `startup` holds, and the 202 to `POST /v1/users/me/email/verification`, which Verify your email holds while it shows (SIGN_IN-018).

A frame that carries the fields of what it names changes those, and a frame that names a thing by its ID has the area that holds the thing read it again, also where the frame came while the area was reading the thing, once that read has ended. A list that reads its first page again for a frame may send that read at once instead, where it drops the answer of the read under way, which then changes nothing that the list shows, as `workspaces`' switcher does (WORKSPACES-019). Nor does a frame wait for another read whose answer changes nothing any more, as `workspaces`' read of the person's workspaces once another workspace opened during it (ADR-0080): it acts as that one opens. Where the first frame of a stream that was taken up again says that its replay was cut short, each area reads again what it holds that a frame changes, since such a frame may be among what the replay lost.

An operation that changes such a thing, and for which the copy of the contract documents the header `If-Match`, sends that header with the `etag` that came with what the window holds of the thing, so that the API refuses a change of what someone else has changed since (UI-06). Where it sends the value of a field, that is the `etag` of the last version that held the value over which the person typed, or that the field shows where they typed nothing, so that the API refuses to write over a newer one, also where a frame has had the area read that one meanwhile (ADR-0075).

What the API gave a session is dropped when that session ends, and what it gave of a workspace when another workspace opens, but the ID, the name and the size of a file whose download is under way or broke, which the window holds until it ends, as it holds an upload, and the name of the file in the toast that says how either ended, until that is closed or the session ends (ADR-0070, SHELL-117, SHELL-132). The email address of the account of a session that ended from elsewhere stays too, which Sign in shows filled in until the person signs in (SIGN_IN-060): `sign_in` keeps it for that alone from when the window learns it, as SIGN_IN-060 says, beside what `profile` and `startup` hold of it, which goes with the session, and shows it nowhere while the session lasts. The capabilities, which the API gives without a session, stay, and so does what SEC-19 lists that the app keeps on the device, but the session's tokens, which SHELL-031 removes as the session ends.
- Why: two screens that show one thing never disagree, a frame changes every one of them at once, a change that a frame names reaches the screen though the frame carries no more than an ID, and nothing that the API gave one session is shown in the next.
- Check: `review`.

## The build

### ARCH-14 The product's name is in one place
The product's name, and the identifier that the systems know the app by, are settings of the build, each written once. No screen and no other code spells either out. The settings of the tests' builds hold an identifier of their own, which starts as the app's does.
- Why: every product that starts from the template renames it, with one task (OPS-04).
- Check: `ci: check-rename`, and `review`.
