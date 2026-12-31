# ADR-0079: Each request to the API names the app, its version and its system

## Context

An audit log says where each thing that it holds was done from: the address of the request and its `User-Agent`, which the copy of the contract has as `EntryClient`, with `null` "for a request that sent none". The boards draw a request of the app as `203.0.113.7 · Desktop app, macOS` (`App-07-Audit-log.dc.html`, `Acct-11-Activity.dc.html`). The library with which the shell sends its requests writes no `User-Agent` by itself, so of whatever a person did in the app, the log said the address alone, which few people know as theirs.

What the app tells an API of a person's device on every request is the owner's to decide, who decided on 2026-12-31 that it names itself and its system (#113). A sign-in tells more of the device already: the name that the system gives the computer (SHELL-034).

## Decision

- **Each request that the shell sends the API carries a `User-Agent`** of the form `AntWorker/0.1.0 (Desktop; macOS)` (SHELL-153): the product's name and the running version, as a product and its version of RFC 9110, and in the comment after them the word `Desktop` and the system, `Windows`, `macOS` or `Linux`.
- **Each request carries it, whoever it is of and whatever the person agreed to.** It is what the API writes into the log of a request, and no part of the telemetry, for which the person is asked (ADR-0036).
- **It says nothing more:** not the system's version, its language or the computer's name, which the log has no use for.
- **The word `Desktop` tells the app from any other client,** and not the product's name. `entry_list` reads it, so the entries that were made under an earlier name of the product read as those made since, and a product names nothing for it.
- **A character of the product's name that is no letter or digit of the American Standard Code for Information Interchange (ASCII) is a `-` there,** as the space of a name of two words, since a product of RFC 9110 can hold no space, and no recipient has to take a header with a byte past ASCII's.

The other designs:

- **No `User-Agent`,** and the log says the address alone. A person who reads their log can't tell what they did in the app from what a program that names itself in no way did in their name.
- **The app's identifier in the place of the product's name,** which holds no character that a product of RFC 9110 can't. The log shows the whole `User-Agent` under an entry, where a person knows the product by its name and not by its identifier.
- **The `User-Agent` of the system's webview,** which holds the system's version, and on Windows and Linux the word of a browser, so that the log would say that a browser made the request.

## Consequences

- An audit log says of each request of the app `Desktop app` and the system (ENTRY_LIST-002), and the whole `User-Agent` under the entry that is opened (ENTRY_LIST-012).
- An API that keeps the `User-Agent` of each request learns the version and the system of each installed app, also before a sign-in.
- An entry that was recorded without the header says the address alone.

## Status

Accepted.
