# AntWorker Client

A desktop client for workspace-based products, built as a template: a product starts from a repository made from it, and adds its own screens. It is a Tauri app for an API that serves the contract of the AntWorker API, and it knows that API by its contract alone, so it works with every API that serves the contract.

The client isn't built yet. The repository holds the plan that it is built by, and the rules of the work.

## What the repository holds

- [docs/plan.md](docs/plan.md): what the client is built from, the steps in which it is built and what each ends with, its areas, and what the app does on the device.
- [docs/standards/](docs/standards/README.md): the rules every change follows, and how a review runs and ends.
- [docs/spec/](docs/spec/README.md): what each area guarantees, written as each area is built.
- [docs/adr/](docs/adr/): the architecture decision records (ADRs), each decision with why it was made.
- [design/](design/README.md): the design's boards and the kit of components, which the client is written from and holds no file of.
- [CLAUDE.md](CLAUDE.md): the working rules for Claude Code sessions.
- [.claude/](.claude/): the Claude Code agent and skill definitions, with the conformance reviewer.

## Starting a product

No product can start from the template yet. The plan's last step ends with a release candidate, and with the guide to starting a product from it.

## License and suggestions

The template has no license: anyone may read it, and nobody but its owner may build on it. What `design/` holds of others' work keeps the license it came under, as [design/README.md](design/README.md) lists. An issue or a pull request that suggests a change is read as time allows, and none is promised an answer or a merge.
