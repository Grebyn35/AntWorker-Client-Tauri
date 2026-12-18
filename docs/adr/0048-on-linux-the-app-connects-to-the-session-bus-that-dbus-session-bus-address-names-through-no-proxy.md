# ADR-0048: On Linux the app connects to the session bus that `DBUS_SESSION_BUS_ADDRESS` names, through no proxy

## Context

SEC-18 listed what the shell connects to on the network: the requests to the API and the updater's, each through the proxy that the system names, as ADR-0025 decided of the two, and on Linux the X server that `DISPLAY` names, through no proxy, as ADR-0047 decided. On Linux the app connects to one more server, which SEC-18 didn't list, from the shell's code, from Tauri's and from GTK's: the person's session bus.

- The store of secrets reaches the Secret Service through `dbus-secret-service` 4.2.0, on the session bus whose address the system's libdbus reads, over the session that the Secret Service's specification names `plain`, which sends a secret as it is ([the `shell` spec's Design](../spec/shell.md#design), The store of secrets, and The store's bus on Linux).
- Tauri's runtime of windows, tao 0.38.0, whose feature `dbus` Tauri's default feature of the same name turns on, reads the desktop's colour scheme from the desktop's portal on the session bus, and waits there for its change, by its source.
- GTK asks the session bus for the address of the accessibility bus, for the session's manager, and for the desktop's portal's `Inhibit`.

A run of the app tests' build, in the image of the repository's tasks on Linux, on Ubuntu 22.04 with libdbus 1.12.20, GLib 2.72.4, GTK 3.24.33 and WebKitGTK 2.50.4, showed each of them ([the `shell` spec's Design](../spec/shell.md#design), The connections to the session bus on Linux). `DBUS_SESSION_BUS_ADDRESS` named a bus that listened over the Transmission Control Protocol (TCP) alone, and each of the variables `HTTPS_PROXY`, `HTTP_PROXY` and `ALL_PROXY`, in capitals and in small letters, named a port on which a listener logged each connection. The app's process made six connections to the bus, two of the store's, two of tao's and two of GTK's, and nothing connected to the proxy's port. A listener between the app and the bus read the names that each connection asked for in what it sent: D-Bus's protocol encrypts nothing.

None of the connections goes through a proxy. Where `DBUS_SESSION_BUS_ADDRESS` names another host, the session's tokens and the device tokens, which the store's `plain` session sends as they are, and what the other connections ask, cross the network to that host.

For the store's connection, which a run of the store's call alone had shown, the owner chose between two designs (#24):

- **SEC-18 names the connection,** as a connection of the system's session bus, which the app makes no choice of, with no change of the code.
- **The app refuses a session bus on another host,** such as by a store of secrets that refuses an address of the session bus that is no socket of the device's own, so that on such a desktop the app keeps no session, and the person signs in at each start.

The run above then found tao's and GTK's connections, and the owner chose for them too, between two designs (#24):

- **SEC-18 names them as it names the store's,** with no change of the code.
- **The app turns off Tauri's feature `dbus`,** which, by the manifests of `tauri` 2.13.0 and `tauri-runtime-wry` 2.13.0, turns on tao's feature of the same name and no other, and which alone turns it on in the workspace, as `cargo tree -e features -i tao` shows. By tao's source, tao's feature `dbus` brings tao's reads of the portal, and none of GTK's asks. No run showed what the window does without it of the desktop's colour scheme.

## Decision

In both, the owner chose the first. **SEC-18 names, beside the connections to the X server (ADR-0047), the connections that the app makes on Linux to the session bus that `DBUS_SESSION_BUS_ADDRESS` names:** the store's, with its `plain` session, tao's, for the desktop's colour scheme, and GTK's, for the accessibility bus's address, the session's manager and the portal's `Inhibit`, each through no proxy, as connections of the system's session bus, which the app makes no choice of. The code doesn't change, and Tauri's feature `dbus` stays among the features that the workspace's `Cargo.toml` names for `tauri`.

## Consequences

- [The threat model](../operations/threat-model.md) names the connections where trust changes, and leaves unanswered whoever can read them where `DBUS_SESSION_BUS_ADDRESS` names another host.
- SEC-06 names the store's connection among the system's connections to which the tokens go beside the API's address.
- What GTK connects to where the session bus names an accessibility bus stays an open design question of [the `shell` spec](../spec/shell.md#open-design-questions): in the run, no service answered for it.

## Status

Accepted.
