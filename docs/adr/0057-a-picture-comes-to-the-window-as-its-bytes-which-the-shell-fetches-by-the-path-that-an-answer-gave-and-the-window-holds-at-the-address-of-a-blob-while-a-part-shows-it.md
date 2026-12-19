# ADR-0057: A picture comes to the window as its bytes, which the shell fetches by the path that an answer gave, and the window holds at the address of a `Blob` while a part shows it

## Context

The screens show pictures that the API serves: a person's avatar, at the path that an answer gives as `avatar_url`, and a workspace's picture, at the path that it gives as `picture_url`. The copy of the contract serves each by an operation of its own, `GET /v1/public/avatars/{avatar_id}` and `GET /v1/public/workspace-pictures/{picture_id}`, whose answer of 200 is the picture's bytes, of `image/gif`, `image/jpeg`, `image/png` or `image/webp`, and whose `ETag` "names the bytes, which never change". `Acct-01-Profile.dc.html` says of the person's photo "Without one, your initials stand in", and `App-09-Settings.dc.html` of a workspace's picture "Without one, the name's first letter stands in".

What held before this decision:

- The window asks the network for nothing: a picture that a screen shows comes to it as the answer of a command, through the bridge (ARCH-01, ARCH-02, ADR-0013).
- The sender sends every request to the API (ARCH-03). The command `send` carries the operations whose answers that are no problem have no body or one of JSON: `xtask/src/types.rs` makes no request of an operation that gives other bytes.
- The content policy lets the window load pictures from the app's own files and from what the bridge hands it (SEC-03). Its `img-src` was `'self'` alone, which `xtask/src/settings.rs` held it to.
- No request carries `If-None-Match`, and the app keeps nothing of a picture on the device (SEC-19).

Four points are open: how the window names the picture that it asks for, how the bytes reach the window, in what form the page shows them under the policy, and how long the window holds them.

## Decision

- **The window asks for a picture by the path that the answer gave it,** through the command `plugin:shell|picture`. The shell reads the path as the path of one of the two operations with a universally unique identifier (UUID) in the form of RFC 9562's text in its parameter's place, and sends nothing of a path that it doesn't read so (SHELL-086). ARCH-04 says so.
- **The shell gives the window the picture's bytes as they came,** as the raw answer of Tauri's way between the halves, which the page got as an `ArrayBuffer` on Linux (SHELL-090). It does so where the answer is of 200, its `Content-Type` names once one of the four media types, which the copy documents for the operation, and its bytes start as a picture of that kind does. Any other answer ends as SHELL-022 and SHELL-023 say (SHELL-087).
- **The window makes a `Blob` of the bytes, which names no media type, and draws it into an image of the page at the `blob:` address that the page gives it,** before a part shows it at that address. The policy's `img-src` takes `blob:`, and `xtask/src/settings.rs` lets that source stand in `img-src` alone. Until a picture is drawn, and where its read or its drawing fails, the part shows what stands in for it, as the two boards draw where there is none: the initials of the person's name, and the first letter of the workspace's.
- **The window holds a picture once, by its path, while a part that shows it is drawn** (SHELL-088), and drops it, with its address, once none is, after the drawing under way (SHELL-089), so that a part that the same drawing draws in the place of the last one that showed it keeps it. A part that shows the picture after the window dropped it reads it again.

The other designs:

- **A scheme of the shell's own, which Tauri's `register_uri_scheme_protocol` serves, at whose address an `img` loads the picture.** The webview would fetch from the shell beside the bridge: a third way between the halves, which ARCH-01 doesn't have, and which no grant of SEC-04 names.
- **A `data:` address.** The policy would let the page load a picture from any text that its code writes, and the bytes would pass between the halves as text, a third longer. `components`' spec keeps `data:` out of the policy, for the checkbox's mark.
- **The bytes as text in base64, in JSON beside their media type,** of which the `Blob` would name the media type. That is a dependency more for the shell, and a third more bytes. The page's image tells a picture's kind by its bytes, as the sniffing of an image of the HyperText Markup Language (HTML) standard does, and SHELL-090's app test showed a picture of a `Blob` that names no media type drawn, on Linux.
- **Requests of the two operations, of types that `xtask/src/types.rs` makes,** by which the window would name an operation and an ID. The window would read the path that the answer gave into them, where the shell reads it once, with the copy's paths of the two operations.
- **The pictures held until the session ends, since their bytes never change.** A switcher opened again would show its rows' pictures at once. But the window would hold each picture that it showed in the session, with no bound but the session's end, and a member's avatar after another workspace opened (ARCH-13).

## Consequences

- The `shell` spec states the command (SHELL-086, SHELL-087), the pictures that the window holds (SHELL-088, SHELL-089), and the drawing of a picture at a `blob:` address under the policy, which an app test shows on Linux (SHELL-090).
- `profile` gives the window's frame the path of the person's picture (PROFILE-004), and `navigation`'s account's control shows it (NAVIGATION-019). The tile of `workspaces`' control shows the open workspace's picture, and the tile of each row of the switcher its workspace's (WORKSPACES-022).
- The switcher asks for the picture of each of its rows each time it opens, since the window dropped them as it closed.
- A picture whose read failed shows what stands in for it while a part that shows it stays drawn: the account's control, which stays while the window's frame does, shows the initials until the frame is drawn again or the person's picture changes. The shell's tries (SHELL-036) come before such a failure.

## Status

Proposed.
