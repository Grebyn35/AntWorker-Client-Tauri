# ADR-0010: Screens follow the API's capabilities, and no part is removed

## Context

A deployment of the API may be without some of what the contract documents: uploads of files, invitations, superadmins, the clients' telemetry, the sending of email, and users creating workspaces. The contract's operation `GET /v1/capabilities` answers which of those six features a deployment has.

The client works with every API that serves the contract (ADR-0002), also one where a feature is off. So it has to follow that answer while it runs, whatever else is decided. The design is drawn so: its inventory marks what belongs to a feature, and `Inv-12-Checks.dc.html` says of a row with such a mark that it "exists only while the deployment has it on".

A product could also want its client built without the screens of a feature it never has. The API's own repository does that for its parts, with a task that deletes a part's marked lines. When this was decided, that machinery marked 2,451 lines in 210 of its files, and 297 of its 1,161 commits named it.

The alternative was the same machinery in the client: marked lines, a task that removes a part, and a run of every check for each tested combination of parts.

## Decision

- **A screen follows the capabilities.** A screen, a row of a menu or an action that belongs to a feature shows only while the answer of `GET /v1/capabilities` has that feature on.
- **The client removes no part.** It has no task that builds it without an area, and no check that it builds so.
- **Each area's code is in a directory of its own,** which the architecture lays out. A product may delete one by hand. The template neither promises nor checks that the rest then builds.

## Consequences

- One build of the client serves deployments with different features.
- A product's app holds the code of the screens that it never shows.
- An area's spec states what a screen shows on each side of a feature that it depends on.
- No line of the client carries a marker of a part, and no CI job builds a copy of the repository without one.

## Status

Proposed.
