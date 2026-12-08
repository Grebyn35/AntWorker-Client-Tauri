# ADR-0025: The app's connections follow the system's proxy and its certificates

## Context

The shell connects to the network for two things, the requests to the API and the updater's (SEC-18). No document said what either does on a device whose system names a proxy, or which certificates of a server either trusts.

Many companies send their people's traffic through a proxy that the system's settings name, and some read that traffic with a certificate of their own, which the company's devices trust. A browser on such a device follows both. An app that connects directly, or trusts only the certificates that it carries, can't reach the API there, though the browser beside it can.

The updater is built with its `system-proxy` feature, and with reqwest 0.13.5, whose entry in `Cargo.lock` depends on `rustls-platform-verifier`. No run of the repository's has shown what either does where a system names a proxy.

The alternatives were:

- a direct connection, with the certificates that the app carries, which fails behind a company's proxy;
- the system's proxy, with the certificates that the app carries, which fails where the proxy reads the traffic with a certificate of the company's.

## Decision

The repository's owner decided it on 2026-12-08.

- **The shell's connections go through the proxy that the system names,** the requests to the API and the updater's alike, and connect directly where the system names none.
- **They trust the certificates that the system trusts,** and check a server's certificate as the system checks it (SEC-06).
- **The app has no proxy setting of its own,** since no board draws one.

## Consequences

- A person on a company's device reaches the API where their browser does.
- Whoever the system trusts can read what the app sends through a proxy that reads the traffic, the session's tokens among it, as they can read what the browser sends. SEC-06 says so.
- The fifth step, which builds the sender, runs the requests to the API and the updater's through a proxy that a system names, on each system, before a document says what either does, and the threat model and the map of the security bar follow what the run showed (SEC-16).

## Status

Proposed.
