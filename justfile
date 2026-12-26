# Every task of the repository, by group (OPS-01). CI runs these under the same names (CODE-03).

set windows-shell := ["powershell.exe", "-NoLogo", "-NoProfile", "-Command"]

# The versions of the tools that the tasks use beside the two toolchains, which rust-toolchain.toml
# and .node-version pin (CODE-01). `just tools` installs them.
just_version := "1.59.0"
cargo_deny_version := "0.22.3"
cargo_audit_version := "0.23.0"
cargo_about_version := "0.9.3"
cargo_cyclonedx_version := "0.5.10"
tauri_driver_version := "2.2.0"

xtask := "cargo run --locked --quiet --package xtask --"
tauri := "npx --no tauri"

# The image that holds what the tasks need on Linux, named for the directory of this checkout,
# and the directories of the machine that keep what the tasks download between its runs. A second
# checkout in a directory of another name, such as a git worktree, builds an image of its own with
# `just container`, or names this one's, as in `just --set image <name> in-container <task>`. It
# holds none of the window's packages until `just setup` runs in it, as `packages` installs them.
image := replace_regex(lowercase(file_name(justfile_directory())), '[^a-z0-9_.-]', '-') + "-tasks"
caches := home_directory() / ".cache" / image

# The size, in gibibytes, past which a task that builds first removes the build's directory (OPS-06).
build_limit := "20"

# Lists the tasks, by group: `just` with no task named runs it.
[private]
default:
    @just --list

# Prepares this machine: checks it, then installs the tools and the window's packages (OPS-02).
[group('develop')]
setup: check-machine tools packages

# Installs the window's packages as package-lock.json names them.
[private]
packages:
    npm ci

# Fails where this machine's Rust or Node.js is not the pinned version, or, on Linux, a library that the shell builds against is not found.
[private]
check-machine:
    {{ xtask }} setup

# Fails where a tool of the tasks, or the window's packages, on this machine are not what the justfile and package-lock.json pin, as after a pull that moved a pin (OPS-02).
[private]
check-installed:
    {{ xtask }} installed

# Removes the build's directory, target/, once it holds more than the limit above, so that the build after it starts afresh (OPS-06): Cargo keeps what every earlier set of dependencies and settings built, and removes none of it.
[unix]
[private]
bound-build:
    if [ -d target ] && [ "$(du -sk target | cut -f1)" -gt $(( {{ build_limit }} * 1048576 )) ]; then echo "target/ holds more than {{ build_limit }} GiB, so the build after this starts afresh"; cargo clean; fi

