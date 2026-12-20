# ADR-0057: A picture comes to the window as its bytes, which the shell fetches by the path that an answer gave, and the window keeps at the address of a `Blob` while the window's frame is drawn

## Context

The screens show pictures that the API serves: a person's avatar, at the path that an answer gives as `avatar_url`, and a workspace's picture, at the path that it gives as `picture_url`. The copy of the contract serves each by an operation of its own, `GET /v1/public/avatars/{avatar_id}` and `GET /v1/public/workspace-pictures/{picture_id}`, whose answer of 200 is the picture's bytes, of `image/gif`, `image/jpeg`, `image/png` or `image/webp`, and whose `ETag` "names the bytes, which never change". `Acct-01-Profile.dc.html` says of the person's photo "Without one, your initials stand in", and `App-09-Settings.dc.html` of a workspace's picture "Without one, the name's first letter stands in".

What held before this decision:

- The window asks the network for nothing: a picture of the API's that a screen shows comes to it as the answer of a command, through the bridge (ARCH-01, ARCH-02, ADR-0013).
- The sender sends every request to the API (ARCH-03). ADR-0013 settled that one command sends any operation of the copy, which the window names, with parameters and a body in types that are made from the copy: this decision changes that point by a second command, whose request the window names by the path that an answer gave. The command `send` carries the operations whose request's body, where they take one, is of JSON, and whose answers that are no problem have no body or one of JSON: `xtask/src/types.rs` makes no request of an operation that gives other bytes.
- The content policy lets the window load pictures from the app's own files and from what the bridge hands it (SEC-03). Its `img-src` was `'self'` alone, which `xtask/src/settings.rs` held it to.
- No request carries `If-None-Match`, and the app keeps nothing of a picture on the device (SEC-19).

Four points are open: how the window names the picture that it asks for, how the bytes reach the window, in what form the page shows them under the policy, and how long the window holds them.

## Decision

- **The window asks for a picture by the path that the answer gave it,** through the command `plugin:shell|picture`. The shell reads the path as the path of one of the two operations with a universally unique identifier (UUID) in the form of RFC 9562's text in its parameter's place, and sends nothing of a path that it doesn't read so (SHELL-086). ARCH-04 says so.
- **The shell gives the window the picture's bytes as they came,** as the raw answer of Tauri's way between the halves, which the page got as an `ArrayBuffer` on Linux (SHELL-090). It does so where the answer is of 200, its `Content-Type` names once one of the four media types, which the copy documents for the operation, and its bytes start as a picture of that kind does. An answer of 400 or more ends the request as SHELL-022 and SHELL-023 say, and any other with a failure of the kind `undocumented` (SHELL-087).
- **The window makes a `Blob` of the bytes, which names no media type, and draws it into an image of the page at the `blob:` address that the page gives it,** before a part shows it at that address. The policy's `img-src` takes `blob:`, and `xtask/src/settings.rs` lets that source stand in `img-src` alone. Until a picture is drawn, and where its read or its drawing fails, the part shows what stands in for it, as the two boards draw where there is none: the initials of the person's name, and the first letter of the workspace's.
- **The window keeps each picture once, by its path, in `HeldPictures`, which its composition file draws around the window's frame** (SHELL-088, SHELL-089, SHELL-091). It reads a picture once while it keeps it, with at most 6 reads under way at once. It keeps a picture that no part shows any more, within 20 mebibytes (MiB) of the bytes of those that no part shows, past which it drops the one that a part last took the longest ago. It drops a picture whose read failed once no part shows it, so that the next part that shows it reads it again, and every picture as the window's frame goes, as at a sign-out. The bytes behind a picture's path never change, so a picture that it keeps is never out of date: a new picture comes at a new path.

The other designs:

- **A scheme of the shell's own, which Tauri's `register_uri_scheme_protocol` serves, at whose address an `img` loads the picture.** The webview would fetch from the shell beside the bridge: a third way between the halves, which ARCH-01 doesn't have, and which no grant of SEC-04 names.
- **A `data:` address.** The policy would let the page load a picture from an address that markup or a stylesheet names, with no script, and the bytes would pass between the halves as text, a third longer. The policy keeps `data:` out, as `xtask/src/settings.rs` holds it, which is why `components`' spec makes the checkbox's mark a file.
- **The bytes as text in base64, in JSON beside their media type,** of which the `Blob` would name the media type. That is a dependency more for the shell, and a third more bytes. On Linux, the page's image told a picture's kind by its bytes, as the sniffing of an image of the HyperText Markup Language (HTML) standard does: SHELL-090's app test showed a picture of a `Blob` that names no media type drawn there. What the webviews of macOS and Windows do is an open design question of the `shell` spec.
- **Requests of the two operations, of types that `xtask/src/types.rs` makes,** by which the window would name an operation and an ID. The window would read the path that the answer gave into them, where the shell reads it once, with the copy's paths of the two operations.
- **A picture held only while a part shows it.** The window would hold the least. But the switcher would ask for its rows' pictures again each time it opened, up to 50 at once, and a person who opened and closed it again and again would send as many requests each time, which a deployment's limits may refuse with `request.rate_limited`.
- **The pictures held until the window's frame goes, with no bound.** The window would hold each picture that it showed while the window's frame is drawn, however many and however large.

## Consequences

- The `shell` spec states the command (SHELL-086, SHELL-087), the pictures that the window holds and keeps (SHELL-088, SHELL-089), the drawing of a picture at a `blob:` address under the policy, which an app test shows on Linux (SHELL-090), and the pictures that go with the window's frame (SHELL-091).
- `profile` gives the window's frame the path of the person's picture (PROFILE-004), and `navigation`'s account's control shows it (NAVIGATION-019). The tile of `workspaces`' control shows the open workspace's picture, and the tile of each row of the switcher its workspace's (WORKSPACES-022).
- A row of the switcher asks for its workspace's picture where the window keeps none of its path, 6 at a time, and a row drawn while the window keeps it shows it as it is drawn, with no ask.
- The avatars that `members`' list of a workspace shows are of that workspace, whose pictures ARCH-13 drops when another workspace opens, which a `HeldPictures` around the window's frame alone doesn't.
- A picture whose read failed shows what stands in for it while a part that shows it stays drawn: the account's control, which stays while the window's frame does, shows the initials until the window's frame is drawn anew, as after a sign-in, or the person's picture changes. The shell's tries (SHELL-036) come before such a failure.

## Status

Accepted.
