# ADR-0044: Set up authenticator gives no copy of the key and the recovery codes but by their buttons

## Context

Set up authenticator shows the key of an authenticator app's setup as text, beside the quick-response (QR) code of the same setup, and once the app is on, the recovery codes as a list (SIGN_IN-034, SIGN_IN-037). `Copy key` and `Copy all codes` copy them as secrets, which the shell empties from the clipboard (SIGN_IN-035, SIGN_IN-038, ADR-0043). V3.4.3 of [the map of the security bar](../operations/security-bar.md) asks that sensitive data be kept off the clipboard, by clearing it after a while or by allowing no copy of a sensitive field. A copy that the person makes of the screen's text, with the system's keys or a menu, is no copy of the shell's, so no clearing waits for it: a clearing of a copy of the shell's before it keeps it on Windows and macOS, and on Linux reads it, and empties it only where it is that copy's own text (ADR-0043).

The owner chose between two designs (#24, and #5, issuecomment-7751935703):

- **The screen's text of the key and of the codes gives no copy**, as the field of the password gives none (SIGN_IN-002), so that the buttons, whose copies the shell empties, are the way to copy them.
- **That part of V3.4.3 is left out of the bar**, as ADR-0031 left out others, and the text copies as any text of the page does.

The owner chose the first. How the page gives no copy of a text that no field holds:

- **A listener of the document's**, which cancels each `copy` and each `cut` event whose selection holds a part of the guarded element. It hears the event whatever element of the page it goes to.
- **A listener on the guarded element**, as the field of the password has one, whose own text holds the selection of a copy of it. A selection of the page's text can start outside the guarded element and end inside it, and which element of the page the event of its copy goes to is the webview's, so such a listener may hear none of it.
- **The style `user-select: none`**, which keeps the pointer from selecting the text. A selection that the keys make, such as of the whole page, can still hold it, what the copy of such a selection then holds is each webview's, and no window test can read what a webview selects or copies.

## Decision

**The page cancels the copy of the screen's text, by a listener of the document's.** While Set up authenticator shows the setup to scan, the page cancels each `copy` and each `cut` whose selection holds a part of the QR code, the line that names the key, the key or `Copy key`, and while it shows the recovery codes, a part of their list (SIGN_IN-046). The QR code is guarded with the key, since it encodes the same key. The line and `Copy key` stand with them in one element, which the page guards whole.

## Consequences

- The page cancels a copy of a selection that holds a guarded element and other text whole, the other text with it.
- A selection whose range ends inside a guarded element, before any of its text, holds a part of it, as `Range.intersectsNode` reads it, and the page cancels its copy.
- A drag of a selection into another program is no copy, and the listener reads no drag.
- What the webview's copy does once the page cancels it, such as whether the clipboard keeps what it held, is each webview's.

## Status

Proposed.
