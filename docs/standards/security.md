# Security rules (`SEC`)

The security bar is Level 2 of version 5.0.2 of the Thick Client Application Security Verification Standard (TCASVS) of the Open Worldwide Application Security Project (OWASP), but for the requirements that it leaves out (ADR-0015). That standard is written for a program that is installed on a device, and it says nothing of a window that draws web content, or of signing in through a provider. SEC-03 to SEC-05 hold the window, and SEC-08 holds a provider's sign-in to RFC 8252, the best current practice for an app that is installed on a device.

These rules cover what every area relies on. Where a rule guards a duty of [On the device](../plan.md#on-the-device), that line says what the app does, and the rule says what holds for the code. The threat model and the map of the bar's requirements are in `docs/operations/` (SEC-16).

## Secrets

### SEC-01 A secret is written to no file, and its memory is cleared
The session's tokens and the device tokens are the app's secrets. No code writes one to a file of the app's. In the shell's own code a secret is held in a type that doesn't print it, and that clears its memory when the value is dropped. What a library that the shell hands a secret to holds of it while it works on it, no code of the shell clears, as the library that sends the requests holds a request's body and its header `Authorization`, each part of an answer's body and its connections' buffers, the libraries of the system's store of secrets what they write and read, and the library of JSON what it reads of a token's text.
- Why: the secrets are kept in the system's store of secrets alone (SHELL-027, SHELL-039), so a copy of the app's files holds none (ADR-0005, ADR-0015).
- Check: `ci: check-repository`, for the types that are made from the copy of the contract, as far as `xtask/src/types.rs` says what they hold of a secret, and `review`.

### SEC-02 No secret reaches the window
No answer of a command and no message carries a session's token or a device token. The shell takes them out of an answer of the API before it passes the answer on.
- Why: the window draws what the API gives, so code that got into it must find nothing that outlasts the window (ADR-0005).
- Check: `ci: check-repository`, for the types that are made from the copy of the contract, as far as `xtask/src/types.rs` says what they hold of a secret, `test`, and `review`.

## The window

### SEC-03 The content policy lets the window load the app's own files, and nothing from the network, and no other header is set
The window's content policy lets the window load scripts from the app's own files alone, with no inline script and no text that is run as code. It lets it load styles and typefaces from the app's own files, and pictures from those files and from what the bridge hands it. It lets it load nothing from a host on the network. So no code of the window writes a style element into its page, as a library may for its parts, since an installed app would refuse it: the rules stand in the window's own stylesheet (ADR-0067). The one exception is a build whose window loads its code from a development server, whose policy may also name that server's loopback address, and let in every style that is written into the page, since the server's code puts each style there as it changes it. The settings set no header of Tauri's `app.security.headers` on the window's own files: Tauri lets that setting name headers that share what a page loads with other origins, isolate a page for memory that it shares between threads, allow a service worker, give other origins the timing of a page's files, keep a file to the type that it is served as, or limit what a page may use of the device, such as its camera, and one of Tauri's own that its page says is not for production.
- Why: the policy is what keeps the window to the app's own code: text that the API gave can't become code in the window, and the window can be refused every address (ADR-0005, ADR-0013). Behind it, the window loads nothing from another origin, so the headers that open a page to other origins have nothing to open, and those that limit a page, such as to the type that a file is served as or to no camera, would add to the policy only what each system's webview does with them, which no run has shown on any system.
- Check: `ci: check-repository`, as far as `xtask/src/settings.rs` says what it reads, `ci: app-test`, whose build of the window fails where a stylesheet of its bundle holds the text `data:`, or a module of it, but those that it lists, code that writes a style element, as `vite.config.ts` says, and `test`.

### SEC-04 No command is granted in a group, and a command checks what it is sent
No grant gives the window a group of commands at once, or a command that no code of the window sends. The shell holds no command of its own that no code of the window sends, and a command of Tauri's or of a plugin of Tauri's that it holds, such as those of the updater, which the shell asks itself, answers the window only where a grant names it (SHELL-004). A command treats what the window sends it as input from outside (SEC-09).
- Why: the window can ask no more of the device than its screens need, also when code that isn't the app's runs in it (ADR-0005, ADR-0013).
- Check: `ci: check-repository`, as far as `xtask/src/window.rs` says what it reads, `test`, and `review`.

### SEC-05 What the API gave is put into the page as text
A screen puts what the API gave into the page as text. No code of the window sets an element's markup from a string, and none runs a string as code.
- Why: a name or a file's name that holds markup is shown, and not run (ADR-0015).
- Check: `lint`, `ci: check-repository`, as far as `xtask/src/window.rs` says what it reads, and `review`.

## The network

### SEC-06 Secrets go to the API's address and the system's own connections alone, and no code loosens the check of a certificate
The shell sends the session's tokens, the device tokens and what a person types to prove who they are to the address that the app was built for, and to no other, but for the system's connections on Linux that SEC-18 names: the store of secrets sends the tokens to the session bus that `DBUS_SESSION_BUS_ADDRESS` names (ADR-0048), and what the window shows of what a person types, and the keys that type it, cross between the app and the X server that `DISPLAY` names (ADR-0047), each on another host where the variable names one. It follows no redirect to another host with any of them. The shell checks a server's certificate as the system checks it, against the certificates that the system trusts, and no code turns that check off or loosens it (ADR-0025).
- Why: a secret leaves the device only for the API that it belongs to, over a connection that nobody can read but the API and those whom the system trusts, such as a company's proxy, or, on Linux, for the display and the session bus that the person's own system names, as the owner decided ([On the device](../plan.md#on-the-device), ADR-0015, ADR-0025, ADR-0047, ADR-0048).
- Check: `review`.

### SEC-18 The shell connects to the network for what this rule lists
The shell's code connects to another host for these: the requests to the API, its stream among them, through the sender (ARCH-03), the question for a newer version with the download of one, through Tauri's updater (SEC-10), and on Linux, where the variable `DISPLAY` names another host, the system's clipboard, through arboard, to that host's X server, and, where the variable `DBUS_SESSION_BUS_ADDRESS` names another host, the store of secrets, through `dbus-secret-service`, and the desktop's color scheme, through Tauri's runtime of windows, to that host's session bus. It listens for one thing, the answer of a provider's sign-in (SEC-08). The sender's connections and the updater's go through the proxy that the system names for their host, where it names one (ADR-0025), but the sender's to a loopback address, which go through none, as [the `shell` spec's Design](../spec/shell.md#design) says (The sender). The sender reads no answer into memory past a size that it bounds.

The clipboard's connections to the X server that `DISPLAY` names go through no proxy, and neither do the webview's, for its windows, where GTK's backend is X11's: each is a connection of the system's display, which the app makes no choice of, as [the `shell` spec's Design](../spec/shell.md#design) says (The clipboard on Linux, and The webview's display on Linux), by the owner's choice (ADR-0047). The store's and Tauri's runtime's connections to the session bus that `DBUS_SESSION_BUS_ADDRESS` names go through no proxy, and neither do GTK's, for the accessibility bus's address, the session's manager, the desktop's portal's `Inhibit` and the settings of its file chooser: each is a connection of the system's session bus, which the app makes no choice of, as the Design says (The store's bus on Linux, and The connections to the session bus on Linux), by the owner's choice (ADR-0048). The store's session with the Secret Service is the one that its specification names `plain`, which sends the session's tokens and the device tokens on the bus as they are (the Design, The store of secrets).
- Why: the ways out of the device and into it are one list, which a reviewer reads against the code (ADR-0005, ADR-0015).
- Check: `review`.

### SEC-07 The shell opens only the pages that the capabilities gave
The shell opens in the system's browser only an address that the capabilities gave: a provider's authorization endpoint, with what that sign-in adds to it, and the terms of service. It opens no address that the window, another answer or a frame gave it, and none that is not HTTPS, but a loopback address in a development build.
- Why: nothing that reaches the window can make the app open a page of someone else's choosing.
- Check: `review`.

### SEC-08 A provider's sign-in follows RFC 8252
A provider's sign-in never opens the provider's page inside the app. With its request to the provider it sends the two values that RFC 8252 names for an installed app: a code challenge of the method `S256`, made from a random verifier, and a random `state`, each made for that one sign-in. Its listener takes only the request whose path and `state` are its own, and stops listening when that request has come, when the person gives up, or when its time runs out.
- Why: the listener of [On the device](../plan.md#on-the-device)'s line A provider's sign-in is open to every program on the device while it listens (ADR-0005), and RFC 8252 says what an installed app does about that.
- Check: `review`.

## What comes from outside

### SEC-09 What comes from outside is parsed into a type before it is used
Code reads what comes from outside the app by parsing it into a type, and uses the parsed value alone: an answer of the API, a frame, a request to the listener of a provider's sign-in, a file that the app stored, a secret that it kept in the system's store of secrets, and what the window sends a command. What doesn't parse is a failure, and no default takes its place. A file or a secret that the app kept and that doesn't parse holds nothing, and the log gets a line (SHELL-030, SHELL-033, SHELL-043). What is read for the log alone, such as an answer's `Server-Timing`, is left out of the line where it doesn't parse (SHELL-026). The shell parses an answer of the API whose body is JSON, and a frame, into a type that is made from the copy of the contract (ARCH-04), before any code reads it, and the window gets the parsed value (ADR-0026).
- Why: the app acts on nothing that it hasn't read as what it expects, and what comes from the network is read where it enters the app (ADR-0015).
- Check: `review`.

### SEC-17 A value is written into another format by that format's own writer
The shell writes a value into a URL, into a JSON text, into a path or into the arguments of a program that it starts through a writer of that format, which encodes the value for its place there. No code of the shell encodes such a value by itself, or puts one into such a text as it stands. Where the format puts several values into one text, as a query puts each parameter's name and value, and a parameter of the `style` `form` without `explode` a list's values, the writer writes each value, and the code puts the format's delimiters between them: `=`, `&` and `,`. The one exception is the path that the shell gives Explorer on Windows, which reads its arguments in a form of its own that no writer writes: the shell writes the path between quotes, and refuses one that holds a quote, as no path on Windows does (SHELL-131). What the API gave, such as a file's name, names no directory on the device: where a file is saved is the person's choice ([On the device](../plan.md#on-the-device)).
- Why: a value that is put into a text of another format as it stands is how a name becomes a path, an argument or a second parameter (ADR-0015).
- Check: `review`.

## Updates

### SEC-10 No build and no code path skips the check of an update's signature
No setting of a build and no code path lets the app install an update whose signature it has not checked against the public half of the key that it was built with. The app asks for the file that names the newest version over HTTPS alone, but in a development build, which may ask a loopback address.
- Why: whoever serves the update can't make an installed app run what the key's holder didn't sign (ADR-0004, ADR-0009).
- Check: `ci: check-repository`, as far as `xtask/src/settings.rs` says what it reads, `test`, and `review`.

## Privacy

### SEC-11 The log and telemetry carry no secret and no personal data
A line of the log and a record of telemetry hold no secret, nothing that a person typed to prove who they are, and no personal data, such as a name, an email address or a file's name. They may hold an ID that the API gave, and a trace ID.
- Why: a log is read by people who should learn nothing of a person from it, and telemetry leaves the device ([the `shell` spec](../spec/shell.md#telemetry)).
- Check: `review`.

### SEC-19 The app keeps nothing of what the API gave on the device but what this rule lists
Of what the API gave, the app keeps on the device the session's tokens and the device tokens, with the ID of each device token's account (ADR-0032), in the store of secrets, the ID of the workspace that was open last, in the device store, and, in a line of the log (SEC-11), the IDs, the trace IDs and the statuses of answers, the codes of refusals, the names of the events of frames, and the person's answer of whether they consent to the sending of telemetry. While a download is under way, or waits to be resumed, it has the bytes that came in a file in its own directory, which the system removes as the app ends, and once they are the whole file, the copy of them beside the place that the person chose, until it takes the place's name, which stays where the app crashes meanwhile ([the `shell` spec's Design](../spec/shell.md#design), The download of a file). It holds the rest in memory alone. A file that the person saves where they choose is theirs, and no file of the app's, and so is what they copy.
- Why: what the API gives is read from it again at each start, so a copy of the app's files holds no more of a person's data than this rule lists, as ADR-0005 decided of the store of secrets.
- Check: `review`.

## Dependencies and the build

### SEC-12 An advisory blocks the build
CI fails while a dependency of either half has an advisory that a database lists: a vulnerability, and, for a crate, each other kind that `cargo audit` warns of, such as a crate that nobody maintains, one that is unsound, and a version that its registry withdrew. It fails until the dependency is updated, or the advisory is listed in the repository as one that doesn't touch the app, with the reason.
- Why: an installed app keeps what it was built from until its next update (ADR-0015).
- Check: `ci: advisories`.

### SEC-13 No cryptography of the client's own
The code implements no cipher, hash, signature or exchange of keys itself: each comes from a dependency. A value that must not be guessed comes from the system's generator of random numbers. A comparison with a secret takes the same time wherever the two values differ, as the listener's comparison of a sign-in's `state` with its own does (SEC-08). The TLS of the shell's connections is `rustls`'s, with `ring`: `deny.toml` bans the crates `openssl`, `openssl-sys`, `native-tls`, `aws-lc-rs` and `aws-lc-sys`, so a dependency that would bring one of them fails `just licenses`.
- Why: cryptography that is written for one app is reviewed by nobody else (ADR-0015), and one library of TLS is one to follow the advisories of. ring has no post-quantum key exchange, for which rustls marks ring's provider as deprecated, and ring stays until rustls removes that provider, or the API's deployments offer such an exchange (ADR-0035).
- Check: `ci: licenses`, for the crates that `deny.toml` bans, and `review`.

### SEC-14 The repository's files and the built app hold no secret
The repository's files and the built app hold no key, password or token that must stay private. The private half of the key that signs updates is where ADR-0009 says. What a build holds of its settings, such as the API's address and the public half of that key, is public.
- Why: everyone who installs the app holds everything that is in it.
- Check: `review`.

## Disclosure

### SEC-15 Vulnerabilities have a reporting path
`SECURITY.md` says how to report a vulnerability in private.
- Why: whoever finds a flaw needs a way to report it that isn't a public issue.
- Check: `review`.

## The bar

### SEC-16 The threat model and the map of the bar follow the code
A change that builds or changes something that a requirement of the bar speaks of brings the threat model and the map up to date in the same change. The map gives each requirement of the bar's two levels one of three: the rules and the behaviors that meet it, that it speaks of nothing that the client has, with the reason, or the decision that leaves it out. Until the plan's last step, a row may give in their place what is built of a requirement that is met in part or not yet, and an issue of the repository then holds the rest.
- Why: what the bar asks and what the client does are compared in one place, which a reviewer reads (ADR-0015).
- Check: `review`.
