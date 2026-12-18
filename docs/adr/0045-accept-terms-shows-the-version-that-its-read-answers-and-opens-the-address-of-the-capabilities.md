# ADR-0045: Accept terms shows the version that its read answers, and opens the address of the capabilities

## Context

Accept terms is the third step that an account owes before the app: a session whose `terms_acceptance_due` is `true` owes the acceptance of the terms of service in force, which the API refuses no request for, so the app holds the step itself (`Flow-01-Sign-up.dc.html`, "Decisions"). The screen names the version that it accepts, links to the terms, and accepts that version by `POST /v1/users/me/terms/accept`, which refuses one that is no longer in force with `accounts.terms_version_not_current` (`Screen-10-Accept-terms.dc.html`, "Changed again while open": "The app has read the newer version").

Two answers name the version and the address of the terms: the capabilities' `terms_of_service`, which the window reads at its start and again where a feature is off (STARTUP-022), and `GET /v1/users/me/terms`, which answers them with when the account accepted the version in force. `Inv-02-Signing-in.dc.html` gives Accept terms the second: "Shows the version, a link to read them, and the date accepted". SEC-07 lets the shell open the address that the capabilities gave alone: the read's `url` is another answer's. ARCH-13 has one area hold a thing that operations of more than one area give, and the capabilities are `startup`'s, where `GET /v1/users/me/terms` is `sign_in`'s.

The designs were:

- **The read's version, the capabilities' address, and the capabilities read again where the two versions differ.** The screen reads the terms as it shows, and again after `accounts.terms_version_not_current`, as a page loads (UI-08). The shell opens the address of the last capabilities that it read (SHELL-072).
- **The capabilities alone, read again as the screen shows and after the refusal.** One answer names the version and the address. It takes an area's ask of the window to read the capabilities and wait for the read, and leaves `GET /v1/users/me/terms` to Your data, against the board.
- **The read alone, the shell opening the read's `url`.** One answer again, against SEC-07, whose change is the owner's.

## Decision

**The read's version, the capabilities' address, and the capabilities read again where the two versions differ.** Accept terms sends `GET /v1/users/me/terms` as it shows, and shows and accepts its `version` (SIGN_IN-047, SIGN_IN-048, SIGN_IN-050). After `accounts.terms_version_not_current` it reads the terms again (SIGN_IN-051). Where a read's `version` differs from the capabilities' that the window holds, the screen asks the window to read the capabilities again (SIGN_IN-054, STARTUP-029), so that the address that `Read the Terms of Service` opens is of the capabilities that name the version in force. ARCH-13 says how each of the two answers is held, and how the capabilities come to name the version that the screen shows.

## Consequences

- Until the capabilities read again have answered, or where that read fails, `Read the Terms of Service` opens the address of the capabilities that the window held, whose version the screen doesn't show.
- A read whose `accepted_at` is a time says that the session that the window holds is old, which a read of the session again settles (SIGN_IN-048).
- Where the capabilities that the window holds name no terms of service, Accept terms doesn't show (STARTUP-025), as the feature of a step that the deployment offers no more: the API's `terms_acceptance_due` is `true` only while the deployment names its terms, so that is a session or capabilities that the window read at different times.

## Status

Accepted.
