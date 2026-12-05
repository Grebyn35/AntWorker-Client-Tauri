# ADR-0011: The design and the kit are in the repository, as a reference

## Context

The design and the kit are what the client's screens and components are written from (ADR-0003). A spec names the boards that draw its area, a reviewer opens them to check a screen's states (DOC-14), and while the plan runs a test compares a component with the kit's preview of it. A product that starts from the template wants to see what each screen was built from.

Both existed as files that the repository's owner held, outside the repository: an export of the design, whose 144 files hold 5.6 megabytes (MB), and the kit, whose 337 files hold 8.9 MB.

The kit's README says what it is made of: a kit of components named Beautiful UI, under the MIT license, at its commit `44a274e`; components added through HeroUI's headless parts on React Aria Components, which their repositories give under the Apache License 2.0; icons of the iconoir set, under the MIT license; and the typefaces Inter and JetBrains Mono, each under the SIL Open Font License 1.1. Its stylesheet is Tailwind CSS's output, and both it and the export hold copies of React, each under the MIT license. All of these may be passed on with their license texts. The boards are the owner's own work.

One file of the export is neither: `_runtime/support.js`, the design tool's own program, a part of what the export's README says runs its pages in a browser. It states no license.

The repository is public. What is pushed to it can be copied by anyone before it is ever taken back.

The alternative was to keep both outside, in a private place. Then no check in CI could compare a component with the kit, and nobody but a working session on the one machine that holds the files could follow a spec to its board.

## Decision

The design's export and the kit are in the repository, under `design/` (DOC-05):

- `design/export/`: the export as the design tool wrote it, without `_runtime/support.js`.
- `design/kit/`: the kit as it was exported.
- `design/licenses/`: the license texts of what the kit is made of.
- `design/README.md`: what each of these is, what the export lacks, and which license covers which part.

They are a reference (ADR-0003). The app's build reads no file of `design/`: what the client takes of the kit as it is (ADR-0003) is in the client's own source, or comes to it as a package. A working session changes no file of the export or the kit: a newer export or a newer kit replaces its directory whole, a newer export again without `_runtime/support.js`.

## Consequences

- A spec names a board by its file in `design/export/`, and the name resolves for every reader of the repository.
- The design is public from the commit that brings it.
- The way of viewing a board that the export's README gives counts on the design tool's program, which is not there. A board is read as text: its markup, and its data in a script element.
- The kit's compiled script may hold libraries that its README doesn't name, whose license texts `design/licenses/` then lacks. `design/README.md` says so.

## Status

Accepted.
