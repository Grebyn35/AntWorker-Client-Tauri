# ADR-0022: What is done with the repository is in the plan, and is a task

## Context

The plan gave each side of the client a source that a second reader can count, but one. What the app does with an API comes from the contract, whose operations and frames each stand in a row of the plan (ADR-0002). The screens come from the boards, and the components from the kit (ADR-0003). What the app does on the device comes from the plan's table On the device (ADR-0005). The systems and their installers are a decision (ADR-0008), and so are the three bars: security, with a map of each requirement (ADR-0015), accessibility (ADR-0016) and the licenses (ADR-0017). How the work is done and reviewed is in the standards (ADR-0001, ADR-0006, ADR-0007).

Nothing listed what a developer, whoever releases, and a product that starts from the template do with the repository. The plan gave the whole guide to starting a product to its last step, and its third step named tasks for building, checking and testing alone. That step then built the tasks that CI needed, and left what a person does by hand to a document, or to an issue:

- making the key of the updates was a command in an issue's comment, until the owner asked where it was written down;
- a release was a commit that set the version and a tag, both by hand, and the tag started the release whatever CI had said of its commit;
- the icons were made by hand, and nothing said how;
- nothing showed that a copy of the repository under another name still passes its checks, though every product renames it (ARCH-14);
- `just setup` installed the window's packages and checked nothing of the machine, and no check ran `just dev`.

No rule file covered that side either, so the code of the release and of the key had no ID that a test's name could start with (DOC-09).

Two sources were read for this decision, on 2026-12-07. The first is the template of the API that the contract comes from, as a model of what a template gives the developers who fork it: the groups of its tasks, its rules of operations, and its guides. It sets a machine up with one task that checks the machine, asks for a release with one task and makes it in the run of CI that passed, renames a product with a task, and checks in CI that a renamed copy still passes. The second is Tauri's documentation: 22 of its pages on prerequisites, development, configuration, icons, the updater, the installers of the three systems, their signing, and a release from GitHub. The client that came before this one was not read (ADR-0005).

The first list that was made from that template took its groups and its largest tasks, and two of its tasks were missed until its tasks were read one by one, on the owner's question: the one that runs on a machine what CI runs, and the check of the doc comments' links. A third, the removal of the build's directory past a size, was left out at first, for the size that the client's directory then had. It had grown from 7.2 to 12 gigabytes over the working session that wrote this, and nothing bounded it. This is each task that the template lists or that its CI runs, but the helpers that only another of its tasks calls, with what the client has for it:

| The template's task | The client |
|---|---|
| `setup`, and the tasks that install the tools | `just setup`, and `just tools` |
| `env`, which writes the settings of development | None yet: the client has no settings of its own before the plan's fifth step, whose line The API's address brings them |
| `dev`, and the check in CI that it starts | `just dev`, and `just dev-check` |
| `run`, `services`, `bootstrap`, `migrate`, `seed` | None: they run a server and its database |
| `fmt`, `fmt-check`, `lint`, `test` | The same, and `just app-test` for the tests that run the built app |
| `checks` | `just checks` |
| `ci` | `just ci` |
| `deny`, for the licenses and the advisories | `just licenses` and `just advisories` |
| `check-docs`, `check-test-map`, `check-pins`, `check-layout`, `check-deps` | `just check-repository`: the checks of the documents, of the map from behaviors and rules to tests, of the pins, of the layout with the uses between areas, and of the dependencies that no code names |
| `check-doc-links` | `just check-doc-links` |
| `check-openapi` | `just check-repository`: the check of the contract's coverage |
| `check-shell` | None: the client holds no file of shell. The few lines of shell in two recipes of the `justfile`, in the steps of `.github/actions/setup` and in the `RUN` lines of `tools/linux/Dockerfile` are read by no check |
| The eleven checks of a server's code, its database and its telemetry | None. The client's own are the checks of the window's limits and of the build's settings, in `just check-repository` |
| `rename`, `check-rename` | The same |
| `new-module`, `check-new-module` | The plan's sixth step, whose line is Adding an area |
| `keep`, `remove`, `check-removable`, `check-parts` | Left out (ADR-0010) |
| `openapi`, `metrics`, `prepare`, which make files again from the code | `just icons` and `just notices`. What is made from the copy of the contract comes with the fifth step's line A newer contract |
| `image` | `just build` |
| `image-scan` | `just advisories`, for the dependencies |
| `e2e` | `just app-test` and `just update-check` |
| `load-test` | None: it measures what a server serves |
| `release`, and the two tasks by which CI publishes and releases | `just release`, and the release job's four tasks |
| `verify-release` | `just release-check`, in the release job, which installs and starts each system's installer before anything is published. The release job also checks each package's signature before it publishes, and an installed app checks each update |
| The fourteen tasks that operate a server | None: the client has no server |
| The task that removes the build's directory beyond a size | The same, before each of the seven tasks that OPS-06 names as bounding it, at a size of the client's own |
| The weekly scan of what is published | The plan's last step, whose line is Advisories between pushes |
| The weekly list of the vulnerabilities in other makers' images | None: the client runs no image of another maker |

