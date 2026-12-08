# ADR-0023: The foundation is listed and decided before the areas that stand on it

## Context

The plan's lists come from what the client does: the contract's operations, put into areas by the inventory board of the design that names each one, the boards themselves, and the table On the device. The second step placed each line of that table in an area, and wrote the rules. No step read those places against what more than one area stands on, or listed the other questions that cut across the areas, and several of those are left to the step whose first screen needs them: rows of the coverage map name the fifth step for the language of the window's words, the API's address and the window's menu, among others.

Two cases were found on 2026-12-08, each by a question of the owner's:

- The sending of telemetry is in `your_data`, the area of the screen that holds the switch of the person's consent, because that screen's inventory board names the telemetry's operations. Each area records spans and metrics of its own, and ARCH-11 lets no other area use `your_data`.
- `Desk-04-Update.dc.html` draws a toast for an update that can't be put in place, over whatever screen is open, and no step of the plan names the part of the app that builds it.

ADR-0004 has each part of what `Desk-04-Update.dc.html` draws "built with the part of the app that the board draws it in". This decision changes that one point for two parts, and leaves the rest of ADR-0004 standing: the toast stands over whichever screen is open, and the line that the board draws under the panel of every screen before the app stands on the screens of two areas, so neither has one part of the app to be built with.

The template of the API that the contract comes from was planned the other way. Its first plan is in its commit 5b4082bd, of 2026-10-21, in `docs/MIGRATION.md` and `docs/inventory/`, which its last step deleted. It read each domain of the system that came before it, the foundation's among them, and decided 36 questions that cut across its modules before its first code: among them its model of errors, its trace IDs, its limits on requests, its keys of idempotency, its observability, its tests, its development on a machine and its fork model. It gave the mechanisms that every module stands on a module and a spec of their own, which its thin slice built with its first features. After the slice and its rule fixes, someone new to its code added a small feature from its documents alone, and what slowed them was taken away. The reading of that template item by item (#27) read a later commit, which holds no plan.

The alternatives were:

- to start the client again from nothing, which would make the plan from the same sources in the same way, and throw away what the third step built and its review read;
- to go on, and settle each question of the foundation where a step meets it, which is how the two cases above came about.

## Decision

- **The second step holds the foundation:** each mechanism that more than one area stands on, with what it guarantees, the area that holds it and the step that builds it, decided before the fourth step begins. It is listed from fixed lists: the contract's conventions, the general boards of the design, the lists of the coverage map, and the 36 decisions of the API's template, as a list of what to ask.
- **A part of the foundation lives in an area that each area which uses it may use** (ARCH-11). The architecture lists the parts, with the area of each and the spec that states it, and the plan says which step builds each.
- **Each decision is written into its home** (DOC-07): a rule, the architecture, the plan, or an architecture decision record. A behavior enters its area's spec with its test (DOC-09), when the step that builds it brings both.
- **What the first three steps wrote and built is read against the foundation.** A rule, a part of the architecture or of the plan, a spec, or code that doesn't follow a decision of the foundation is rewritten in the second step to follow it, as it would read had the foundation come first, and not patched beside it.
- **A working session that meets a question of the foundation that these documents don't answer** settles it first, in a change of its own to those documents, before the change that builds on it, and puts a guarantee to the owner as "Changing a rule" in the standards README says. Which library or tool a part uses is still chosen when the part is built.
- **The sixth step ends with a test by someone new to the code,** who adds a small area from the documents and the guide alone. What slows them is fixed, by taking something away where that can be done.

## Consequences

- The second step's issue opens again, and the step is done once the foundation is decided and its review is complete. The rest of the third step waits for none of it, and the fourth step waits for all of it.
- The sending of telemetry is the `shell` area's, which every area that records telemetry may use, and so are the toast of `Desk-04-Update.dc.html` and how the window shows each toast, and the line that the board draws under the panel of every screen before the app. This is the point of ADR-0004 that the Context names. The plan, the architecture and the coverage map say so, with the rest of the foundation.
- Each row of the coverage map that names a step for a question of the foundation names its decision once that is made.

## Status

Accepted.
