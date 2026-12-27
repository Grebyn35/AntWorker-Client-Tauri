# ADR-0072: The probe before an area's review reads what the building of the area wrote, wherever it stands, and a run is read whole

## Context

ADR-0058 has the probe before the first pass of an area's review read the files of the area's own directories, with `src/main.ts` and the shell's composition file where the scope holds them. The review reads more: the files of the area's directories, and each other file that the commits which built the area's part changed ("Reviews" in the standards README). An area stands on the ones built before it, so its building writes in their directories too. The building of `workspace_files` wrote 1340 lines of code in the 9 files of its own directory, and 3197 in 45 files elsewhere, most of them of `shell`. The working session that built it probed many of those others by its own choice, and nothing said which it left out.

On 2026-12-27, each line of the window's code was held against the last probe that had read its file, and each of the 1327 mutants that cargo-mutants 27.1.0 lists of the shell against those that a probe had made since the first one. Left were lines of 9 files of the window, nearly all of them written by the building of `workspace_files`, and 18 mutants of the shell, 2 of them of a function that the sixth step had changed:

- **Of the window,** Stryker 10.2.0 made 102 mutants of those lines, and 5 failed no test. One was a part that no test showed: the start waits until the window listens for each of the shell's messages before it reads anything (STARTUP-023).
- **Of the shell,** the 16 others stood in `src-tauri/src/shell/saves.rs`. They had been made, in one of the 12 shards of the run after the last pass of #99, the review of `workspace_files`, and nobody had read that shard. It held 24 mutants, of which 5 outlasted their time and 2 failed no test. The 2 were of one part that no test showed: what was copied of a file beside its place goes as the app ends (SHELL-139).

No test had failed on either, and both looked like parts that the app held. The review of this decision found that it didn't hold the second whole: a file that came whole in the moment in which the app ended was copied beside its place all the same, and stayed there. That was a defect of the app. So the counts that ADR-0071 gives of the run after #99's last pass are of 11 of its 12 shards: the shell's mutants were 282 and not 258, the run's 1612 and not 1588, and the parts that no test failed on 5 and not 4. The fifth stood on lines that the review's fixes had written, as three of the others did, which is what ADR-0071 decided from.

## Decision

- **Before the first pass of a review whose scope holds the code of an area,** the probe reads the files that ADR-0058 names whole, those of the area's directories, with `src/main.ts` and the shell's composition file where the scope holds them, and in each other file of the window's and the shell's code the lines that the commits which built the area's part wrote. The types in the directories `contract/` stay out, as there. Such lines are given to the tools as ADR-0071's probe gives them its own.
- **A run of several shards is read once each of them is:** the mutants in the shards' lists, added up, are as many as cargo-mutants lists with the same arguments, less those that a shard which stopped never ran, which a run of their own makes.

The `conformance-review` skill says how for both. The rest of ADR-0058 stands.

The other designs:

- **The other files whole.** Most of their lines were read by the probe of the area whose directory they stand in.
- **Those lines left to the probe after the last pass** (ADR-0071). It takes what the review's fixes wrote, and the reviewers would look by reading for what a tool lists.
- **A comparison of all the code with every run, as on 2026-12-27, before each review.** It needs the report of each run, which the repository doesn't hold (ADR-0058), and which CI deletes after a time.

## Consequences

- The probe before the review of an area that writes much elsewhere takes longer. The 102 mutants of the window took 40 minutes. The first run of the tests was 10 of those, and 41 of the mutants stood at the top level of a module, as the texts of an area do, each of which runs every test.
- What an area's building wrote elsewhere is probed in that area's review, and not only once another area's review reads the file.

## Status

Proposed.
