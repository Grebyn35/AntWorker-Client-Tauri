# Screen rules (`UI`)

What holds for every screen: where its look comes from, what it offers, how it answers, how it moves, and how it is used without a pointer. Most of these rules come from boards of the design, and [What a screen is built from](../architecture.md#what-a-screen-is-built-from) lists the general boards with their homes. A rule that names a board takes from the board what the rule's own text says, and how a screen looks beside its boards stays the owner's to accept (ADR-0006). What these rules say of a screen holds for the window's frame too.

## Look and words

### UI-01 The look is in the tokens and the components
Outside `src/components/`, no code gives a color, a typeface, a type size, a weight, a radius, a shadow, a duration or a curve as a value: it uses a component, or names a token of the kit. The tokens' values are written once, in `src/components/`, for the light and the dark theme, and no code outside it reads which theme is on, but the `navigation` area's code that lets the person choose one. A screen's own measures, such as the width of a column, may be in the screen's code.
- Why: the design that ships is the default, and a product changes the look in the tokens and the components' source, and in no screen (ADR-0014).
- Check: `review`.

### UI-02 A screen is built from the components
A screen draws a control, a table, a tab, a menu, a popover, a dialog, a toast, a loading bar and a tooltip with the component for it, and writes no markup of its own in a component's place. Its layout, which is the page's column, its title row, its sections, and the panel before the app, is plain elements. The plain line that says an update is ready, which the window shows on every screen until the screens that show an update are built, is plain elements too.
- Why: nothing is built twice, and what a product changes in a component changes on every screen (ADR-0003, `Desk-03-Built-from.dc.html`).
- Check: `review`.

### UI-03 What a person reads is the client's own words, kept apart from its code
The words of a screen are the client's own. Each is kept in its area's words, and the code that shows it reads it through the one function for words, in `src/components/`, and writes out no word itself. A component that stands on a part which writes words of its own in its code, as HeroUI's parts write English, gives the part its area's words in their place. The page's language is the language that the function's words are in. There are two exceptions. The plain line that says an update is ready (UI-02) has its words in its own code. The words that React Aria writes itself are React Aria's, in the locale that `WindowLocale` gives it, which holds the whole window: the window's language with the device's region (ADR-0029). What a screen shows beside its words is data: what the API gave, such as a person's name or a provider's name, what the device or the build gave, such as a file's name or the product's name, what the place that serves updates gave, such as an update's version, and the symbols that keys bear, such as ⌘ and `Fn`. A screen shows no `title` and no `detail` of a problem, and no `message` of a field error.
- Why: a screen's words are its boards' words (DOC-14), which the texts of a problem are not, and a product adds a language by giving each area's words in it, with no change to a screen (ADR-0024). React Aria writes its own words in the languages that it carries, which the window would otherwise copy (ADR-0029).
- Check: `review`.

### UI-04 A screen offers only what the person may do
A page, a row of a menu or a control is in the window only while the API's answers allow what it does, as [What a screen offers](../architecture.md#what-a-screen-offers) says of a feature, a permission and a superadmin. What they don't allow is left out, and is not shown as something that can't be pressed. A screen of a workspace asks the one function for it whether the person may send an operation there, and names no permission itself.
- Why: one build serves deployments with different features (ADR-0010), and a person is shown nothing that the API would refuse them.
- Check: `review`.

## Answers

### UI-05 Each answer has its surface
What the app tells a person about something that happened is said on the surface of its kind, as `Dlg-12-Failures-and-answers.dc.html` draws each:

| What happened | Where it is said |
|---|---|
| The person can fix it, such as a field that the API refused | Beside the field, or under the button where no field is at fault |
| An action is done, and nothing is left to do | A toast, which leaves by itself after 4 seconds |
| An action failed, and the person can fix nothing | A toast that stays until it is closed. It names what was tried, in the words of the control that was pressed, and carries the trace reference where a refusal gave one. Where what failed is a read of the session again that an area asked for after a press (STARTUP-027), which ends as `unread`, with no failure of a request that the area sent (STARTUP-008), the toast says, in place of what was tried, the heading and the line of the panel of `Screen-02-Start-up.dc.html` where the same read fails at the start, with no trace reference |
| The same, while a dialog is open | A line above the dialog's buttons. The dialog stays open, with what was typed |
| An action's request got no answer | One toast that stays, which says that there is no connection, however many requests fail. It carries no trace reference |
| Something happened to the person, such as being removed from a workspace | A toast that stays until it is closed |
| A button copied a value | The button itself says so, for 2 seconds, and no toast does |
| Someone else changed something that the screen shows, and nothing happened to the person | Nothing is said. What the screen shows changes |
| A request ended as `answered` (ARCH-05): an area answered its refusal before the code that sent it learned of it, or the session that it was sent for has ended | Nothing is said by the code that sent it. The area that answered the refusal says what UI-06 gives it to say, such as Sign in's line where the session ended. There are two exceptions. A request that a control sent and that ended as `answered` with `request.feature_disabled`: the code that sent it says so as this table's row of an action that failed, of which the person can fix nothing, and its row of the same while a dialog is open say, in place of the trace reference, which such a failure doesn't hold: a toast with the line `Nothing was changed. This is no longer available.` (SHELL-059), and a line in a dialog with `This is no longer available.` (SHELL-066). And a request that a page sent as it showed, or at a press of its note's `Try again` (UI-08), and that ended as `answered` with `request.reauthentication_required`, since the person gave up the proof of who they are (SIGN_IN-030): the page shows, in the place of what it couldn't read, a line and a button that sends the request again, as SIGN_IN-044 says of Set up authenticator |

A screen checks what the person typed before it sends it only where its boards draw such a check, and otherwise sends it, and says what the API refused. While the request that a press of a button sent to change something is under way, the button shows that it is working, with the spinner (UI-09), and it takes no further press, and the fields of its form wait, until the request ends.

The trace reference is the trace ID of the refusal, shown shortened, with a control that copies the whole of it. A page that fails to load is UI-08's, an action that can't be put back in one step is UI-07's, and what the app shows when it can't reach the API at its start is the board `Screen-02-Start-up.dc.html`'s. Where a board of an area draws another surface for an answer of that area, as `App-06-Files-states.dc.html` draws an upload that the API refused, that board's surface is the answer's.

The plain line that says an update is ready is built of no component (UI-02), so its button `Restart to update` shows no spinner, and the line says nothing in a toast. While the restart that the button asks the shell for is under way, the button takes no further press. Where the restart fails, the line stays as it was, with the button (SHELL-016), and where the update can't be put in place, that failure is a line of the log (SHELL-014).
- Why: a person learns once where to look for each kind of answer, and an action that is pressed once is sent once (`Dlg-12-Failures-and-answers.dc.html`, `Motion-01-Rules.dc.html`, and `Screen-03-Sign-in.dc.html` and `Screen-04-Create-account.dc.html`, whose button "shows it is working and the fields wait"). No board draws a press whose feature the deployment turned off, a read of the session again that failed after a press, or a page whose proof of who the person is was given up, and their words are the owner's (ADR-0007).
- Check: `review`.

### UI-06 Each general refusal has one answer
Each general refusal of the contract has the answer that this rule gives it, on every operation that documents it. Some are answered before the code that sent the request learns of them, whoever sent it:

| Refusal | Answered by | What the app does |
|---|---|---|
| `request.access_token_expired` | `startup` | Answered in the shell, as ARCH-08 says. Where the last try of a request that the shell hasn't sent again is refused with it and carried the access token that the shell keeps when the refusal comes, the shell asks `startup` for its answer, whose refresh of the session's tokens sends the request again or ends it, as STARTUP-005 to STARTUP-007 of [the `startup` spec](../spec/startup.md#the-session-in-the-shell) say. SHELL-044 of [the `shell` spec](../spec/shell.md#the-answers-of-startup) says what the shell does where the try carried no access token that the shell keeps, and SHELL-045 what a refusal of the request that the shell sent again does, for which it asks `startup` for no answer. A refusal of the code that SHELL-044 or SHELL-045 gives back to the code that sent the request is shown as the second table says |
| `request.unauthenticated` | `startup` | Answered in the shell. Where a request's last try is refused with it and carried the access token that the shell keeps when the refusal comes, of the request or of the request that the shell sent again, the shell asks `startup` for its answer, as SHELL-044 and SHELL-045 of [the `shell` spec](../spec/shell.md#the-answers-of-startup) say. Where the sender still keeps the tokens whose access token the try carried, that answer ends the session, as STARTUP-007 of [the `startup` spec](../spec/startup.md#the-session-in-the-shell) says: the shell removes its tokens, Sign in opens with a line that says why, and the request ends as `answered` (ARCH-05). Where the sender keeps other tokens by then, the session doesn't end, and the request is sent again where it hasn't been yet (STARTUP-007). A refusal of the code that SHELL-044 or SHELL-045 gives back to the code that sent the request is shown as the second table says |
| `request.email_unverified`, `request.second_factor_setup_required` | `startup` | The session is read again, and where the account owes a step, that step opens. The request ends as `answered` (ARCH-05), as SHELL-055 of [the `shell` spec](../spec/shell.md#the-answers-of-startup) and STARTUP-020 and STARTUP-021 of [the `startup` spec](../spec/startup.md#the-other-refusals) say |
| `request.reauthentication_required` | `sign_in` | The dialog that proves who the person is opens, as SIGN_IN-023 of [the `sign_in` spec](../spec/sign_in.md#confirm-its-you) says. Once it passes, the request is sent again by itself, once, and where the person gives it up, the request ends as `answered` (ARCH-05), as SHELL-067 of [the `shell` spec](../spec/shell.md#the-answers-of-the-windows-areas) says |
| `request.permission_denied` | `workspaces`, and `superadmin` for a superadmin's operation | The workspace is read again, with its permissions, and what they don't allow goes (UI-04). For a superadmin's operation, whether the person is a superadmin is read again |
| `request.not_found` | `workspaces` | The person's workspaces are read again. Where the open one is gone, the next one opens, with a toast that stays |
| `request.feature_disabled` | `startup` | The capabilities are read again, and what belongs to a feature that is off goes (UI-04). The request ends as `answered` (ARCH-05), as SHELL-055 of [the `shell` spec](../spec/shell.md#the-answers-of-startup) and STARTUP-020 and STARTUP-022 of [the `startup` spec](../spec/startup.md#the-other-refusals) say, and where a control sent it, the code that sent it says so as UI-05 says |
| `request.signed_url_expired` | `shell` | The shell asks for the download again, with a signed URL that has not expired, or with the session's access token |
| `request.rate_limited`, `request.timed_out`, `request.overloaded`, `request.unavailable`, `request.idempotency_key_in_flight` | `shell` | The shell tries the request again as SHELL-036 to SHELL-038 of [the `shell` spec](../spec/shell.md#a-request-that-fails-on-its-way) say. Where its tries end, the refusal comes back to the code that sent the request |

The other general refusals come back to the code that sent the request, and so do those that the first table's behaviors give back to it. Where a control of a screen sent it, the screen shows them so:

| Refusal | What the screen shows |
|---|---|
| `request.invalid_fields` | Something to fix (UI-05): each field error is said beside the field that it names. A refusal whose field errors name no field of the screen is a failure with nothing to fix (UI-05) |
| `request.rate_limited`, once the shell's tries end | Where the refusal holds a `Retry-After`, a line under the button that sent the request says when the person can try again, and the button waits until then. Where the control that sent it is no button, such as a link, it is a failure with nothing to fix (UI-05), whose toast says when the person can try again in place of the trace reference, and the control takes a press, as SHELL-064 of [the `shell` spec](../spec/shell.md#the-toasts) says. A refusal that holds no `Retry-After` is a failure with nothing to fix (UI-05) |
| `request.precondition_failed` | The thing that the request would have changed is read again, and shows what it holds now |
| `request.internal_error`, `request.invalid_body`, `request.invalid_query`, `request.invalid_idempotency_key`, `request.idempotency_key_reused`, `request.origin_not_allowed`, `request.payload_too_large`, `request.timed_out`, `request.overloaded`, `request.unavailable` and `request.idempotency_key_in_flight` once the shell's tries end, `request.access_token_expired` and `request.unauthenticated` where SHELL-044 or SHELL-045 gives them back, and `request.reauthentication_required` where SHELL-067 gives it back | A failure with nothing to fix (UI-05) |

Where no control sent the request, as when an area reads something by itself, and when the shell refreshes the tokens, holds the stream or sends telemetry, the spec of the area that sent it states what the app does with a refusal that comes back (DOC-14).

A refusal of the first table has its behaviors in the spec of the area that answers it, once for all the requests that it answers (DOC-14). A behavior of the area that sent a request may say more of one of these refusals for one operation, or show it in another place, from a board of that area.
- Why: a refusal that many operations can give is handled in one place, and a person meets it the same way on every screen (ADR-0013, `Flow-02-Sign-in.dc.html`, `Flow-03-Workspace.dc.html`, `Flow-04-Members.dc.html`, `Dlg-02-Confirm-its-you.dc.html`, `Dlg-12-Failures-and-answers.dc.html`). No board draws a wait after `request.rate_limited` for a control that is no button, and its words are the owner's (ADR-0007).
- Check: `review`.

### UI-07 A confirmation is asked only where one step can't put things back
A confirmation is asked before an action that the person can't undo themselves in one step, and before no other action. The restart that installs an update asks none, though an update can't be undone: the press of `Restart to update` is the person's answer to the line that says an update is ready, and `Desk-04-Update.dc.html` draws it asking nothing more (SHELL-016). Its title names the thing, and its line says what is lost. Its button that acts is red only where something is lost for good. Its button that backs out says Cancel, or names what is kept where the action's own name is Cancel. It ends with the dialog closed, the thing gone from where it was listed, and one toast that names what was done.
- Why: a question that is asked every time is answered without reading (`Dlg-06-Confirmations.dc.html`).
- Check: `review`.

### UI-08 A page that loads, or can't, says so in one way
While a page's content is read, the page shows its title, and still bars in the shape of what will come, and nothing on it can be pressed. A page whose content couldn't be read shows a note in the content's place, with a way to try again, and the trace reference where a refusal gave one. A page that reads several things shows those that came, and the section that failed says so in its own place. A list loads, fails, comes up empty and takes its next page as `App-02-Members-states.dc.html` draws the list of members doing.
- Why: every page waits and fails alike, so a person reads the state at once (`Dlg-11-Pages-that-load.dc.html`, `App-02-Members-states.dc.html`).
- Check: `review`.

## Motion, keys and the device

### UI-09 A screen moves only the listed moments, and reduce motion means none
A component moves as its own source says, with the design system's settings, which `Motion-01-Rules.dc.html` uses as they are: where the board's table of them and a component's stylesheet or code give another value, such as of a control's answer to hover and press, the component's holds. A screen's code moves something only through a motion class of `src/components/`, and only for a moment that `Motion-02-Moments.dc.html` lists, with the setting that the board gives the moment, or for one of the two lines that `Desk-04-Update.dc.html` says fade in: the line that says the app is reconnecting, and the line that says an update is ready. What `Motion-02-Moments.dc.html` lists as not moving happens at once. Nothing repeats but the spinner, which turns only while the app waits for something. While the system's setting that reduces motion is on, every change happens at once, the spinner stands still, and nothing is hidden, delayed or lost by it.
- Why: motion says where something came from, where it went, or whether it worked, and nothing else (`Motion-01-Rules.dc.html`, `Motion-02-Moments.dc.html`, `Desk-04-Update.dc.html`).
- Check: `review`.

### UI-10 Everything works from the keyboard, and focus is where the person acts next
Nothing in the window works by pointer alone: Tab walks it in reading order, the sidebar first and then the page from its title down. The focus ring shows on keyboard focus, and never after a click. Focus starts where `Desk-02-Keyboard.dc.html` says for each kind of surface, and a confirmation's focus starts on the button that backs out. Closing a dialog, a menu or a popover returns focus to what opened it, or, where that is gone, to the first control of its list. What appears by itself is announced: a line that names an error as an alert, and a toast, a line that says the app waits, and the line that says the app is reconnecting as a status. The line that says an update is ready is announced in the words that `Desk-04-Update.dc.html` gives a screen reader. Every control carries an accessible name, and one that shows an icon and no words carries a tooltip too, as `Desk-02-Keyboard.dc.html` gives one to every icon-only control. The app has no shortcuts of its own but the zoom of the window, which [On the device](../plan.md#on-the-device) gives The window: the keys are those that the board lists, those of the zoom, and the system's own.
- Why: the app is used without a pointer as it is with one (`Desk-02-Keyboard.dc.html`, ADR-0016).
- Check: `review`.

### UI-11 The window meets the accessibility bar
The accessibility bar is Levels A and AA of version 2.2 of the Web Content Accessibility Guidelines (WCAG), as clause 11 of the European standard EN 301 549, version 4.1.1, applies them to software that is no web page, but for success criterion 1.4.10, Reflow, which the bar leaves out (ADR-0016). A screen breaks no success criterion of the bar. Each state of a screen that a window test draws passes the automated accessibility check that the repository sets up, and a rule of that check is turned off only on a line that says why. The repository claims no conformance to the bar: no person has tested the client with a screen reader.
- Why: an automated check finds only a part of what the criteria ask, so the bar is built to, checked where a test can, and claimed nowhere (ADR-0016).
- Check: `review`.

### UI-12 Dates and times follow the device's region
A date or a time reads as the device's region gives it: in a list and in details in one form, with the month's name, and in a field in the order in which the region writes a date in numbers. How far off one is, such as an invitation's end in 6 days, or a wait of 12 minutes before the person can try again, reads in the client's words (UI-03), with its number as the region writes numbers. A screen formats each through the one function for it, in `src/components/`, and not by itself.
- Why: a date, and a time that is near, read as the person's region writes them wherever they stand, and a field takes a date in the order in which the person writes one in numbers, where `Desk-01-Window.dc.html` has fields and lists in one format.
- Check: `review`.
