# ADR-0066: A control that waits keeps the focus that it holds

## Context

UI-06 has the button whose request was refused with `request.rate_limited` wait until the end of the refusal's `Retry-After`, which is 9, 12 and 20 minutes in the boards' examples. UI-05 has the fields of a form wait while its request is under way, and a link takes no press while the request that its press sent is. UI-10 has focus be where the person acts next. Each control that waited was disabled, as the seven boards that draw a waiting button and the three that draw a waiting field draw it.

A webview takes the focus from an element that is disabled, and nothing gave it back:

- In Chromium 159, on the window's code over a stand-in for the shell, the page's body held focus from the start of the wait, and after it, for each of the six buttons that the runs pressed: `Sign in`, `Load more`, the account menu's `Sign out`, `Accept and continue`, `Send a new code` and Confirm it's you's `Continue`. So it did from the start of the request, and once it had failed, after Enter in the password of Sign in and of Confirm it's you, in the code boxes of the two-step code, of Verify your email and of Set up authenticator, in the field of a recovery code, and on Verify your email's link `Sign out`.
- In the built app with WebKitGTK 2.50.4, on `Sign in`, the button kept focus while it was disabled, and the page's body held it once the wait had ended. After Enter in Sign in's password, in the two-step code's boxes and on the link `Sign out`, the page's body held it once the page had drawn a frame with the request under way.
- On CI, in WebView2 158 on Windows and in the webview of macOS 15 on Intel's chips, a plain button that held focus lost it to the page's body once it was disabled, and didn't have it back once it was disabled no more. One that was marked `aria-disabled` kept it.
- In Confirm it's you, in Chromium 159, Esc closed the dialog neither during the wait nor after it, whether the person had pressed `Continue` or Enter in the password. After Enter in the password, it didn't after a proof that failed otherwise either.

## Decision

- **A button that waits after its own press stays an element that holds focus.** It looks as a disabled button does, with no spinner, is marked `aria-disabled`, takes no press, and nothing moves its focus. It is React Aria's button with `isPending`, as a button that is working is, and a screen says so by the components' `isWaiting`.
- **A field that waits is read-only, and a link that waits has no answer to a press.** Each looks as a disabled one does, but for its ring of focus, is marked `aria-disabled`, keeps its focus, and a screen says so by `isWaiting` too. A field waits so whichever control sent its form's request, since Enter in any field of the form sends it.
- **A button or a link is disabled only for the sake of something else than its own press:** the request of another control, as `Send a new code` is while `Verify`'s is under way, the wait of another control, as `Show password` is while `Continue` waits, or the read of the page's content, as `Sign out` is while the terms are read (UI-08). The control that the person pressed holds the focus then, where one was pressed.
- **A click on a button that works or waits, or on a link that waits, moves no focus.** It takes the pointer and doesn't answer it, since a click that passed through it had the page's body take the focus, as the second click of a double click did.
- **The `Try again` of a note that takes back the focus of the one before it takes it also while it waits** (ADR-0063).

The other designs:

- **Each screen gives the focus back once the wait is over.** The focus would be nowhere for as long as the wait, and Esc would close no dialog until then. Each screen's code would have to do it.
- **Focus moved to another control as the wait begins,** such as the line that says how long it is, or `Cancel` in a dialog. The person would have to find the button or the field again once the wait is over, and a second press of Enter would do what they never asked for.
- **A button of the client's own mark,** `aria-disabled` with no action behind it. React Aria's `isPending` does so already, and leaves out the keys, the pointer and the sending of a form.
- **A field that is read-only and not marked `aria-disabled`.** A screen reader would say that the field can be read, and not that it waits, beside a look that says it is disabled.

## Consequences

- Tab stops at a control that waits, where it passed one that was disabled. A screen reader says that it takes no press or no letter, and where a wait has a line, the line says until when.
- Whether Enter in a field that waits sends its form is the webview's, and the form's handler sends nothing while the form's button works or waits.
- React Aria has no property that marks a field's box `aria-disabled`, and none that has a link keep its focus while it takes no press, so the components write both.
- The page of a window test leaves focus on an element that turns disabled. So the window tests show that a control that waits is none, and takes focus, and app tests show in the app's own webview that it keeps it.

## Status

Proposed.
