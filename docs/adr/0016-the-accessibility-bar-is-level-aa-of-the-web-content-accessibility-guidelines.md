# ADR-0016: The accessibility bar is Level AA of the Web Content Accessibility Guidelines

## Context

How far the client goes for a person who uses no pointer, a screen reader, or enlarged text is a guarantee, and the repository's owner sets it ([Changing a rule](../standards/README.md#changing-a-rule)).

The design says part of it. `Desk-02-Keyboard.dc.html` gives six rules for the keyboard and for focus, `Motion-01-Rules.dc.html` says that the system's setting to reduce motion means none, and `Desk-01-Window.dc.html` says that the window is never smaller than 1100 by 600, "so no screen needs a narrow layout". The kit's README says that the added components take their behavior and their accessibility from React Aria Components.

What was read for this decision, on 2026-12-06:

- **The Web Content Accessibility Guidelines (WCAG), version 2.2,** a recommendation of the World Wide Web Consortium (W3C), hold 31 success criteria at Level A and 24 at Level AA.
- **The European standard EN 301 549, version 4.1.1,** says in its clause 11 how those criteria apply to software that is no web page, and that the clause is the one for a web view inside an app: "The clause 11 'Non-web software' requirements are the appropriate requirements to be applied to these web views." The clause leaves out the criteria that speak of a set of pages, and asks in its clause 11.7 that the software follow the system's settings for accessibility.
- **Automated checks find part of the problems.** The documentation of axe-core, a checker that is widely used, says that it finds "on average 57% of WCAG issues automatically", and its list of rules has none for 32 of the 55 criteria.
- **Nothing published shows a screen reader working inside the three systems' webviews with Tauri.** The documentation of React Aria Components lists the screen readers and browsers that it is tested with, and no webview inside an app is among them.

The alternatives were:

- the design's board on the keyboard alone, with no standard named, which gives a product no level to start from;
- the same bar with a person's audit, with screen readers on each of the systems, before the release candidate, which no working session can carry out.

## Decision

- **The accessibility bar is Levels A and AA of WCAG 2.2, as clause 11 of EN 301 549 version 4.1.1 applies them to software that is no web page** (UI-11).
- **The bar leaves out success criterion 1.4.10, Reflow.** The window is never narrower than 1100, by the design, and no screen has a narrow layout.
- **Tests check what a test can.** Each state of a screen that a window test draws passes an automated accessibility check, and tests prove the keys and the focus (UI-10, UI-11).
- **The template claims no conformance.** No person has tested the client with a screen reader on the three systems, and the repository says so.

## Consequences

- A screen that breaks a criterion of the bar breaks UI-11, and a reviewer cites the criterion.
- Where a value of the kit's tokens fails a criterion, such as a contrast, the change is a change of the design, and the owner's (ADR-0003).
- A product that has to claim conformance has its app audited by a person, with the screen readers of the systems that it ships for.
- Leaving another criterion out is a change of the bar, and the owner's.

## Status

Proposed.