The other sides were read for the same gap, and one thing was found. The plan's table The systems names each system and its chips, and no version of a system. The window is built for the webview of one version, as `vite.config.ts` has it, and Tauri's page on the macOS bundle gives another as the oldest that an app supports unless a setting says otherwise. Which versions the client supports is a guarantee, and waits for the owner in an issue.

The plan's table On the device was read row by row, since ADR-0005 kept a duty of the earlier client where nothing spoke against it. Each of its 17 rows is asked for by something that is not the earlier client:

| Row | Asked for by |
|---|---|
| Secrets | The contract, which returns the session's tokens and a device token that "the client sends with its next sign-in", and the security bar for where they are kept (ADR-0015) |
| A session across starts | `Screen-02-Start-up.dc.html`, and `Flow-02-Sign-in.dc.html`: "Reads the saved session" |
| Fresh tokens | `Flow-02-Sign-in.dc.html`: "An expired token is swapped for a new one first, silently" |
| Leaving a session | The contract: the operation that ends the current session, and the frame `session.ended` |
| Requests to the API | ADR-0013 for who sends them, and the security bar for HTTPS |
| A request that fails on its way | The contract's `Idempotency-Key`, "so a retry creates nothing twice", and its `Retry-After` |
| The stream | The contract's `Last-Event-ID`: "The ID of the last event the client received, to resume after it." |
| A provider's sign-in | `Flow-01-Sign-up.dc.html`: "Opens in the system browser. The app waits on a local address for the code to come back", and the best current practice that SEC-08 holds such a sign-in to (ADR-0015) |
| The device's name and ID | The contract's `device_name`, `device_id`, `device_token` and `device_tokens` |
| Telemetry | The contract's telemetry operations, and `Acct-09-Your-data.dc.html`: "Off until you turn it on" |
| One instance | The contract, by what follows from it: "A session's refresh token that was already renewed was used again, which ended the session". Two running apps of one installation share one stored session, and each would refresh it. The log file of a fixed size has one writer, too (ADR-0019) |
| The window | `Desk-01-Window.dc.html` |
| What the person chose on this device | `Inv-12-Checks.dc.html`: "Three things are kept on the device and send nothing" |
| Files | `Dlg-08-Upload.dc.html`, and `App-06-Files-states.dc.html`: "The API serves ranges, so the button resumes where it stopped" |
| The clipboard | `Dlg-12-Failures-and-answers.dc.html`: "Copy puts the whole trace ID on the clipboard" |
| Pages elsewhere | `Desk-01-Window.dc.html`: "Only a provider's page and the Terms of Service open elsewhere, in the system browser" |
| Updates | `Desk-04-Update.dc.html`, ADR-0004 and ADR-0009 |

