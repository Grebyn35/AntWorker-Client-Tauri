# ADR-0036: A request carries the `traceparent` of its try's span while the shell may send its telemetry

## Context

ADR-0005 left out the trace-context headers that the earlier client sent on every request, with the user's ID and the workspace's ID in their baggage, whether or not the person had agreed to telemetry, since the contract documented no such header, and said that if the client's traces should join the API's, the contract has to say how. The copy of the contract documents a `traceparent` on each of its 89 operations: "A valid one makes the request's trace continue its trace, so the trace ID of the answer's `server-timing` is its own, and its flags change nothing of what the API records: the API samples the request's trace whatever they say, and the flags of the answer's `server-timing` are `01`" (PLATFORM-041). Each answer's `Server-Timing` gives the request's trace context, as `trace;desc=<traceparent>`, whatever the request carried.

The fifth step builds the sending of telemetry, with a span of each try of a request (SHELL-047), so whether a request carries the `traceparent` of its span, so that the client's span of a try and the API's spans of it are one trace, is decided now. This decision reads that point of ADR-0005 again, and leaves the rest of ADR-0005 standing.

A `traceparent` holds the trace's ID, the span's ID and the trace's flags, whose first says that the caller may have recorded the trace. The copy that this decision was first proposed from, the AntWorker API's of its release `v0.1.0-rc.13`, said nothing of what the API does with that flag, which might then have decided which of the API's traces are kept, so the proposal left the header out and linked each span to the API's trace of its try. The API's release `v0.1.0-rc.14` gave the sentence above (Grebyn35/AntWorker-API-Rust#106).

## Decision

- **A try that begins while the shell may send what it holds carries the `traceparent` of its span, with the flags `01`** (SHELL-056, SHELL-048): while the shell keeps a session's tokens, the deployment offers the telemetry, and the person of those tokens consents. No other request carries one: not a try that begins before the shell knows whether the person consents, nor one while they don't, nor a batch of the telemetry, nor a try for which the system's generator of random numbers gives no number, neither of which is a span (SHELL-047). So a request's headers hold nothing of the telemetry until the person has agreed to it, and the flags that say the span may be recorded go only with a try whose span the shell may send.
- **A span links to the API's trace of its try where the answer names another trace than the span's** (SHELL-047). A try that began while the shell held its span but knew nothing yet of the consent (SHELL-046) carried no `traceparent`, and the shell sends its span once the person consents: the link joins it to the API's trace.
- **The record of a line of the log about a try holds the IDs of the try's span** (SHELL-051), so that a query of a trace finds the client's lines of its tries beside its spans.

The other designs:

- **No request carries a `traceparent`, and each span links to the API's trace of its try,** which this decision was first proposed as. An operator then goes from a client's span to the API's trace by its link, and no query of one trace holds both the client's spans and the API's.
- **The `traceparent` on each try whose span the shell holds** (SHELL-046), whether or not it knows yet that it may send it. Each span that the shell sends is then in the API's trace of its try, with no link, but a request carries a `traceparent` before the person has agreed to the telemetry, and where they don't, the API's traces of the tries that the shell made while it asked name a parent span that the client never sends.
- **The `traceparent` on every request,** with the flags `00` where the shell holds no span of the try. The flags then say what the client recorded, and the API's traces of the tries that no span records name a parent span that the client never sends.

## Consequences

- The `shell` spec's SHELL-047, SHELL-051 and SHELL-056 say what a try carries and what its span and its line's record hold, and the architecture's [The API, through the shell](../architecture.md#the-api-through-the-shell) names the header.
- Where a span is not sent after its try carried its `traceparent`, as where a newer span took its place (SHELL-046), or the batch that held it failed (SHELL-050), the API's trace of the try names a parent span that the client never sent.
- The stand-in API continues the trace of a request's `traceparent` in its answer's `Server-Timing`, as the copy says the API does.

## Status

Accepted.
