# ADR-0005: What the app does on the device

## Context

Most of what the client does is a call to the API and a screen that shows the answer, which the contract and the design give it (ADR-0002, ADR-0003). The rest is what a desktop app does on the device: where it keeps a session's secrets, who makes its requests, how it signs in through a provider, what it sends about the device. Neither the contract nor the screens' boards list that.

The client that came before this one is the one place that did. Its shell was read once for this decision, as code and not as its documents, which claim in places what its code doesn't do. It registered 55 commands for its window, and its shell sent the window messages of 5 kinds. It had no updater, wrote one file, an ID of its installation, and kept nothing else on the device but one entry in the system's store of secrets.

Three things it did were weighed against keeping them:

- **A circuit breaker and a retry budget, shared by every request.** It counted its last requests, 100 at most, and once more than half of at least 10 had failed, every request failed at once for 30 seconds. It counted an answer that refuses a request, such as one to an input that the API doesn't take, as a failure too, so a person's own mistakes could stop every call. A breaker protects a server from a process that many callers share, and this process has one person.
- **Trace-context headers on every request,** with the user's ID and the workspace's ID in their baggage, sent whether or not the person had agreed to telemetry. The contract documents no such header.
- **A device ID made from the system's own machine ID.** Every app built from the template derived the same value on one machine. The contract asks for "an ID the client keeps for its installation".

## Decision

[On the device](../plan.md#on-the-device) in the plan lists what the client does on the device. Against the earlier client, it is this:

| The earlier client | The client | Why |
|---|---|---|
| Kept the session's tokens in the system's store of secrets, on Windows, macOS and Linux, and never gave the window a token | Kept | |
| Kept the user's email address, name, workspace and permissions in that entry too | Changed: the store holds the session's tokens and the device tokens, and no copy of what the API gives again at each start, such as the name, the workspace and the permissions | The store holds what the app can't read again. The rest is read from the API at each start, and the copy in the store went stale when the workspace changed |
| Took up a stored session at its start, refreshed its tokens before they expired, and removed them when the session ended | Kept | |
| Showed the sign-in screen when the API couldn't be reached at its start, though the store held a session | Changed: says that the API can't be reached, and offers to try again | `Screen-02-Start-up.dc.html` draws it |
| Made every call to the API from the shell, over HTTPS alone but for a loopback address in a development build | Kept | |
| Let the window fetch the pictures that it shows, a provider's icon from any host among them | Changed: the shell makes those requests too | One place holds the network's settings and the tokens, and the window can be refused every address |
| Exited at its start when it was built with no address of an API, without a word on Windows | Changed: such a build fails as a build | A person never meets it |
| Tried a request again after a failure on its way, with one idempotency key for the tries | Kept | |
| Gave two calls of one operation that ran at once the same idempotency key | Changed: each action has a key of its own | Two actions are two requests to the API |
| A circuit breaker and a retry budget | Left out | Context |
| Trace-context headers and their baggage | Left out | Context. If the client's traces should join the API's, the contract has to say how, which is an issue for the API (ADR-0002) |
| Held one stream of server-sent events (SSE) in the shell, took it up again from the last frame's ID, and passed its frames to the window | Kept | |
| Ended the stream for good on any answer but a success, until the next refresh of the tokens | Changed: what follows each answer is a behavior, from the contract's list of the stream's answers | [Spec README](../spec/README.md#what-a-spec-is-written-from) |
| Signed in through a provider in the system's browser, with a listener on a loopback address for the answer, and added a provider to an account the same way | Kept | |
| That listener took any path that began as its own did, by any method | Changed: it answers the one request of its sign-in | It is open to every program on the device while it listens |
| Sent the device's name with a sign-in | Kept | The contract's `device_name`, which the design's list of devices shows |
| Sent a hash of the system's machine ID as the device's ID | Changed: an ID that the app makes for its installation and keeps, which the file that the earlier client wrote for telemetry already was | Context |
| Sent telemetry to the API only while the person had agreed | Kept | |
| Logged to the standard output, a panic and the window's uncaught errors among it, and wrote no log file | Kept | |
| Ran as one instance, and brought its window to the front at a second start | Kept | |
| One window, at 800 by 600, whose content policy allowed inline scripts and a development server's addresses in every build, and which could call every command | Changed: the design's sizes, a policy that allows the app's own code alone, and commands granted one by one | `Desk-01-Window.dc.html`, and a window that can do no more than its screens need |
| Opened the system's file picker for a picture, copied values to the clipboard, and opened pages in the system's browser | Kept | |

What the design adds on the device, which the earlier client lacked, is in the plan's list too: the updater (ADR-0004), the theme, the folded sidebar and the last workspace kept on the device, a file picked for an upload, and a download saved where the person chooses and taken up again where it broke.

The earlier client was built as installers for Windows, macOS and Linux. Which systems the client is built for, and as which kinds of installer, is a decision of its own, and no part of this one.

## Consequences

- The plan's second step says where each duty lives in the code, and each enters its area's spec as behaviors when it is built.
- The earlier client isn't read again: from here on, the plan and the specs say what the client does on the device.
- A request that keeps failing is bounded by the number of its tries and by what the API's answers ask, and nothing stops the requests beside it.

## Status

Proposed.
