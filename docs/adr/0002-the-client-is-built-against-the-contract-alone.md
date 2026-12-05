# ADR-0002: The client is built against the contract alone

## Context

The client is a desktop app for an API of workspace-based products. The API and the client are separate products. The API publishes one contract, an OpenAPI document named `openapi.json`: each operation with its requests, its answers and their error codes, and, in its event catalog, each frame of the stream of server-sent events. Any client that follows the contract can take this one's place, and this client should work with every API that serves the contract.

When this was decided, the contract, at version 0.1.0-rc.12, held 89 operations and 38 frames.

A client that is written from how one API is built comes to rely on what the contract doesn't promise. A client whose use of the contract is tracked by hand falls behind the contract as it grows, and nothing says so.

The alternatives were:
- an inventory document that lists what the client uses of the contract, kept by hand, which is a second copy of the contract that drifts from it;
- the API's own specs and code as a source beside the contract, which ties the client to one API.

## Decision

The repository keeps a copy of the contract, and the client uses what that copy documents, and nothing else of an API.

- **Every operation and every frame has an area.** [The plan](../plan.md#the-areas) gives each one to one area, and that area's spec says, in behaviors, what the client does with it.
- **Coverage is a check.** A check fails on an operation or a frame of the copy that no behavior names. The client may leave one unused only by a line in a list of its own that the check reads, with the reason.
- **A newer contract comes in as a change.** Replacing the copy makes the check name what the API added, and the change gives each a behavior or a line in that list.
- **A gap in the contract is the API's.** Where the contract doesn't say what the client needs, or building the client shows that the API lacks something, that becomes an issue for the API. A change of the client changes no API, and reads no API's code to fill the gap.

## Consequences

- The client's documents name operations, frames and schemas of the contract, and nothing of how an API is built (DOC-13).
- Which contract a build of the client was written against is read from the copy.
- A screen offers only what the copy documents, so what an API adds reaches no person until a change of the client takes the newer contract.
- The check exists from the plan's third step on, when the copy comes into the repository. The specs' Contract sections are what it reads ([spec README](../spec/README.md#sections)).

## Status

Proposed.
