# ADR-0035: TLS stands on ring while rustls keeps its provider

## Context

SEC-13 has the shell's connections use the TLS of `rustls`, with `ring`'s cryptography, and `deny.toml` bans the crates `aws-lc-rs` and `aws-lc-sys`, so that the client follows the advisories of one library of TLS (SEC-13). rustls 0.23.48 marks ring's provider as deprecated, since ring has no post-quantum key exchange, which rustls's provider of `aws-lc-rs` has. The sender's connections use ring's provider, under an `#[expect(deprecated)]` that says why. How the client's connections are protected is a guarantee, which the repository's owner decides.

## Decision

The owner chose, on 2026-12-11, as the lead developer recommended:

- **The shell's TLS stays on ring,** until rustls removes ring's provider, or the deployments of the API that the client is built for offer a post-quantum key exchange, whichever comes first.
- **`aws-lc-rs` stays banned** until then.

The other design:

- **The provider of `aws-lc-rs`,** with its post-quantum key exchange. It builds a library of cryptography in C on each system that builds the client, beside ring, from which the hash of an email address that SHELL-040 keeps beside a device token comes (SEC-13), so the client would follow the advisories of two libraries of cryptography. An exchange that the API's deployments don't offer protects no connection of the client's.

## Consequences

- SEC-13's Why cites this decision for ring.
- When rustls removes ring's provider, or the API's deployments offer such an exchange, a new architecture decision record (ADR) replaces this one, and SEC-13 and `deny.toml` change with it.

## Status

Proposed.
