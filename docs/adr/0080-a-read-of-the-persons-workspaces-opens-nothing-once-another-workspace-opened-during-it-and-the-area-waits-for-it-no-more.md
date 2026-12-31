# ADR-0080: A read of the person's workspaces opens nothing once another workspace opened during it, and the area waits for it no more

## Context

ADR-0055 settled that "One read of the person's workspaces is under way at a time", and that a frame which comes during one "is held until it ends". The person can open a workspace while such a read is under way: by the switcher, whose list is read by itself, or by creating one. The read then holds nothing as it ends, since the person has chosen. ADR-0055 leaves out what the area does for the workspace that they opened until then. As it was built, the area told whoever asked that no workspace was open for as long as any such read was under way.

That was no harm while only a frame and the bridge asked. The page Settings asks for the version of its workspace (WORKSPACES-026), a change gives its answer (WORKSPACES-027), and the person's own leaving waits for the next workspace (WORKSPACES-039). Each of them, asked of a workspace that opened during such a read, was told that none was open. This decision changes that point of ADR-0055, and leaves the rest of it standing.

## Decision

- **A read of the person's workspaces counts until another workspace opens,** and from then on opens nothing, says nothing of a workspace that went, and holds back nothing. What a frame, the bridge or a page asks of the workspace that opened begins at once, as where no such read is under way. A frame that came during the read acts as that workspace opens.
- **Another such read can begin beside one that counts no more,** as where the workspace that opened goes too. One that counts is under way at a time.
- **Who asked of the workspace that went before a read still waits for that read to end,** whether it counts or not, and is told then that the workspace went (WORKSPACES-018).

The other designs:

- **Each asker waits until the read has ended.** It keeps one read at a time, and was built first, for the page Settings alone (e668e03). Each asker needs a wait of its own, which has to end where a third workspace opens meanwhile, where the read fails, and where the one that went is opened again. The review of `workspaces` (#114) found four orders of events in which one of them waited for good or was dropped.
- **The switcher opens nothing while such a read is under way.** The person would wait for a read of which nothing on the screen speaks, and that a lost connection can hold for as long as the shell tries.

## Consequences

- WORKSPACES-013, WORKSPACES-015, WORKSPACES-017 and WORKSPACES-018 state it, and ARCH-13 has it beside the read again of a list. `Reads`, in `src/workspaces/reads.ts`, holds of each read of the person's workspaces which workspace went before it, and what waits for it.
- Two reads of the person's workspaces can be under way, and the API answers both.

## Status

Accepted.
