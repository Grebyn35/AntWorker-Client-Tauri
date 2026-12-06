# ADR-0019: The app keeps a log file of a fixed size

## Context

ADR-0005 decided what the app does on the device, and kept one thing of the earlier client that this decision changes: "Logged to the standard output, a panic and the window's uncaught errors among it, and wrote no log file". This decision changes that one point, and leaves the rest of ADR-0005 standing.

ADR-0013 names a problem that the reading of the earlier client left for the architecture: a log on the standard output of a build that has no console of its own. The question is wider than that build. A person starts an installed app by its icon, and no run of this repository's has shown, on any of the three systems, where that leaves what the app writes to the standard output.

The app has one other way to carry a log off the device, its telemetry. It sends that only while the deployment offers it and the person has agreed ([On the device](../plan.md#on-the-device)), and the contract's three telemetry operations take a signed-in user. So no telemetry carries a failure at the app's start, or at a sign-in, when it happens.

The alternatives were:

- the standard output alone, with a build that has no console made to write to the terminal that started it, which helps only a person who starts the app from a terminal, and which no run has shown to work;
- a screen that shows the log, which the design doesn't draw.

## Decision

The repository's owner decided it on 2026-12-06.

- **The app writes its log to a file on the device,** beside the standard output.
- **The file never grows past a fixed size.** What is oldest in it goes first. The size is one setting, chosen when the log is built.
- **The file is under the rule of the rest of the log:** it holds no secret and no personal data (SEC-11), and each half writes to it through its one logger (CODE-15).
- **No screen shows the file or opens it.** The `shell` area's spec states where it is on each system.

## Consequences

- A person who meets a failure can send the file to whoever supports the product, also when the failure came before a sign-in.
- The file outlives a session, and it outlives the app on a system where removing the app removes nothing else. It holds the IDs that the API gave, as SEC-11 lets a log hold them, and no name.
- The file is one more thing that the app keeps on the device, with a line of [On the device](../plan.md#on-the-device) and a place in the threat model.
- A product that wants a way to the file from a screen adds it.

## Status

Proposed.
