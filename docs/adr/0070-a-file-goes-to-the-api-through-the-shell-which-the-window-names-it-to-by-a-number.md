# ADR-0070: A file goes to the API through the shell, to which the window names it by a number

## Context

`App-05-Files.dc.html`, `Acct-07-Your-files.dc.html`, `Acct-02-Profile-states.dc.html` and `App-09-Settings.dc.html` have the person choose a file or a picture that the app uploads. `Dlg-08-Upload.dc.html` says that "Choose a file opens the system's own file picker", and `App-06-Files-states.dc.html` that the row of an upload "shows how far the upload is" and that "an upload can fail while the person looks away". The copy of the contract takes each such file as the body of a request, of the media type `application/octet-stream`: a person's file, a workspace's file, an avatar and a workspace's picture. The two that take a file take its name in the header `Content-Disposition`.

What held before this decision:

- The shell sends every request to the API, through its sender, in tries that repeat a request whose answer didn't come (ARCH-03, ADR-0005), and the window asks for one by the command `send`, whose body is JSON (ADR-0013).
- What the window sends a command is input from outside (SEC-04, SEC-09), and the window's page holds nothing that reads the device's files.
- A request ends 30 seconds after its first try began (SHELL-024), a time in which a large file doesn't go over a slow connection.

Five points are open: which half opens the picker, how the window names the file, how the bytes go, how long an upload may take, and what holds an upload whose page the person leaves.

## Decision

- **The shell opens the system's file picker, and the window knows the file by a number** (SHELL-111). The window gets the file's number, its name and its size, and not where it is. An upload names the file by its number, and the shell sends the one that the person chose last, once (SHELL-112). So code in the window's page can send no file that the person didn't just choose, and learns of none.
- **The command `upload` sends the file through the sender,** as a request whose types the task makes from the copy, as it makes those of `send` (ARCH-04). The shell reads the file as it goes, and holds none whole. A try after the first reads it anew, and each carries the same key, which the shell keeps for the same file as SHELL-115 says.
- **An upload ends for its time only once nothing of the file moves for 60 seconds** (SHELL-114). The size of a file says nothing of how long it takes over the connection that the person has, so no bound on the whole of it is right.
- **The window holds the uploads that are under way in `HeldTransfers`, which its composition file draws around the window's frame** (SHELL-117), as it holds the pictures (ADR-0057). An area begins one, and names the place that it goes to. The shell tells how far one is by the message `transfer` (SHELL-113), and stops it as the window asks (SHELL-116), as where the session ends.
- **`rfd` opens the picker,** which calls each system's own: the common item dialog of Windows, macOS's `NSOpenPanel`, and GTK's file chooser on Linux. It is in the shell alone, behind the trait `Device`.

The other designs:

- **The file input of the page,** `<input type="file">`, whose picker the webview opens. The window would hold the file's bytes, and pass them to the shell over the bridge, whole or in pieces, so a file of the largest size that a deployment allows would pass through the memory of both halves. ARCH-02 keeps what reaches the network out of the window.
- **Tauri's plugins `dialog`, `fs` and `upload`.** `dialog` stands on `rfd` too, and gives the window the file's path. `upload` sends a file to an address that the window names, by a client of its own, past the sender, its tokens and its tries.
- **The path of the file in the window,** which the window would give back with the upload. The shell couldn't tell a path that the person chose from one that code in the page made up.
- **The desktop's portal in GTK's place on Linux,** `rfd`'s other form. Where a desktop runs no portal, it opens nothing, and the person sees no picker. GTK is in the app already, since the webview's window stands on it.
- **An upload that its page holds,** which would end, or show nowhere, as the person opens another page. `App-06-Files-states.dc.html` has a refusal wait on the page for the person who looked away.

## Consequences

- The `shell` spec states the picker and the command (SHELL-111 to SHELL-116), the uploads that the window holds (SHELL-117 to SHELL-120), and the dialog of `Dlg-08-Upload.dc.html` (SHELL-121, SHELL-122), which an area draws with its own title and its own words of who can download a private file.
- The shell depends on `rfd`, and, for the request's body, on `bytes`, `http-body` and `percent-encoding`, which `reqwest` brought already, and on `raw-window-handle`, which `tauri` did.
- What the systems' pickers do is shown by runs, which the `shell` spec's Design gives, and on Linux by an app test, which types a path into GTK's file chooser.
- An API that turns a file away by its length may close the connection while the file goes, before the shell read the answer. The next try sends its head and holds the file back for 2 seconds, so the refusal is read (SHELL-112).

## Status

Proposed.
