---
name: handoff
description: Ends a working session so the next one, on any machine, starts from the repository and its issues alone. Writes each fact the working session learned into its home (DOC-07), removes what the working session's changes made untrue, brings the issues up to date, commits once the repository's checks pass, then pushes `main`. Use it before the last commit of every working session, and whenever the owner asks to wrap up.
---

# Handoff

A working session ends with every fact it learned in its home, and nothing it changed contradicted anywhere else. DOC-07 lists the homes; read it before step 1, and apply it as written.

1. **List what the working session learned or decided:** rule changes, behaviors, designs, decisions, open questions, built code that doesn't follow a rule yet, proposals, and lessons about the codebase. Include what was only said in conversation, such as a decision the owner made.
2. **Write each into its home.** Rewrite the surrounding text so it reads as one description (DOC-01). A decision between valid designs goes into the rules, the specs and the plan it settles, and its record into an architecture decision record (ADR), as DOC-10 and "Changing a rule" in the standards README say; never into an issue alone.
   - A lesson about the codebase goes into the repository, in its home under DOC-07: usually a doc comment or an inline comment where the code is, a rule, or `CLAUDE.md` for a rule of how a working session works. A working session's memory stays on one machine, so it never holds the only copy.
   - The reasons and the evidence go into the commit message.
3. **Remove what became untrue.** For each name, ID, setting or behavior the working session changed, search the documents and comments for other statements about it, and rewrite or delete each one the change made untrue, but in an accepted ADR, which keeps its text (DOC-10). Delete any count or status that a tool reports.
4. **Bring the issues up to date.** Open one for built code that doesn't follow a rule yet, for each defect that the working session found and leaves unfixed, for each proposal that waits, and for the other work that the working session leaves unfinished, with what the next working session needs to take it up. Each issue that the working session opens names the step that takes it, and has its place in the order of the work left that the step's issue holds, as `CLAUDE.md` says, and none of them waits for a time that nothing names. Write into its issue what the working session settled of a decision that stays open, and what waits on the owner. Close each issue that the working session resolved, a step's among them once the step is done, as the plan says when it is.
5. **Run the checks** that `CLAUDE.md` lists under Commands, fix what fails, and commit.
6. **Push `main`,** as `CLAUDE.md` allows, and watch the CI run that the push starts to its end. A run that fails is fixed, committed and pushed in the same working session when the fix is clear; otherwise the report says what failed.
7. **Report to the owner:** what the working session changed, what comes next, what waits on them, and how the CI run ended.
