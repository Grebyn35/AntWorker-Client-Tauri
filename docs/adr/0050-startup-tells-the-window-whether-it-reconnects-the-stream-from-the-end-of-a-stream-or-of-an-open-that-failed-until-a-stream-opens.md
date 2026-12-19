# ADR-0050: `startup` tells the window whether it reconnects the stream, from the end of a stream or of an open that failed until a stream opens

## Context

`Nav-03-Sidebar.dc.html` draws the line `Reconnecting` in the sidebar, with the spinner, "While the live stream is down. It goes by itself. The rail keeps the spinner.", and `Desk-04-Update.dc.html` stands it above the line of an update. `Main.dc.html` says of `GET /v1/users/me/events`: "Opened once signed in. A quiet note in the sidebar while it reconnects."

`startup`'s part of the shell holds the stream: it opens it while the sender keeps a session's tokens, opens it again after each end, after the wait that STARTUP-015 or STARTUP-016 gives where one does, and passes its frames to the window (STARTUP-013 to STARTUP-016). It told the window nothing of a stream that ended, and the frames can't tell it: `stream.closed` comes only where the API ends the stream, and a stream whose connection ended, or that went quiet, sends no frame that says so.

The stream is not open at more moments than those of a stream that is down:

- The first open after a time in which the sender kept no tokens, as at the start or after a sign-in, goes as soon as the sender reads the store of secrets, before its first request (SHELL-030), or keeps a sign-in's tokens. The window draws the window's frame once its read of the session has ended, so that open may still be under way as the window's frame is first drawn.
- An open that the API refused for a step that the account owes waits for the step (STARTUP-016), while the window shows the step's screen (STARTUP-021), and the open after the step goes as the window's frame is first drawn, at once after the first such refusal with the same tokens (STARTUP-016).

Two things were open: when the line shows, in the terms of what the stream's loop reads, and how the window's frame, which is `navigation`'s, learns of it. ARCH-11 lets `navigation` use `shell`, `startup` and `components`, and the window's frame asks `shell` itself for the update that is ready (ADR-0049).

## Decision

- **The area reconnects the stream from the end of a stream, and from the end of an open that failed,** whether the stream read its `stream.opened` or not, and whatever the failure, but for a refusal of a step that the account owes, while the sender has kept tokens since those of the open. It reconnects it until a stream reads its `stream.opened`. A refusal of a step that the account owes ends it, and so does a time in which the sender kept no tokens. The sidebar shows `Reconnecting` while the area reconnects the stream.
- **The area tells the window each change** by a message, `reconnecting`, and answers the window's question for it through a command, `plugin:startup|reconnecting`, as `shell` tells the window of an update that is ready and answers its question (SHELL-012). The window's frame is drawn long after the start, so it listens for the message, and then asks.
- **The window's frame asks `startup` itself,** through `useReconnecting`, which `startup`'s index gives, as it asks `shell` for the update.

The other designs:

- **The line while no stream is open.** It would fade in at the start, after each sign-in, and as the app first shows after each step that the account did, wherever the open that goes then as it should is still under way as the window's frame is drawn, which no board draws, and `Main.dc.html` names the time "while it reconnects".
- **The line only after a stream that read its `stream.opened` ended.** Where the API refuses every open, as with `realtime.unavailable`, from a session's first open on, the sidebar would say nothing while no frame comes.
- **A refusal of a step as a time of reconnecting.** The line would fade in as the app first shows after each step that the account did, wherever the open after it is still under way as the window's frame is drawn.
- **The window's start listens for the message before its reads, and holds the state in a context that the window's frame reads.** The command would not be needed where the start listens before the stream first opens, but the window's frame would read a context that only `Start` gives, where it asks `shell` for the update itself.
- **The composition file gives the window's frame the state.** `startup` alone holds it, and ARCH-11 lets `navigation` use `startup`, so the composition file would only pass on a value that joins no two areas, as ADR-0049 says of the update.

## Consequences

- STARTUP-031 states when the area reconnects the stream, its message and its command, and NAVIGATION-015 and NAVIGATION-016 the line and the window's frame's question.
- The window's grants name `startup:allow-reconnecting` (SEC-04).
- The first open after a time with no tokens that gets no answer shows no line until it ends, within the 30 seconds that SHELL-024 gives its head.

## Status

Proposed.
