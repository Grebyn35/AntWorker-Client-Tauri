# Every task of the repository. CI runs these under the same names (CODE-03).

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

# The image that holds what the tasks need on Linux, and the directories of the machine that
# keep what the tasks download between its runs.
image := "antworker-client-tasks"
caches := home_directory() / ".cache" / "antworker-client-tasks"

# Lists the tasks.
default:
    @just --list --unsorted

# Installs the tools that the tasks use, at the versions above.
tools:
    cargo install --locked just --version {{ just_version }}
    cargo install --locked cargo-deny --version {{ cargo_deny_version }}
    cargo install --locked cargo-audit --version {{ cargo_audit_version }}
    cargo install --locked cargo-about --version {{ cargo_about_version }} --features cli
    cargo install --locked cargo-cyclonedx --version {{ cargo_cyclonedx_version }}
    cargo install --locked tauri-driver --version {{ tauri_driver_version }}

# Installs the window's packages as package-lock.json names them.
setup:
    npm ci

# Runs the app from the working tree, with the window served by a development server.
dev:
    {{ tauri }} dev

# Formats the code of both halves.
fmt:
    cargo fmt --all
    npx --no biome check --write .

# Runs every check that needs no built app: the formatters, the lints, the checks of the documents, of the contract and of the layout, the licenses, and the shell tests and the window tests.
checks: fmt-check lint check-repository licenses test

# Fails where a file of code is not as its formatter leaves it (CODE-02).
fmt-check:
    cargo fmt --all --check
    npx --no biome format .

# Runs the lints of both halves, and fails on a warning (CODE-04).
lint:
    cargo clippy --locked --workspace --all-targets -- -D warnings
    npx --no tsc --noEmit
    npx --no biome lint --error-on-warnings .

# Runs the checks that read the repository's files: the documents, the map from behaviors to tests, the contract's coverage, the layout, the files' lengths and the pins.
check-repository:
    {{ xtask }} checks

# Checks the licenses of the dependencies of both halves against the list (CODE-11).
licenses:
    cargo deny --locked check licenses sources bans
    {{ xtask }} check-licenses

# Fails while a dependency of either half has a vulnerability that an advisory database lists (SEC-12).
advisories:
    {{ xtask }} check-advisories

# Runs the shell tests, the window tests, and the tests of the checks.
test:
    cargo test --locked --workspace --exclude app-tests --no-fail-fast
    npx --no vitest run

# Builds the app as the app tests run it: with its window, as no installer, with the tests' settings.
build-for-tests:
    {{ tauri }} build --debug --no-bundle --config tests/app/tauri.conf.json

# Runs the app tests against the build of `build-for-tests`, one at a time.
app-test: build-for-tests
    cargo test --locked --package app-tests --test app -- --test-threads=1

# Shows an update from end to end: builds an older and a newer version as this system's installer, signed with a key that it makes, installs the older, and lets it update to the newer (ADR-0004).
update-check: notices
    {{ xtask }} build-for-update-check
    cargo test --locked --package app-tests --test installed -- --test-threads=1

# Writes the license notices of what the app is built from (CODE-12).
notices:
    {{ xtask }} notices

# Builds this system's installer, with the license notices in it.
build: notices
    {{ tauri }} build --config src-tauri/tauri.bundle.conf.json

# Makes the key pair that signs this product's updates, once, on a machine of whoever holds the key: the private half goes to the file that is named, outside the repository, and the public half into the build's settings (ADR-0009).
update-key file:
    {{ xtask }} update-key "{{ file }}"

# Fails where the release job can't make a release: its tag is not the app's version, or a key of the updates is missing.
release-ready:
    {{ xtask }} release-ready

# Builds this system's installer for a release, signed as the release job's secrets allow, and gathers the release's files of this system.
release-build:
    {{ xtask }} release-build

# Publishes the release of the release job's tag from the files that the systems' builds gathered.
release-publish:
    {{ xtask }} release-publish

# Builds the image that holds what the tasks need on Linux.
container:
    docker build --build-arg UID={{ `id -u` }} --file tools/linux/Dockerfile --tag {{ image }} .

# Runs a task in a container of that image, as in `just in-container checks`.
in-container *task:
    mkdir -p {{ caches }}/cargo-registry {{ caches }}/cargo-git {{ caches }}/npm {{ caches }}/tauri
    docker run --rm --init --device /dev/fuse --cap-add SYS_ADMIN --security-opt apparmor:unconfined \
        --volume {{ justfile_directory() }}:/work \
        --volume {{ caches }}/cargo-registry:/home/tasks/.cargo/registry \
        --volume {{ caches }}/cargo-git:/home/tasks/.cargo/git \
        --volume {{ caches }}/npm:/home/tasks/.npm \
        --volume {{ caches }}/tauri:/home/tasks/.cache/tauri \
        --workdir /work {{ image }} just {{ task }}
