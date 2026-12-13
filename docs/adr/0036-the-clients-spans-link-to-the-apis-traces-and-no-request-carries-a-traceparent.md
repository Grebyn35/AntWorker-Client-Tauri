# ADR-0036: The client's spans link to the API's traces, and no request carries a `traceparent`

## Context

ADR-0005 left out the trace-context headers that the earlier client sent on every request, with the user's ID and the workspace's ID in their baggage, whether or not the person had agreed to telemetry, since the contract documented no such header, and said that if the client's traces should join the API's, the contract has to say how. The copy of the contract now documents a `traceparent` on each of its 89 operations: "A valid one makes the request's trace continue its trace, so the trace ID of the answer's `server-timing` is its own; the request of one that isn't valid starts a trace of its own" (PLATFORM-041). Each answer's `Server-Timing` gives the request's trace context, as `trace;desc=<traceparent>`, whatever the request carried.

The fifth step builds the sending of telemetry, with a span of each try of a request (SHELL-047), so whether a request carries the `traceparent` of its span, and the client's spans and the API's are one trace, is decided now (the comment of 2026-12-12 in #5). This decision reads that point of ADR-0005 again, and leaves the rest of ADR-0005 standing.

A `traceparent` holds, beside the trace's and the span's IDs, the flags of the trace, whose first says whether the caller may have kept what it recorded of the trace, by which a tracer whose sampling follows its parent keeps a trace or drops it. The copy of the contract that this decision was proposed from, the AntWorker API's of its release `v0.1.0-rc.13`, said nothing of what the API does with that flag.

## Decision

- **No request carries a `traceparent`.** The window's request holds none, and the sender adds none.
- **The span of a try links to the API's trace of the try,** by the trace ID and the span's ID of the `traceparent` in its answer's `Server-Timing` (SHELL-047), so that an operator goes from the client's span to the API's trace, and from a line of the log, which holds the answer's trace ID (SHELL-026), to both.

The other designs:

- **The `traceparent` of the try's span on each request,** so that the API's spans of a request are children of the client's, in one trace. Its flag would have the client decide which of the API's traces are kept, where the API's sampling follows its parent, and the copy says nothing of whether it does: a flag that says kept on each request keeps each trace that a client starts, and one that says dropped drops them. A request that carries one while the person hasn't agreed to telemetry names a span that the client never sends.
- **The `traceparent` only while the shell may send its telemetry** (SHELL-048). It holds the flag's question, and a request's headers then depend on the person's consent.

## Consequences

- The `shell` spec's Design says that no request carries the header, and why, and the architecture's [The API, through the shell](../architecture.md#the-api-through-the-shell) names it beside `If-None-Match`.
- Where the API's contract comes to say what the API does with the flag, so that a client's `traceparent` doesn't decide which of its traces are kept, a later decision may give each request the `traceparent` of its span.

## Status

Proposed.
