# ADR-0007: A gap in the design is built from a general board, or waits for the owner

## Context

The design says what the client shows (ADR-0003). While an area is built from the contract and its boards, a working session meets something that no board of the area draws: a list while it loads, an answer of an operation that no screen has a place for.

Some of the design's boards are general: `Dlg-11-Pages-that-load.dc.html` says how a page that is made of sections loads or fails to, `App-02-Members-states.dc.html` that every list loads, fails and comes up empty as the one it draws, `Dlg-12-Failures-and-answers.dc.html` how a failure with nothing to fix is shown, `Dlg-06-Confirmations.dc.html` when a confirmation is asked and what it says, and `Motion-01-Rules.dc.html` how things move.

The alternatives were:
- to stop at every gap and ask the owner, which holds each area up for what a general board mostly answers already;
- to search the whole design for gaps before anything is built, which asks about screens long before the code that shows what is missing;
- to let the working session draw what is missing, which gives the client a look that nobody chose.

## Decision

Nobody searches the design for gaps beforehand. A gap that building shows is handled while the area is built, in one of two ways ([A gap in the design](../standards/README.md#a-gap-in-the-design)):

- **A general board answers it.** The working session builds it from that board, states it as a behavior of the area's spec, whose Boards section names the general board, and lists it in its report at its end.
- **It needs a look or a behavior that no board gives.** That piece waits. The working session opens an issue for the owner that says what is missing, and builds the rest of the area. What the client shows there is the owner's to decide ([Changing a rule](../standards/README.md#changing-a-rule)).

## Consequences

- Most gaps cost the owner one line of a report, and each is theirs to see.
- A piece that waits holds nothing else of its area up.
- A reviewer checks a behavior that fills a gap against the general board that its spec names.

## Status

Proposed.
