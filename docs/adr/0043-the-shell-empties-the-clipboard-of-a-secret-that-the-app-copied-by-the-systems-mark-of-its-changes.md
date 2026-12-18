# ADR-0043: The shell empties the clipboard of a secret that the app copied by the system's mark of its changes

## Context

Set up authenticator offers `Copy key`, which copies the key of an authenticator app's setup, and `Copy all codes`, which copies the recovery codes (SIGN_IN-035, SIGN_IN-038). Both are secrets, and V3.4.3 of [the map of the security bar](../operations/security-bar.md) asks that sensitive data be kept off the clipboard. The owner chose that the app empties the clipboard 60 seconds after it copied the key or the codes, unless something else was copied since (#5, issuecomment-7743900512).

What a system's clipboard gives a program, as runs on CI's four systems showed of arboard's `clear` and of a text whose program had ended (the `shell` spec's Design), and as arboard's source and each system's documentation say of the rest:

- arboard 3.7.0, the shell's clipboard, empties whatever the clipboard holds: on Windows, macOS and Linux its `clear` emptied a text that another program had copied. It tells no change of the clipboard, and its read of the owner of X11's clipboard is not public.
- Windows counts up a sequence number at each change of the clipboard, which a program reads without opening the clipboard, and while a program holds the clipboard open no other program changes it. macOS counts up the pasteboard's change count at each copy. Neither read gives the text.
- X11 counts no changes of the clipboard. The program that holds it gives its text to a program that reads it.
- Once the program that copied a text had ended, the clipboard still held it on Windows and on macOS.

The designs for "nothing else was copied since" were:

- **The system's mark of the clipboard's changes, and the text on Linux:** on Windows, the sequence number that the clipboard holds just after the copy, read again while the shell holds the clipboard open, which it empties before it lets go; on macOS, the change count; on Linux, the SHA-256, one of the Secure Hash Algorithms (SHA), of the text that the clipboard holds, against the copied one's.
- **The text on every system:** one mechanism, through arboard's read. It reads what another program copied since, on each system, which a read of a mark never does.
- **The owner of X11's clipboard on Linux:** read through a connection of the shell's own, which reads no text, beside arboard's. That connection's read can be handled before the X server handles arboard's taking of the clipboard, so the owner that it reads just after a copy may be the one before it.
- **No check:** an emptying at the minute's end takes what another program copied since, against the owner's choice.

## Decision

**The system's mark of the clipboard's changes, and the text on Linux.** The window copies a secret by a command of its own, `copy_secret` (SHELL-071), which `CopyButton` sends where its area says that the value is a secret (SHELL-068). The shell puts the secret on the clipboard with the mark that each system's documentation or convention names for keeping a text out of a history of the clipboard, through arboard: on Windows the format `ExcludeClipboardContentFromMonitorProcessing`, on macOS the type `org.nspasteboard.ConcealedType`, on Linux the target `x-kde-passwordManagerHint`. It keeps the mark of that copy, and empties the clipboard where the mark still holds:

- 60 seconds after the copy, a wait on the device's clock (CODE-20), which a later copy of a secret ends, since that copy's own wait takes its place;
- at the app's end, as Tauri's event `Exit` tells the shell of it;
- as the person restarts to an update, before the installer may end the app.

Where the clipboard took the secret and the mark can't be read just after the copy, which of the three marks only Windows' can fail, where the system gives no sequence number, the shell empties the clipboard where it can, and the copy fails (SHELL-071). A clearing with no mark would either leave the secret on the clipboard or empty a text that something else copied since. The mark of the copy before it goes then, so the wait of that copy finds no secret.

## Consequences

- A copy of the same text by another program is a change on Windows and macOS, whose clipboard then keeps the text, and none on Linux, whose clipboard is emptied.
- On Linux, the clearing reads the text that the clipboard holds, which another program, or the person with the system's keys, may have copied since, for the comparison alone, and holds it in no place that outlives the comparison.
- On macOS and Linux, a copy by another program between the shell's read of the mark and its emptying is emptied with it. On Windows, the shell holds the clipboard open across both.
- On Windows and macOS, a copy by another program between the shell's copy and its read of the mark, which arboard's copy doesn't hold the clipboard across, gives the mark, and is emptied in the secret's place.
- An end of the app that Tauri tells of by no event `Exit`, such as a crash or a kill, leaves the secret on the clipboard of Windows and of macOS.
- A text that the person copies with the system's keys, from a field or a selection, is no copy of the app's, and no clearing waits for it. A clearing of a copy of the app's before it keeps it on Windows and macOS, where the mark changed, and on Linux reads it, and empties it where it is the secret's own text.
- On Windows, a copy of a secret whose mark can't be read fails, as SHELL-068 shows a copy that failed, and leaves the clipboard empty where the shell could empty it.

## Status

Accepted.
