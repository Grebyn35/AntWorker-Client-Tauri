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

- **Every operation and every frame has an area.** [The plan](../plan.md#the-areas) gives each one to one area, and that area's spec says, in behaviors, what the client does with it, unless the client leaves it unused.
- **Coverage is a check.** Each operation and each frame of the copy stands in one of three places: the plan's row of its area, at first; the Contract section of its area's spec, from the change that brings a behavior of that spec that names it; or a list of what the client leaves unused, each with the reason, from the change that leaves it unused. A check fails on one that stands in none of the three, or in two.
- **A newer contract comes in as a change.** Replacing the copy makes the check name what the API added, and the change gives each one of those places.
- **A gap in the contract is the API's.** Where the contract doesn't say what the client needs, or building the client shows that the API lacks something, that becomes an issue for the API. A change of the client changes no API, and reads no API's code to fill the gap.

## Consequences

- The client's documents name operations, frames and schemas of the contract, and nothing of how an API is built (DOC-13).
- Which contract a build of the client was written against is read from the copy.
- A screen offers only what the copy documents, so what an API adds reaches no person until a change of the client takes the newer contract.
- The check exists from the plan's third step on, when the copy comes into the repository. It then finds each operation and each frame in the plan's rows, and passes. A behavior of its area's spec that names one moves it to that spec, and the plan's seventh step ends when the rows hold none. A behavior of another area may use an operation or a frame, and names it without moving it.

## Status

Proposed.
