# ADR-0012: The plan's last step deletes the design

## Context

ADR-0011 put the design's export and the kit into the repository, under `design/`, as a reference that the client is written from. It gave one reason that reaches past the building of the client: "A product that starts from the template wants to see what each screen was built from." It didn't say how long the design is in the repository.

This decision changes that one point of ADR-0011, and leaves the rest of it standing: where the design is, what of it is left out, that it is a reference, and that nobody changes its files.

While the client is built, the boards say what a screen shows, and each area's spec names them (ADR-0003). Once an area is built, its spec and its tests say what its screens show, and the owner has accepted how they look (ADR-0006). From then on the boards are a second description of the same screens. A product changes its screens, and may change the whole look (ADR-0014), and its boards would go on drawing the template's.

The plan's last step already deletes two things that are the template's own while the plan runs: the plan, and the comparison of the components with the kit's previews (ADR-0003).

The alternative was to keep `design/` in the release candidate, so that a product gets the boards. They would describe a design that the product is free to leave, in files that nothing checks against the product's screens.

## Decision

The plan's last step deletes `design/` whole: the export, the kit, the license texts and its README. It does so before the release candidate, as it deletes the comparison with the kit's previews (ADR-0003).

- **Until that step, everything that reads `design/` keeps it:** the specs, the rules that name a board, the reviews, and the comparison with the kit's previews.
- **The change that deletes `design/` rewrites what names it.** Each spec loses its Boards section. The rules and the documents that name a board, or say how a gap in the design is handled, are rewritten so that they say in their own text what the board gave them, but for the architecture decision records (ADRs), which keep their text once they are accepted (DOC-10).
- **What the app ships of the kit stays.** The tokens' values and the typefaces are in the client's own source, or come to it as a package (ADR-0011), the license notices of what the app is built from are in its installers (ADR-0017), and none of them is a part of `design/`.

## Consequences

- From the release candidate on, the client's code, its specs and its rules are what says what a screen shows, and a product starts with those alone.
- The design stays in the repository's history, where it has been public since the commit that brought it.
- A change to how a screen looks starts as a change of the design only while the design is in the repository. After it, such a change is a change of the code.
- The way that a gap in the design is handled (ADR-0007) ends with the design: after it, what a screen shows where nothing is written is decided as any change to what the client guarantees.

## Status

Accepted.
