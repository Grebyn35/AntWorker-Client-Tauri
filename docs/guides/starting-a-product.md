# Starting a product

How a repository that is made from the template becomes a product of its own: its name, the API that it reaches, what that API's deployment keeps of its telemetry, the providers that its people sign in through, its icon, its look, its language, the key of its updates, and the files in which the template speaks for itself. Each step leaves a repository that passes the checks. The guide holds what is built of the client, and grows with it.

An ID in parentheses names what a sentence follows: a rule of the [standards](../standards/README.md), such as OPS-04, or an architecture decision record (ADR), such as ADR-0009, in [docs/adr/](../adr/). The [glossary](../architecture.md#glossary) defines the terms.

## The repository

Make the product's repository from the template's files, with none of the template's tags: `just rename` names nothing in a checkout in which a tag names a release (OPS-04). Clone it, and set the machine up as [What a machine needs](../operations/ci.md#what-a-machine-needs) says:

```
just setup
```

## The name

```
just rename "Acme Notes" com.acme.notes acme/notes-client
```

The task takes three things, and writes each into the build's settings (ARCH-14):

- **The product's name,** which the window's title and the installers carry, and by which the app names itself to its API (SHELL-153).
- **The identifier,** by which the systems know the installed app. The place of the app's log file is named by it, for one ([the `shell` spec](../spec/shell.md#the-log)).
- **The place that serves its updates:** the product's repository on GitHub, as `owner/name`, whose releases an installed app then asks for the newest version, or, for a product whose repository is private, the address of the file that names the newest version, over HTTPS ([How an installed app updates](../operations/updates.md#what-a-product-changes)).

It also empties the public half of the key of the updates, which is the template's.

Run `just checks`, then commit.

A product is named before its first release, and the task refuses once a tag names one. This is what an app that is installed does with an update that carries another name or another identifier, as a run on each system showed:

| The update carries | Windows | macOS | Linux |
|---|---|---|---|
| Another name | The setup program installs the newer version as a second app, in a directory of the new name, and that one opens. The first stays installed, at its older version, and the Start menu holds its entry alone | The app is the newer version, under the new name. Its bundle keeps the file name that it was installed under | The `.AppImage` is the newer version, in the file that it was |
| Another identifier | The app is the newer version, and keeps its log in the place that the new identifier names. The log that it kept before stays where it was | The same | The same |

The template has no task for a rename after a release: a product that renames itself then meets what the table shows.

## The API

```
just api-address https://api.acme.example
```

The task writes the address of the product's API into the settings of an installer's build, `src-tauri/tauri.bundle.conf.json`, in the form in which the app reads it (OPS-08). The app that an installer of `just build` or of a release installs then sends its requests there, and until the task runs, it sends them to the template's `https://api.invalid`, a name that never resolves, so that they reach no API. The app that `just dev` runs sends its requests to the address that `src-tauri/tauri.conf.json` names, which the task leaves as it is, and [the `shell` spec](../spec/shell.md#design) says which addresses each build may name. The task takes an address over HTTPS alone, and takes one after a release too, as where the product's API moves. It changes no setting that `just rename` changes, so either of the two can come first.

Run `just checks`, then commit.

## Telemetry

The app sends its telemetry to its API while the deployment offers the clients' telemetry and the person has agreed ([the `shell` spec](../spec/shell.md#telemetry)). The API's contract says that the deployment's collector keeps the telemetry of a client whose `service.name` its configuration of clients' telemetry lists, and of the metrics only those that the configuration lists, in the unit and the buckets that it gives, and of each point only the attributes and the values that it lists. The app's `service.name` is the identifier that `just rename` writes into the build's settings, and its metrics, with the unit, the buckets and the attributes of each, and the values that each attribute holds, are those of `src-tauri/src/shell/telemetry/names.rs`. List both in the deployment's configuration, which is kept with the API and outside this repository, and list them again where a change of the client adds a metric to that file, or the identifier changes.

## Signing in through a provider

The app shows a button for each provider that the API's capabilities list and that it can ask, such as GitHub. It opens the provider's page in the system's browser, and takes the answer on an address of the device itself (SHELL-142, ADR-0076). So a client of the provider lists that address among those that the provider sends a browser back to, both in the provider's own settings and in the deployment's configuration, which is kept with the API and outside this repository:

- It is of `http`, on a loopback address of the Internet Protocol (IP), such as `127.0.0.1` or `[::1]`, as `http://127.0.0.1/callback`. The app passes over any other, `localhost` among them.
- With no port, it stands for any port of the device, and the app takes one that is free. A provider that follows RFC 8252 takes the address so. For one that compares the port too, the address names it, as `http://127.0.0.1:47123/callback`, and several, each with another port, let a person sign in where another program holds the first port.
- The app takes the first on which it can listen, in the order in which the capabilities list them.

A provider of which no client lists such an address shows no button, so a deployment can list one for a page of the web alone. The buttons draw the marks of GitHub and of Google for the keys `github` and `google`, and a key for any other, which `ProviderIcon` in `src/shell/provider.tsx` chooses.

## The icon

Replace `src-tauri/icons/source.png`, the template's plain square, with the product's own picture: a square one with transparency, 1024 by 1024, in the format of the template's file. Then:

```
just icons
```

The task makes each icon of `src-tauri/icons/` again from that picture. Commit them with it.

## The look

The app's look is in `src/components/` alone (UI-01, ADR-0014):

- `tokens.css` holds the values of the tokens, such as the colors and the radii, for the light and the dark theme. The shell's build makes the color of the window's background of the token `canvas`, so that one stays in the form `oklch(L C H)`, or the build fails, and says so (SHELL-107).
- `start.css` is the stylesheet of what the page shows before the window's code has loaded (STARTUP-034).
- `styles.css` holds the typefaces, whose files are in `fonts/`, and the rules that the page takes around the components.
- The look of a component that stands on a part of HeroUI's is its stylesheet in `css/`, such as `css/checkbox.css`, and the look of one that the kit takes from Beautiful UI is in its own file, such as `button.tsx` the classes of each variant of the button. `sidebar.css`, `qr-code.css` and `motion.css` hold the look of the sidebar, of the quick-response (QR) code and of the motion classes.
- `css/changes.css` holds the changes to the kit's look that the template makes, among them the values that the tokens take while the system asks for more contrast, and `css/forced-colors.css` what the components draw in the colors of the system's contrast theme.

A screen names a token through a class of Tailwind's, such as `bg-ink`, so a value that changes in `tokens.css` changes on every screen, and in the values that the tokens take while the system asks for more contrast, which read those of `tokens.css`, as the [spec of `components`](../spec/components.md#design) says. A typeface that changes takes its license's text in `licenses/`, and its line in `xtask/src/notices/own/parts.rs`, which `just licenses` holds to the list of CODE-11.

## The language

The window shows its words in English, the language of the design's boards (ADR-0024). An area keeps its words in `words.ts` in its directory, and its code reads them through `words`, in `src/components/language.ts`, as the [spec of `components`](../spec/components.md#design) says. A product that adds a language adds it to `Language` in that file, after which the compiler names each area's words that lack it, and gives each area its phrases in the new language. It chooses in the same file which language the window shows, `language`, and writes that language in the `lang` of `index.html` too, which is the page's language (UI-03). The words that the components give HeroUI's parts are the `components` area's, in `src/components/words.ts`, which the new language needs as each other area's do. Of the words that React Aria writes itself, those of its own tables, such as the name of the toasts' region, follow the window's language where React Aria carries that language, and are American English where it doesn't, and the names of a date field's parts follow the webview's data of the language (ADR-0029). A date and a time take the form of the device's region in whichever language the window shows (UI-12).

## The key of the updates

Every release is signed with a key that the product's owner makes once and then holds, since an installed app takes no update that another key signed (ADR-0009):

```
just update-key
```

The task makes the key, sets the repository's secrets on GitHub from it, and says where the file of the private half is. [Making the key](../operations/updates.md#making-the-key) says what it needs on the machine, which secrets it sets and when, and what its owner does with that file.

## The repository's settings on GitHub

These are kept outside the repository, so a person sets them by hand (OPS-01):

- The two secrets of the key of the updates, where neither `just update-key` nor `just update-secrets` can set them: [Making the key](../operations/updates.md#making-the-key) says when.
- The secrets of a certificate for Windows or for macOS, where the product has one ([Signatures](../operations/releases.md#signatures)). Without one, the installers carry no certificate's signature (ADR-0008).
- The private reporting of vulnerabilities, where the product's `SECURITY.md` names it as the way to report one.

## The files that the template speaks in

- `SECURITY.md` is the template's disclosure policy. The product replaces it with its own, as that file's last section says.
- `README.md` says what the template is and holds, and that it has no license. The product says those of itself, and keeps the list of the documents.
- `CHANGELOG.md` holds what the template's releases change. The product keeps its explanation and empties `Unreleased`, which then gathers what the product's own first release brings. What a later release of the template changes, the product reads in the template's changelog, and ports.
- `CLAUDE.md` holds the working rules for Claude Code, and opens by calling the repository a template to fork. The product says there what it is, and keeps the rules, or changes those that its owner decides otherwise, such as who starts a release.

## The first release

```
just release 0.1.0
```

[Releases](../operations/releases.md) says what the task checks first, what the run of CI then does, and what to do where it fails.