So no row goes. Three rows said less than their sources, and are corrected with this decision: a provider's sign-in brings the window to the front when the answer has come (`Screen-12-Provider.dc.html`), a saved file is shown in its folder (`Dlg-12-Failures-and-answers.dc.html`), and a provider's sign-in sends each device token that the device holds, as the contract's `device_tokens`.

Whether a product can still be renamed after a release was settled by a run, on the owner's question (run 47774961317, of a branch that no change of `main` takes). An older build was installed with each system's installer, and updated to a newer build that carried another name, another identifier, or both:

| The update carried | Windows | macOS, on both chips | Linux |
|---|---|---|---|
| Another name | A second app was installed, in a directory of the new name, and opened. The first stayed, at its older version, with its own entry among the installed programs, and the Start menu held the first one's entry alone | The app updated in its place. The names inside its bundle were the new ones, and the bundle's file kept the old name | The `.AppImage` was replaced in its place |
| Another identifier | The app updated in its place, and its log began anew in the directory that the new identifier names. The first log stayed | The same | The same |
| Both | Both of the above | Both of the above | Both of the above |

The alternatives were:

- to fix the five things above one by one, which leaves the next one to be found by its miss, as the key was;
- to leave what a person does to documents, with the guide written in the last step, which is what produced the five: a step in a document is done another way each time, nothing checks it, and what the first installed app holds can't be changed afterwards (ADR-0004).

## Decision

- **The plan lists what is done with the repository,** in a table With the repository, as it lists what the app does on the device. A line says what a step must build, which step, and which document is its home, and it leaves the table in the change that builds it.
- **What is done with the repository is a task of the `justfile`,** with its section in `docs/operations/` or `docs/guides/`, in the change that brings what it is done to. OPS-01 says what a person still does by hand. The tasks are in groups, which `just` lists.
- **A rule file, `OPS`, holds that side:** OPS-01 for the tasks, OPS-02 for a machine's setup, OPS-06 for what the tasks leave in the build's directory, OPS-03 for a release, OPS-04 for a product's name, OPS-05 for the key of its updates, and OPS-07 for what a release reads that the releases before it kept on the device.
- **A machine is set up by one task, which checks it first,** and a check of CI runs the app from the working tree on each system.
- **A release is asked for by `just release`, and made by the run of CI on `main` that passed,** where a commit since the latest release asks for it. A tag starts no release: the run makes the tag. The run publishes nothing that an installed app would refuse: before it publishes, it checks each system's package against the public half of the key in the build's settings, as the updater does. It publishes nothing that doesn't start either: it first installs each system's installer on a runner of that system, and starts the app.
- **A product is named by `just rename`,** and a check of CI shows that a renamed copy passes the checks and the app tests. The task refuses once a tag names a release, for what the run above showed. `just icons` makes the icons from the one picture that a product replaces.
- **The key of a product's updates is made by `just update-key`,** which needs no file named and no other task before it. It sets the repository's two secrets from the key where GitHub's command line is signed in on the machine, so that no private half is pasted by hand, and says where the file is that its holder then keeps with their passwords (ADR-0009). `just update-secrets` sets the two again.
- **The guide to starting a product begins with the third step,** with what that step builds that a product sets once, and each later step adds what it builds. The plan's last step reads it whole.

This is what was read, and where each thing is:

