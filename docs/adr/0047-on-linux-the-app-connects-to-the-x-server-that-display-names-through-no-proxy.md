# ADR-0047: On Linux the app connects to the X server that `DISPLAY` names, through no proxy

## Context

SEC-18 listed what the shell connects to on the network: the requests to the API and the updater's, each through the proxy that the system names, as ADR-0025 decided of the two. On Linux the app connects to one more server, which SEC-18 didn't list, from the shell's code and from GTK's:

- The shell's clipboard, arboard 3.7.0, reaches the system's clipboard through the X server that the variable `DISPLAY` names, by the socket of its display, or over the Transmission Control Protocol (TCP) to the host that `DISPLAY` names, by the source of arboard and of x11rb 0.13.2, whose connection over TCP is a plain `TcpStream` ([the `shell` spec's Design](../spec/shell.md#design), The clipboard on Linux).
- The webview draws its windows through GTK, which reaches the same X server where its backend is X11's. A run of the app's debug build, in the image of the repository's tasks on Linux, on Ubuntu 22.04 with GTK 3.24.33 and WebKitGTK 2.50.4, on an X server that listened on TCP alone, with `DISPLAY` set to `127.0.0.1:7`, no variable of a Wayland display and no `GDK_BACKEND` set, and each of the variables `HTTPS_PROXY`, `HTTP_PROXY` and `ALL_PROXY`, in capitals and in small letters, set to a port on which nothing listened: the server held a window of the app's process and one of WebKit's web process, and nothing connected to the proxy's port.

Neither connection goes through a proxy: x11rb connects to the host itself, and in the run nothing connected to the proxy's port. Where `DISPLAY` names another host, what the window shows, what a person types into it, and the clipboard's texts that the shell writes and reads, cross the network to that host.

The owner chose between two designs (#24):

- **SEC-18 names the connections,** as connections of the system's display, which the app makes no choice of, with no change of the code.
- **The app refuses an X server on another host,** such as by ending its start where `DISPLAY` names a host other than the device's own, since GTK reads `DISPLAY` itself for the webview's windows.

## Decision

The owner chose the first. **SEC-18 names, beside the two connections through the proxy, the connections that the app makes on Linux to the X server that `DISPLAY` names,** the shell's for the clipboard and, where GTK's backend is X11's, the webview's for its windows, through no proxy, as connections of the system's display, which the app makes no choice of. The code doesn't change. ADR-0025's decision holds for the requests to the API and the updater's, which it decided of.

## Consequences

- [The threat model](../operations/threat-model.md) names the connections where trust changes, and leaves unanswered whoever can read them where `DISPLAY` names another host.
- SEC-06 names the connections to the X server among the system's connections across which what a person types to prove who they are goes beside the API's address.
- What the webview and the clipboard connect to in a session of Wayland stays an open design question of [the `shell` spec](../spec/shell.md#open-design-questions).

## Status

Proposed.
