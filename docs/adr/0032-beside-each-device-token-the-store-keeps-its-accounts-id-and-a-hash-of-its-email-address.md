# ADR-0032: Beside each device token, the store keeps its account's ID and a hash of its email address

## Context

ADR-0005 decided what the store of secrets holds: the session's tokens and the device tokens, "and no copy of what the API gives again at each start, such as the name, the workspace and the permissions". This decision changes one point of it, what the store keeps beside each device token, and leaves the rest of it standing.

The copy of the contract has a sign-in with a password take one `device_token`, "the device token that the account's last registration or sign-in on this device returned", where one "that isn't valid for the email counts as none", and a provider's sign-in take up to 20, as `device_tokens`, of which it uses the first that is valid for the account's email. Of the 8 operations that answer a `SessionResponse`, which may hold a `device_token` beside the account's `user_id`, only the sign-in with a password and the registration name the account's email address in their request. The others, a provider's sign-in, the second factor, a refresh, a change of password and the two reauthentications, name the account by its ID alone.

So the app has two things to find among the device tokens that it keeps: the one of the address that a person types to sign in with a password, and the one that a new token of the same account replaces. Two questions were put to the owner on 2026-12-11:

- **How the app finds the token of a typed address.** Beside each token, the store could keep the address itself, a hash of it, or nothing, with the newest token sent, which makes only the account that signed in last a known device.
- **How the app finds the token that a new one replaces, where the request named no address.** Beside each token, the store could keep the account's ID, or nothing, so that each such sign-in adds a token: once the tokens are as many as a provider's sign-in takes, the oldest accounts' tokens go, and their next sign-in is a new device's.

## Decision

The owner chose, on 2026-12-11, as the lead developer recommended:

- **Beside each device token, the store keeps a hash of its account's email address,** where the app knows the address, in place of the address, and the app finds the token of a typed address by the address's hash.
- **Beside each device token, the store keeps its account's ID,** and a new token of an account takes the place of the token that the store kept for it.

These two are what the store keeps beside the device tokens, and nothing else that the API gives.

## Consequences

- SEC-19 lists the account's ID among what the app keeps on the device of what the API gave.
- The `shell` spec states the hash, how the address is written before it is hashed, and the store's form of the device tokens.
- A token whose account changed its address keeps the hash of the address before, so a sign-in with the new address sends no token, until the API's answer to it brings one, which takes the account's token's place with the new address's hash.

## Status

Accepted.
