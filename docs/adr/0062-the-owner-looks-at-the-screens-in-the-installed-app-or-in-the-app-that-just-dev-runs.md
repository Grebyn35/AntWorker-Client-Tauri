# ADR-0062: The owner looks at the screens in the installed app, or in the app that `just dev` runs

## Context

ADR-0006 has the owner accept how the screens of a step or an area look, and says where they look: "What was built reaches the owner's installed app as an update. The owner looks at it beside its boards, in the light and the dark theme". This decision changes the first of the two sentences.

The installed app of a release of the template reaches no API. Its installers name `https://api.invalid`, which never resolves, until a product sets its own address with `just api-address` (OPS-08). So the installed app shows that the server can't be reached, and none of the screens that a person meets once the capabilities are read.

`just dev` runs the app of the working tree against an API at `http://127.0.0.1:8080` ([Running the app against an API](../operations/ci.md#running-the-app-against-an-api)), with the same screens, from the same code.

## Decision

The owner looks at what a step or an area built in their installed app, or in the app that `just dev` runs, against an API that serves the contract. The owner chose so, and what they accept so is accepted.

The rest of ADR-0006 stands: the states and the words of a screen, the one look at what a step or an area built, beside its boards, and the yes, which is written into the issue of that step or area.

The other design: the installers of the template's releases name the owner's server, so that the installed app shows each screen. They named it once, and the owner had it taken out, since that server is their own, for trials, and has nothing to do with the template.

## Consequences

- The owner's look waits for no release.
- What only an installed app shows, such as the line that says an update is ready (SHELL-011), the owner doesn't see in the app of `just dev`.
- The plan still ends a step with releases where its entry says so.

## Status

Accepted.
