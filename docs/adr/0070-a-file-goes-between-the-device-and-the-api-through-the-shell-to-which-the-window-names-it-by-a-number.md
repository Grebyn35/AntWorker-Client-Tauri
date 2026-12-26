# ADR-0070: A file goes between the device and the API through the shell, to which the window names it by a number

## Context

`App-05-Files.dc.html`, `Acct-07-Your-files.dc.html`, `Acct-02-Profile-states.dc.html` and `App-09-Settings.dc.html` have the person choose a file or a picture that the app uploads, and the first two, with `Acct-09-Your-data.dc.html`, have them download one. `Dlg-08-Upload.dc.html` says that "Choose a file opens the system's own file picker", and `App-06-Files-states.dc.html` that "Download opens the system's save panel, with the file's name filled in". The last draws how far each goes, says that "an upload can fail while the person looks away", and of a download whose connection broke that "the button resumes where it stopped". `Dlg-12-Failures-and-answers.dc.html` ends a download with a toast that names the folder and offers `Show in folder`.

The copy of the contract takes each file as the body of a request, of the media type `application/octet-stream`: a person's file, a workspace's file, an avatar and a workspace's picture. It gives the bytes of a person's file, of a workspace's file and of an export of the person's data, whole or in part, by the header `Range`, to who carries the session's access token. A file has a `content_url` too, by which whoever holds it gets the bytes: a private file's is signed, and expires, and a public file's is neither.

What held before this decision:

