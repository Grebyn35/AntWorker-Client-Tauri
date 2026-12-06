# ADR-0017: Dependencies use the licenses of a list, and the installed app holds their notices

## Context

Which licenses the client's dependencies may use is the owner's decision ([Changing a rule](../standards/README.md#changing-a-rule)). The template has no license, and a product that starts from it may be closed, so a dependency must ask nothing of the product's own code.

A list of eight licenses that ask no more than their notice was the starting point: MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, 0BSD, ISC, Zlib and Unicode-3.0.

A Tauri app can't be built on those eight alone. On 2026-12-06 a scratch app outside the repository was resolved, with `tauri` 2.13.0, its plugins for updates, one instance, opening pages, the file dialogs and the clipboard, and crates for the system's store of secrets and for requests. Its crates were read for Windows, for macOS on both kinds of chip, and for Linux: 404 crates for Linux, 332 for Windows and 334 for each of the two macOS targets. Outside the eight licenses they held:

| License | Crates | Brought by |
|---|---|---|
| MPL-2.0 | `cssparser`, `cssparser-macros`, `dtoa-short`, `selectors`, `option-ext` | `tauri` itself |
| CDLA-Permissive-2.0 | `webpki-roots` | The crate for requests, and the plugin for updates |
| BSL-1.0 | `clipboard-win`, `error-code` | The plugin for the clipboard, on Windows |

The two typefaces that the client takes of the kit are under the SIL Open Font License 1.1, OFL-1.1 (ADR-0003).

Each of these four licenses lets its part be passed on inside a closed product. MPL-2.0 asks two things more than its notice. Changes to its own files stay under it. And whoever passes the files on in a built form "must inform recipients of the Executable Form how they can obtain a copy of such Source Code Form".

Most of the licenses ask that their text, and where they have them their notices, go with a copy. The license of the typefaces lets them be bundled with software "provided that each copy contains the above copyright notice and this license". The MIT license asks that its notice "be included in all copies or substantial portions". The Apache License asks a redistribution for a copy of the license, and of a `NOTICE` file where the work has one. An installer is such a copy.

The alternative was a list with MPL-2.0 and OFL-1.1 alone beside the eight, which leaves out the two licenses that other choices of crates could avoid, and narrows the choice of crates for certificates and for the clipboard.

## Decision

- **A dependency is under a license of the list:** MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, 0BSD, ISC, Zlib, Unicode-3.0, BSL-1.0, CDLA-Permissive-2.0 and MPL-2.0, and OFL-1.1 for a typeface (CODE-11). Any other license is a change of the list, and the owner's.
- **The installed app holds the license text and the notices of every third-party part that it is built from or carries** (CODE-12): the dependencies of both halves that reach the app, the typefaces, the icons, and the kit that the tokens and the components come from. For a part under MPL-2.0 they say where its source is had.

## Consequences

- While the client changes no file of a crate that is under MPL-2.0, that license asks of it the notice, and the word of where the crate's source is had. A changed file of such a crate would have to stay under that license.
- The list holds for each third-party crate that a build of the shell compiles, a crate that only runs during the build among them, for each third-party package whose code the window's bundle holds, and for each third-party part that the client holds as its own files. A package that only runs while the window is built reaches no bundle, and the list doesn't bind it.
- What one kind of installer carries beyond what the app is built from, such as libraries of the system, is known once the third step of [the plan](../plan.md#the-steps) builds the installers. CODE-12 covers it, and a license of it that asks more than its notice comes to the owner then.
- The notices in an installer come from two places: what the build resolved, for each part that comes as a dependency, and license texts in the client's own source, for each part that the client holds as its own files, such as a component that was taken as source (ADR-0003). None comes from `design/licenses/`, which the app's build doesn't read (ADR-0011).

## Status

Accepted.