| What is done | By | How |
|---|---|---|
| Setting up a machine | A developer | `just setup`, built with this decision |
| Running the app from the working tree | A developer | `just dev`, which `just dev-check` runs in CI, built with this decision |
| Formatting, checking, testing, building an installer | A developer | `just fmt`, `just checks`, `just test`, `just app-test`, `just update-check`, `just advisories`, `just build`, and `just ci` for what CI runs but the release job, built in the third step |
| The tasks on a Linux machine that lacks the system's packages | A developer | `just container`, `just in-container`, built in the third step |
| Reading the log | A developer | By hand: the terminal of `just dev` shows it, and the `shell` spec says where its file is |
| A newer design or kit | A developer | By hand, as `design/README.md` says, until the plan's last step deletes `design/` (ADR-0012) |
| Running the app against an API, the API's address, a newer contract | A developer, a product | The plan's fifth step, which builds the first requests |
| Adding an area | A developer | The plan's sixth step, with a task and a check of a copy that holds a new area |
| Changing the look | A product | The plan's fourth step, by hand in the tokens and the components (ADR-0014) |
| Asking for a release, and making it | Whoever releases | `just release`, and the release job of CI, built with this decision |
| A final release's section of the changelog | Whoever releases | By hand, since it is a text, and `just release` refuses a final release without it |
| What to do when a release fails | Whoever releases | `docs/operations/releases.md`, by the message that the failed job ends with |
| A certificate for Windows or for macOS | A product | By hand, as secrets of the repository, which the release job reads (ADR-0008) |
| Making the repository, and naming the product | A product | `just rename`, with `just check-rename` in CI, built with this decision |
| The icon | A product | `just icons`, built with this decision |
| The key of the updates, and its two secrets on GitHub | A product | `just update-key` and `just update-secrets`, built in the third step |
| The files that the template speaks in | A product | By hand, since they are texts: the guide names each |
| Updates of the dependencies, advisories between pushes, what a pull request needs before it merges, a private repository's time on the runners | Whoever maintains a product | The plan's last step, from which a product maintains what it took |

These were read and left out:

- **Removing an area,** which a product does by hand, with nothing promised (ADR-0010).
- **Another kind of installer, a store, and a build for another chip,** which ADR-0008 leaves to a product.
- **Replacing the key of the updates.** Tauri's page on the updater gives no way to do it for an installed app, and the threat model says what follows a lost key.
- **Signing for Windows by another way than a certificate's file,** such as a key in hardware or a service that signs, each of which a product sets as a command of its own in the build's settings.
- **What a product may set of its installers,** such as their languages, a disk image's look, an install for every account of a machine, and a setup program that carries the webview: each is a setting of the build that nothing in the template shows.

Whether the `.AppImage` carries a signature of its own, beside the updater's, is the owner's to decide in the plan's last step ([the coverage map](../coverage.md)): Tauri's page on signing for Linux says of it: "The signature is not verified", by the `.AppImage` or by anything that starts it.

## Consequences

- A step's working session builds the lines that With the repository gives the step, and a review reads the tasks against the `OPS` rules.
- CI has two more checks, the app from the working tree on each system and the renamed copy, and its run on `main` holds the release job, in the place of a workflow that a tag started.
- A run on `main` that has started is not replaced by a newer push, since it may be releasing.
- A product starts with one task for its name, one for its icons and one for its key.
- Of what the first three steps wrote and built, this changes:
  - the plan: the new table, the entries of its third, fourth, fifth, sixth and last step, and three rows of On the device;
  - the standards: the `OPS` file with its row in the README, the homes of DOC-05 and DOC-07, and the check of ARCH-14;
  - the tasks: their groups, `just setup`, `just release` in the place of a tag by hand, `just update-key`, which takes a file of its own and sets the secrets, and the new `just dev-check`, `just rename`, `just check-rename`, `just icons` and `just update-secrets`;
  - CI: the release job inside the one workflow, and the workflow that a tag started removed;
  - the documents of `docs/operations/` for the tasks, a machine and a release, and the guide, begun;
  - the check of an installed app's update, whose two builds are prereleases now, as every release of the plan is (ADR-0020).
- The app's own code changes in one place, for the check of a release's installer: the window gives the log a line when its code starts (SHELL-018), which that check waits for, and TEST-05 lets that check ask the place that serves the updates that its app was built for.

## Status

Proposed.