# Removes the build's directory, target/, once it holds more than the limit above, so that the build after it starts afresh (OPS-06): Cargo keeps what every earlier set of dependencies and settings built, and removes none of it.
[windows]
[private]
bound-build:
    if ((Test-Path -LiteralPath 'target') -and ((Get-ChildItem -LiteralPath 'target' -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum -gt {{ build_limit }}GB)) { Write-Output 'target/ holds more than {{ build_limit }} GiB, so the build after this starts afresh'; cargo clean; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }

# Installs the tools that the tasks use, at the versions that this file pins.
[group('develop')]
tools:
    cargo install --locked just --version {{ just_version }}
    cargo install --locked cargo-deny --version {{ cargo_deny_version }}
    cargo install --locked cargo-audit --version {{ cargo_audit_version }}
    cargo install --locked cargo-about --version {{ cargo_about_version }} --features cli
    cargo install --locked cargo-cyclonedx --version {{ cargo_cyclonedx_version }}
    cargo install --locked tauri-driver --version {{ tauri_driver_version }}

# Runs the app from the working tree, with the window served by a development server.
[group('develop')]
dev: bound-build check-installed
    {{ tauri }} dev -- --locked

# Photographs the built app's screens into target/look/, for a person to look at: each screen, or, as in `just look members`, those whose names hold the word, in both themes, at the size that the window opens at and at its smallest, zoomed to 100%, 150% and 200% (UI-11).
[group('develop')]
[linux]
look *screens: build-for-tests
    cargo run --locked --package app-tests --bin look -- {{ screens }}

# Starts an area of the window, with a page, a test and a spec, as in `just new-area project_notes "Project notes"`. The place of the page is `own`, `workspace` or `account` (OPS-09).
[group('develop')]
new-area name title place="own": check-installed
    {{ xtask }} new-area {{ quote(name) }} {{ quote(title) }} {{ quote(place) }}

# Formats the code of both halves.
[group('develop')]
fmt:
    cargo fmt --all
    npx --no biome check --write .

# Runs the shell tests, the window tests, and the tests of the checks, the Rust ones one at a time.
[group('develop')]
test: bound-build
    cargo test --locked --workspace --exclude app-tests --no-fail-fast -- --test-threads=1
    npx --no vitest run

# Runs the tests of what the shell keeps in this system, puts there and opens there, one at a time: its store of secrets, its clipboard, its browser and its program for files. On Linux they have a desktop session of their own. On Windows and macOS they empty the clipboard of what the person copied, and open a page in the browser, and a folder for a moment.
[group('develop')]
device-test: bound-build
    {{ if os() == "linux" { xtask + " in-session " } else { "" } }}cargo test --locked --package client --test shell_tests -- --ignored --test-threads=1

# Builds the app as the app tests run it, and runs them, one at a time.
[group('develop')]
[unix]
app-test: build-for-tests
    cargo test --locked --package app-tests --test app -- --test-threads=1

# Builds the app as the app tests run it, and runs them, one at a time.
[group('develop')]
[windows]
app-test: build-for-tests
    powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File tools/windows/app-test.ps1

# Builds the app as the app tests run it: with its window, as no installer, with the tests' settings.
[private]
build-for-tests: bound-build
    {{ tauri }} build --debug --no-bundle --config tests/app/tauri.conf.json -- --locked

# Builds this system's installer, with the license notices in it, and with the updater's signature where the environment holds the private key (OPS-01).
[group('develop')]
build: bound-build notices
    {{ xtask }} build

# Builds the image that holds what the tasks need on Linux.
[group('develop')]
container:
    docker build --build-arg UID={{ `id -u` }} --file tools/linux/Dockerfile --tag {{ image }} .

# Runs a task in a container of that image, as in `just in-container checks`.
[group('develop')]
in-container *task:
    mkdir -p {{ caches }}/cargo-registry {{ caches }}/cargo-git {{ caches }}/npm {{ caches }}/tauri {{ caches }}/ms-playwright
    docker run --rm --init --device /dev/fuse --cap-add SYS_ADMIN --security-opt apparmor:unconfined \
        --volume {{ justfile_directory() }}:/work \
        --volume {{ caches }}/cargo-registry:/home/tasks/.cargo/registry \
        --volume {{ caches }}/cargo-git:/home/tasks/.cargo/git \
        --volume {{ caches }}/npm:/home/tasks/.npm \
        --volume {{ caches }}/tauri:/home/tasks/.cache/tauri \
        --volume {{ caches }}/ms-playwright:/home/tasks/.cache/ms-playwright \
        --workdir /work {{ image }} just {{ task }}

# Runs the checks that need neither a built app, nor a database of advisories, nor a browser: the formatters, the lints, the links of the doc comments, the repository's files, the licenses, and the tests of `just test`.
[group('check')]
checks: check-installed fmt-check lint check-doc-links check-repository licenses test

# Runs what CI's jobs run on a push, on this system: the checks, the advisories, the tests of the system's services, the app tests, the app from the working tree, the check of an update, a renamed copy, and the components beside the kit's previews.
[group('check')]
ci: checks advisories device-test app-test dev-check update-check check-rename kit-check

# Fails where a file of code is not as its formatter leaves it (CODE-02).
[group('check')]
fmt-check:
    cargo fmt --all --check
    npx --no biome check --linter-enabled=false .

# Runs the lints of both halves, and fails on a warning (CODE-04).
[group('check')]
lint: bound-build
    cargo clippy --locked --workspace --all-targets -- -D warnings
    npx --no -- tsc --noEmit
    npx --no biome lint --error-on-warnings .

# Fails on a doc comment's link to an item that rustdoc can't resolve (DOC-12).
[group('check')]
check-doc-links: bound-build
    cargo doc --workspace --locked --no-deps --document-private-items

# Runs the checks that read the repository's files, such as the documents, the contract's coverage, the layout and the pins.
[group('check')]
check-repository:
    {{ xtask }} checks

# Checks the licenses of the dependencies of both halves against the list (CODE-11), and that no build holds a crate that deny.toml bans (SEC-13).
[group('check')]
licenses:
    cargo deny --locked check licenses sources bans
    {{ xtask }} check-licenses

# Fails while a dependency of either half has an advisory that a database lists, a vulnerability or another kind (SEC-12).
[group('check')]
advisories:
    {{ xtask }} check-advisories

# Runs the app as `just dev` does, until its log names its start, and stops it (OPS-02).
[group('check')]
dev-check:
    cargo test --locked --package app-tests --test dev -- --test-threads=1

# Shows an update from end to end, with this system's installer and a key that it makes (ADR-0004).
[group('check')]
update-check: bound-build notices
    {{ xtask }} build-for-update-check
    cargo test --locked --package app-tests --test installed -- --test-threads=1

# Fails unless a copy that `just rename` renamed, and in which `just new-area` started areas, passes `just checks` and `just app-test` (OPS-04, OPS-09).
[group('check')]
check-rename:
    {{ xtask }} check-rename

# Compares each component with the kit's preview of it, in a browser that it installs first, and fails where a picture of the two differs (ADR-0003).
[group('check')]
kit-check:
    npx --no playwright-core install --only-shell chromium
    node tests/kit/compare.ts

# Takes the contract at the file, where one is given, as the copy, makes the types of both halves from the copy, and fails on what of it no area holds, and on what an area holds that it lacks (ARCH-04, DOC-14).
[group('generate')]
contract *file:
    {{ xtask }} contract {{ if file == "" { "" } else { quote(file) } }}

# Makes the app's icons again from src-tauri/icons/source.png, the picture that a product replaces.
[group('generate')]
icons:
    {{ xtask }} icons

# Writes the license notices of what the app is built from (CODE-12).
[group('generate')]
notices:
    {{ xtask }} notices

# Names the product, as in `just rename "Acme Notes" com.acme.notes acme/notes-client` (OPS-04).
[group('product')]
rename name identifier updates:
    {{ xtask }} rename {{ quote(name) }} {{ quote(identifier) }} {{ quote(updates) }}

# Sets the API that the product's installers reach, as in `just api-address https://api.acme.example` (OPS-08).
[group('product')]
api-address address:
    {{ xtask }} api-address {{ quote(address) }}

# Makes the key pair that signs the product's updates, once, and sets the repository's two secrets from it (OPS-05).
[group('product')]
update-key file="": packages
    {{ xtask }} update-key {{ if file == "" { "" } else { quote(file) } }}

# Sets the repository's two secrets again from the key's private half, its file or its pasted text (OPS-05).
[group('product')]
update-secrets file="":
    {{ xtask }} update-secrets {{ if file == "" { "" } else { quote(file) } }}

# Releases main as a version, as in `just release 1.4.0`; without one, shows what OPS-03 says it shows, such as the versions that can come next.
[group('release')]
release version="":
    {{ xtask }} release {{ version }}

# In a run of CI: decides whether a commit asks for a release that this run makes.
[private]
release-ready:
    {{ xtask }} release-ready

# In a run of CI that releases: builds this system's installer, signed as the secrets allow, and gathers the release's files of this system.
[private]
release-build:
    {{ xtask }} release-build

# In a run of CI that releases: installs this system's installer of the release as a person does, starts the app, and fails unless its log names its start as the release's version and says that its window drew a screen (OPS-03).
[private]
release-check:
    cargo test --locked --package app-tests --test released -- --test-threads=1

# In a run of CI that releases: checks the packages of every system, and publishes the release under its tag.
[private]
release-publish:
    {{ xtask }} release-publish
