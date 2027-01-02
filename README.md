# AntWorker Client

The repository in which a desktop client for workspace-based products is built, as a template that a product starts from. The client is being built, in the steps of its plan. What is built so far opens a window, keeps a log, updates itself from the repository's releases, and holds the components that the screens are built from. The shell sends the API's operations, with the session's tokens kept in the system's store of secrets and refreshed before their access token expires, holds the API's stream of events open, and sends the API its telemetry while the deployment offers it and the person agrees. The window reads the API's capabilities, registers a person and signs them in, with a password or through a provider, with the steps that their account owes, has them set a new password in the place of a forgotten one, and shows them their workspaces, the members and the files of the open one, and the files of their own, as they change, with the upload and the download of a file. It has them create a workspace, rename it, change its picture, leave it, hand it over and delete it, and shows them its audit log. It has them give a member another role, remove one, invite someone to it, and look after the invitations that wait, and shows them their own invitations, which they accept or decline. It has them change their name, their photo, their email address and how they sign in, with an authenticator app as a second step, and sign their other devices out. The repository holds the plan, the client's architecture, the rules of the work, the design that the client is written from, and the code with its tests and its checks.

[The plan](docs/plan.md) says what the client is built from, and in which steps: a Tauri app, written against the contract of the AntWorker API and nothing else of an API.

## What the repository holds

- [docs/plan.md](docs/plan.md): what the client is built from, the steps in which it is built and what each ends with, its areas, the systems it is built for, what the app does on the device, and what is done with the repository.
- [docs/architecture.md](docs/architecture.md): how the client is put together, which is its two halves, its areas in the code, what decides what a screen offers and the foundation that the areas stand on, with the glossary.
- [docs/coverage.md](docs/coverage.md): the areas that a client of the contract has to decide, from the lists that it names, and where each is decided.
- [docs/standards/](docs/standards/README.md): the rules every change follows, and how a review runs and ends.
- [docs/spec/](docs/spec/README.md): what each area guarantees, written as each area is built.
- [docs/adr/](docs/adr/): the architecture decision records (ADRs), each decision with why it was made.
- [docs/operations/](docs/operations/ci.md): how a machine is set up, how the client is built, checked and released, how an installed app updates, the threat model, and the map of the security bar's requirements.
- [docs/guides/](docs/guides/): how a developer carries out a piece of work: [starting a product](docs/guides/starting-a-product.md) from the template, and [adding an area](docs/guides/adding-an-area.md).
- [SECURITY.md](SECURITY.md): how a vulnerability is reported.
- [CHANGELOG.md](CHANGELOG.md): what each release changes, for the forks that port it.
- [design/](design/README.md): the design's boards and the kit of components, a reference that the client is written from.
- [CLAUDE.md](CLAUDE.md): the rules of how a working session works, for Claude Code.
- [.claude/](.claude/): the Claude Code agent and skill definitions, with the conformance reviewer.

## Quickstart

A machine needs what [docs/operations/ci.md](docs/operations/ci.md#what-a-machine-needs) lists for its system. The first tasks:

```
just          # lists the tasks, by group, each with a line of what it does
just setup    # checks the machine, then installs the tools and the window's packages
just dev      # runs the app from the working tree
just checks   # runs the checks that need neither a built app, nor a database of advisories, nor a browser
```

## Starting a product

No product can start from the template yet: the client is being built, and the plan's last step ends with a release candidate. [The guide to starting a product](docs/guides/starting-a-product.md) holds what a product sets of what is built so far, such as its name, its icon, its look, its language and the key of its updates, and [the guide to adding an area](docs/guides/adding-an-area.md) how it gets parts of its own.

## License and suggestions

The template has no license: anyone may read it, and nobody but its owner may build on it. What `design/` holds of others' work keeps the license it came under, and [design/README.md](design/README.md) lists what the kit's README names of it. So does what `src/components/` holds of others' work, Beautiful UI's source, HeroUI's rules of its parts' layout and those that fade the ends of a row of tabs, the two typefaces, and the encoding of a quick-response (QR) code of Project Nayuki's QR Code generator library, whose license texts are in `src/components/licenses/`. An issue or a pull request that suggests a change is read as time allows, and none is promised an answer or a merge.
