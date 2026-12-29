# ADR-0076: A provider's answer comes to a loopback address that a client of the provider lists, and the window sends the API what it gave

## Context

A person can sign in, and prove who they are, through a provider, such as GitHub. The app opens the provider's page in the system's browser (ADR-0005), and the page sends the browser back with a code, which the API takes. SEC-07 and SEC-08 hold the app to RFC 8252, the best current practice for an app that is installed on a device: the page never opens inside the app, and the answer comes to a listener on a loopback address.

What the copy of the contract gives a client for it:

- `GET /v1/capabilities` lists each provider with its key, its name, its `authorization_endpoint`, its `scopes` and its `clients`, each a `client_id` with its redirect URIs (Uniform Resource Identifiers), "of which the authorization request names one".
- Three operations take what comes back, `POST /v1/sessions/provider`, `POST /v1/users/me/sessions/current/reauthenticate/provider` and `POST /v1/users/me/identities/provider`. Each takes the same four fields, `provider`, `code`, `code_verifier` and `redirect_uri`, the last "one that the provider's clients list".

Open were on which address the app listens, which half of the app holds the code and its verifier, what reads the request that a browser sends, and until when the app listens.

## Decision

- **The app listens on the first address that a client of the provider lists and that it can listen on**: one of `http`, on a loopback address of the Internet Protocol (IP), such as `127.0.0.1`. Where it names a port, the request names it as the client lists it, and a deployment lists several ports where one may be taken. Where it names none, the app listens on a port that the system gives it, and the request names the address with that port: section 7.3 of RFC 8252 has a provider take any port of such an address. A provider of which no client lists such an address shows no button (UI-04).
- **The shell gives the window the four fields that the operations take, and the window sends the operation.** The shell makes the `state` and the verifier, gives the window the verifier with the code, and gives it no `state`.
- **The listener is the shell's own, on tokio's sockets, with the parser of requests `httparse`.** It takes the one request of `GET` whose path is the address's and whose one `state` is the attempt's, and answers it with a page of two lines in the window's words.
- **One attempt is under way at a time, for ten minutes at most.** The window gives one up by a command, and another attempt takes the place of the one before.

The other designs:

- **A scheme of the app's own,** such as `app.example:/callback`, which RFC 8252 names too. Each system would have to know the scheme by the installer, which the `.AppImage` has none to do, any other program can claim the same one, and what the browser asks before it opens a program is each browser's.
- **`localhost` in the address.** RFC 8252 advises against it: the name can stand for an address of another kind than the one that the app listens on, and a machine can name another by it.
- **An address that names its port alone.** The copy says only that the request names an address that the client lists, and not how the API compares one that names no port, which an issue of its repository asks. But an address with no port is the one that RFC 8252 has an installed app register, so an app that passed it over would show no button for a deployment that lists it. Nor can another program hold every port, as it can those that a client lists.
- **The shell keeps the code and the verifier, and the sender adds them to the request,** as it adds the session's tokens. The code works once and for minutes, and the verifier with it alone, while the window holds the person's password as they type it. The types that are made from the copy would need a form for fields that are required of the API and that the window may not give, for no gain in what code in the window's page could do: it can send the operation either way.
- **hyper as the server.** The app compiles it already, for reqwest. A server needs its feature, `hyper-util` and `http-body-util` beside it, to answer one request that has no body. `httparse`, which hyper itself reads requests with, is the part of it that a person's hand would get wrong.
- **An answer of plain text to the browser.** It needs no writer of markup, and shows a person who signs in two lines in the letters of a terminal.

## Consequences

- SHELL-142 to SHELL-148 state what the shell and the window's part of it do, SIGN_IN-078 to SIGN_IN-085 what Sign in and Create account show of it, and SIGN_IN-086 to SIGN_IN-093 what Confirm it's you does.
- The shell has three dependencies more: `httparse`, `html-escape`, which writes the window's words into the page, and `subtle`, which compares the `state` in a time that doesn't say where it differs (SEC-13). `base64`, which the checks had, writes the random values.
- A deployment that offers a provider in this app lists a loopback address of IP at the provider and in the API's settings: one with no port, where both take it with any, or else one or several with a port.
- Another program of the device can hold each port that a provider lists, and the app then says that it can't continue with the provider. One that takes the port as the app listens on it gets a code that it can't use, since the verifier never leaves the app but for the API.
- `security` adds a provider to an account through the same command (#90).

## Status

Proposed.
