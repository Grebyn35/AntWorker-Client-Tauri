# ADR-0066: A button that waits keeps the focus that it holds

## Context

UI-06 has the button whose request was refused with `request.rate_limited` wait until the end of the refusal's `Retry-After`, which is 9 and 12 minutes in the boards' examples. UI-10 has focus be where the person acts next. A button that waited was a disabled element, as the six boards that draw one draw it.

A webview takes the focus from an element that is disabled, and nothing gave it back:

- In Chromium 159, on the window's code over a stand-in for the shell, the page's body held focus from the start of the wait, and after it, for each of the six buttons that the runs pressed: `Sign in`, `Load more`, the account menu's `Sign out`, `Accept and continue`, `Send a new code` and Confirm it's you's `Continue`.
- In the built app with WebKitGTK 2.50.4, on `Sign in`, the button kept focus while it was disabled, and the page's body held it once the wait had ended.
- On CI, in WebView2 158 on Windows and in the webview of macOS 15 on Intel's chips, a plain button that held focus lost it to the page's body once it was disabled, and didn't have it back once it was disabled no more. One that was marked `aria-disabled` kept it.
- In Confirm it's you, in Chromium 159, Esc closed the dialog neither during the wait nor after it.

## Decision

- **A button that waits after its own press stays an element that holds focus.** It looks as a disabled button does, with no spinner, is marked `aria-disabled`, takes no press, and nothing moves its focus. It is React Aria's button with `isPending`, as a button that is working is, and a screen says so by the components' `isWaiting`.
- **A button is disabled only while it waits for another control,** as `Send a new code` does while `Verify`'s request is under way. The control that the person pressed holds the focus then.
- **The `Try again` of a note that takes back the focus of the one before it takes it also while it waits** (ADR-0063).

The other designs:

- **Each screen gives the focus back once the wait is over.** The focus would be nowhere for as long as the wait, and Esc would close no dialog until then. Each screen's code would have to do it.
- **Focus moved to another control as the wait begins,** such as the line that says how long it is, or `Cancel` in a dialog. The person would have to find the button again once the wait is over, and a second press of Enter would do what they never asked for.
- **A button of the client's own mark,** `aria-disabled` with no action behind it. React Aria's `isPending` does so already, and leaves out the keys, the pointer and the sending of a form.

## Consequences

- Tab stops at a button that waits, where it passed one that was disabled. A screen reader says that the button takes no press, and the line beside it says until when.
- The page of a window test leaves focus on an element that turns disabled. So the window tests show that a button that waits is none, and takes focus, and an app test shows in the app's own webview that it keeps it.
- This decision says nothing of a field or a link that waits while a request is under way, which is disabled still.

## Status

Proposed.