- The shell sends every request to the API, through its sender, in tries that repeat a request whose answer didn't come (ARCH-03, ADR-0005), and the window asks for one by the command `send`, whose body and whose answer are JSON (ADR-0013).
- What the window sends a command is input from outside (SEC-04, SEC-09), and the window's page reads and writes none of the device's files.
- A request ends 30 seconds after its first try began (SHELL-024), a time in which a large file doesn't pass over a slow connection.
- The app keeps nothing of what the API gave on the device but what SEC-19 lists, and [the plan](../plan.md#on-the-device) says that no part of a download that didn't end stays where the person chose to save it.

Seven points are open: which half opens the system's dialogs, how the window names a file, how the bytes pass, how long a transfer may take, where the bytes of a download wait until they are whole, by which of its two ways a download asks for the file, and what holds a transfer whose page the person leaves.

## Decision

- **The shell opens the system's file picker and its save panel, and the window knows the file, and the place, by a number** (SHELL-111, SHELL-124). The window gets a file's name and its size, and a place's name and its folder's, and not where either is. An upload sends the file that the person chose last, once (SHELL-112), and a download saves at the place that they chose last, once (SHELL-125). So code in the window's page sends no file that the person didn't just choose, writes to no place that they didn't, and learns of none.
- **The commands `upload` and `download` pass the bytes through the sender,** as requests whose types the task makes from the copy, as it makes those of `send` (ARCH-04). The shell reads and writes a file as it passes, and holds none whole. A try of an upload after the first reads the file anew. Where the operation takes a key, each carries the same one, which the shell keeps for the same file as SHELL-115 says.
- **A download carries the session's access token,** as any request does, and uses no signed URL: a signed URL opens the file to whoever holds it until it expires, and the sender would then need an answer to its end.
- **A transfer whose file moves ends for its time only once nothing of it did for 60 seconds** (SHELL-114, SHELL-128). A download whose answer hasn't begun has the 30 seconds of any request for that (SHELL-024). The size of a file says nothing of how long it takes over the connection that the person has, so no bound on the whole of it is right.
- **The bytes of a download wait in a file of the app's own directory that the system removes as the app ends,** however it ends: on macOS and on Linux it has no name, and on Windows it goes with its last holder. Once they are whole, the shell copies them into a new file beside the place, which then takes the place's name, so that what stands there is whole or as it was. A download that broke goes on from what waits there (SHELL-127). SEC-19 names these bytes among what the app has on the device.
- **The window holds the transfers that are under way in `HeldTransfers`, which its composition file draws around the window's frame** (SHELL-117, SHELL-132), as it holds the pictures (ADR-0057). An area begins one, and names the place that an upload goes to, or the file that a download brings. The shell tells how far one is by the message `transfer` (SHELL-113, SHELL-126), and stops it as the window asks (SHELL-116, SHELL-130), as where the session ends.
- **`rfd` opens the dialogs,** which calls each system's own: the common item dialog of Windows, macOS's `NSOpenPanel` and `NSSavePanel`, and GTK's file chooser on Linux. It is in the shell alone, behind the trait `Device`. **Each system's own program shows a saved file in its folder:** Explorer, through Windows' function `SHOpenFolderAndSelectItems`, which the crate `opener` calls, since the shell's code holds no `unsafe` (CODE-06); Finder, through macOS' `open -R`; and on Linux the program that the desktop's opener starts, which is given the folder alone.

The other designs:

- **The file input of the page,** `<input type="file">`, and a download by a link or a `Blob`, whose dialogs the webview opens. The window would hold the file's bytes, and pass them to the shell over the bridge or take them from it, whole or in pieces, so a file of the largest size that a deployment allows would pass through the memory of both halves. ARCH-02 keeps what reaches the network out of the window.
- **Tauri's plugins `dialog`, `fs`, `upload` and `opener`.** `dialog` stands on `rfd` too, and gives the window the path. `upload` sends a file to an address that the window names, by a client of its own, past the sender, its tokens and its tries. The command of `opener` takes the path from the window.
- **Explorer started with `/select,` and the path, on Windows.** Explorer reads its arguments in a form of its own, in which a path that holds a `,`, a `=` or a `;` stands in quotes, and the standard library writes them around an argument that holds a space or a tab alone. The shell would write them itself, an exception to SEC-17. In a run on Windows 2025 (51941833971), Explorer opened the Desktop for a path of 347 characters between quotes, and for a file that was gone, and the program that started it learned of neither, since the start of Explorer says nothing of what it showed.
- **The plugin `opener`'s `reveal_item_in_dir`,** a function of Rust that the shell could call on Windows with no command given to the window. It calls the same function of Windows, and showed the same in that run. By its source it says nothing of a failure of that function but the one that says that the file wasn't found, on which it opens the folder alone. It also takes crates that `opener` doesn't, `glob` among them.
- **The path of the file in the window,** which the window would give back with the transfer. The shell couldn't tell a path that the person chose from one that code in the page made up.
- **The desktop's portal in GTK's place on Linux,** `rfd`'s other form. Where a desktop runs no portal, it starts the program `zenity`, by its source, and where the device has none, it opens nothing, and the person sees no dialog. GTK is in the app already, since the webview's window stands on it.
- **The bytes of a download beside the place from its start,** under a name of their own, as a browser writes them. An app that crashes at any time of the download would leave them in the person's folder, and so would one that crashes while a download that broke waits to be resumed.
- **The bytes of a download in memory until they are whole,** which SEC-19 would take as it stood. A file of the largest size that a deployment allows would take that much of the device's memory.
- **D-Bus's `org.freedesktop.FileManager1` on Linux,** by which some programs for files mark a file in its folder. It would be one connection more to the session bus, which SEC-18 lists, and give the bus the path, and a desktop whose program doesn't serve it would need the opener all the same.
- **A transfer that its page holds,** which would end, or show nowhere, as the person opens another page. `App-06-Files-states.dc.html` has a refusal wait on the page for the person who looked away.

## Consequences

- The `shell` spec states the dialogs and the commands (SHELL-111 to SHELL-116, SHELL-124 to SHELL-131, SHELL-137), the transfers that the window holds and what a list draws of them (SHELL-117 to SHELL-120, SHELL-123, SHELL-132 to SHELL-134), and the dialog of `Dlg-08-Upload.dc.html` (SHELL-121, SHELL-122), which an area draws with its own title and its own words of who can download a private file.
- The shell depends on `rfd`, on Windows on `opener`, and on `bytes`, `http-body`, `percent-encoding`, `raw-window-handle` and `tempfile`, which other crates of its brought already.
- `opener` takes `zbus` on Linux, where the shell takes no `opener`. `Cargo.lock` names it all the same, with 27 crates more that no build compiles, and `just advisories` reads them: three have an advisory that calls them unmaintained, each with its line in `advisories.json` (SEC-12).
- What the systems' dialogs, and their programs for files, do is shown by runs, which the `shell` spec's Design gives. On Linux, app tests type a path into GTK's file chooser, and `just device-test` shows on each system that the folder is shown.
- An API that turns a file away by its length may close the connection while the file goes, before the shell read the answer. The next try sends its head and holds the file back for 2 seconds, so the refusal is read (SHELL-112).
- A download is written twice, to its waiting file and to its place, and takes twice its size on the device while it is copied. Where the app crashes in that time, or the person ends it by force, the file beside the place stays, whole or not, under a name of its own.

## Status

Proposed.
