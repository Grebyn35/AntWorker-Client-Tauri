# ADR-0015: The security bar is Level 2 of the thick client standard

## Context

The repository's owner sets the security bar ([Changing a rule](../standards/README.md#changing-a-rule)). A bar has to be a published list, so that a second reader checks the client against the same requirements (ADR-0001).

The client keeps a session's tokens on a device, sends what a person types to prove who they are, draws what an API gives it in a window, signs in through providers in the system's browser, and installs its own updates (ADR-0005, ADR-0004).

The standards of the Open Worldwide Application Security Project (OWASP) were read for this decision, on 2026-12-06:

- **The Application Security Verification Standard (ASVS), version 5.0.0,** "defines security requirements for web applications and services". It has no requirement about an installer, the signature of an update, a system's store of secrets, or what passes between a program and its window.
- **The Mobile Application Security Verification Standard (MASVS), version 2.1.0,** "is designed to evaluate the security of mobile apps".
- **The Thick Client Application Security Verification Standard (TCASVS), version 5.0.2,** "covers security requirements specific to thick client applications — software that executes locally on user-controlled endpoints", and names desktop applications on Windows, macOS and Linux among them. Its tables hold 132 requirements: 71 at Level 1, 50 at Level 2 and 11 at Level 3. It calls Level 1 "the minimum security standard that all thick client applications should achieve", and Level 2 appropriate for applications that "handle sensitive data", such as personal, financial or health data, "operate in enterprise environments, or face a moderately capable adversary". Level 3 is for an app on a device whose system can't be trusted. The standard is an incubator project of OWASP, and 73 of its requirements are marked as new in this version. None of its requirements names a webview, or a sign-in through a provider.

RFC 8252, a best current practice of the Internet Engineering Task Force (IETF), says how an app that is installed on a device signs in through a provider: in the system's browser, with the answer taken on a loopback address, and with a proof key for the code exchange.

The alternatives were:

- Level 1 of the thick client standard, which is less work in every step, and leaves a product that handles personal data to add the second level itself;
- no published standard, which leaves the client's own rules with nothing outside the repository to be checked against;
- the standard for web applications, as a deployment's API may use, most of whose requirements speak of a server.

## Decision

- **The security bar is Level 2 of TCASVS 5.0.2:** the 121 requirements of its Levels 1 and 2.
- **A requirement is left out only with its reason.** A map in `docs/operations/` gives each requirement of the bar the rules and the behaviors that meet it, or says that it speaks of nothing that the client has, or names the decision that leaves it out. Leaving a requirement out is the owner's decision, as a change of the bar.
- **Decisions already taken leave some out.** The template's own installers carry no certificate's signature (ADR-0008), and the key that signs updates is kept where ADR-0009 says, and not in hardware. The map lists each requirement that those decisions leave out when it is written.
- **What the standard doesn't speak of is held by the client's own rules:** the window by SEC-03 to SEC-05, and a provider's sign-in by SEC-08, which follows RFC 8252.
- **A threat model is kept beside the map.** The third step of [the plan](../plan.md#the-steps) begins both, with what it builds, and each change that builds or changes what a requirement speaks of brings them up to date (SEC-16).

## Consequences

- The bar is one version of the standard. Taking a newer version is a change of the bar, and the owner's.
- The standard is young. If it changes or ends, the version that the bar names stays the list.
- Level 2 asks for more than the rules of the code hold: among it a threat model that is kept current, a list of what each release is built from, static analysis in CI, and tests that feed random input to the code that reads what comes from outside. Each is a requirement with its place in the map (SEC-16).
- A product that supplies a certificate meets the requirements that the template leaves out for the lack of one.

## Status

Proposed.
