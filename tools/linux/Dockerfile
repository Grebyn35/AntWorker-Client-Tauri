# What the repository's tasks need on Linux, as an image: the system's packages of packages.txt,
# the two pinned toolchains, and the tools that `just tools` installs. `just container` builds
# the image, and `just in-container <task>` runs a task in it.
FROM ubuntu:22.04@sha256:b000e69a50ff940390233025e7a337fb8469b509e2334fa4d018ac30f3e18cdb

ARG UID=1000
ENV DEBIAN_FRONTEND=noninteractive

COPY tools/linux/packages.txt /tmp/packages.txt
RUN apt-get update \
    && xargs -a /tmp/packages.txt apt-get install -y --no-install-recommends \
    && rm -rf /var/lib/apt/lists/* /tmp/packages.txt

RUN useradd --create-home --uid ${UID} tasks
USER tasks
ENV HOME=/home/tasks
ENV PATH=/home/tasks/.cargo/bin:/home/tasks/node/bin:${PATH}
# The directories that a run of the image may bring from the machine, made here so that they are
# the user's own and not the system's.
RUN mkdir -p /home/tasks/.cargo/registry /home/tasks/.cargo/git /home/tasks/.npm /home/tasks/.cache/tauri /home/tasks/.cache/ms-playwright /home/tasks/pins
WORKDIR /home/tasks/pins

# rustup, at the version named here, whose installer is checked against the checksum that rustup
# publishes for that version, and with it the Rust toolchain that rust-toolchain.toml pins.
ARG RUSTUP_VERSION=1.29.3
COPY --chown=tasks rust-toolchain.toml ./
RUN from="https://static.rust-lang.org/rustup/archive/${RUSTUP_VERSION}/x86_64-unknown-linux-gnu" \
    && cd /tmp \
    && curl --proto '=https' --tlsv1.2 -sSfO "${from}/rustup-init" \
    && curl --proto '=https' --tlsv1.2 -sSf "${from}/rustup-init.sha256" | sha256sum --check - \
    && chmod +x rustup-init \
    && ./rustup-init -y --default-toolchain none --profile minimal \
    && rm rustup-init \
    && cd /home/tasks/pins \
    && rustup show active-toolchain

# The Node.js that .node-version pins, checked against the release's own list of checksums.
COPY --chown=tasks .node-version ./
RUN version="v$(cat .node-version)" \
    && cd /tmp \
    && curl --proto '=https' --tlsv1.2 -sSfO "https://nodejs.org/dist/${version}/node-${version}-linux-x64.tar.xz" \
    && curl --proto '=https' --tlsv1.2 -sSf "https://nodejs.org/dist/${version}/SHASUMS256.txt" \
        | grep " node-${version}-linux-x64.tar.xz\$" | sha256sum --check - \
    && mkdir /home/tasks/node \
    && tar -xJf "node-${version}-linux-x64.tar.xz" -C /home/tasks/node --strip-components=1 \
    && rm "node-${version}-linux-x64.tar.xz" \
    && node --version && npm --version

# `just` itself, at the version that the justfile names, and then the tools that it installs.
COPY --chown=tasks justfile ./
RUN cargo install --locked just --version "$(sed -n 's/^just_version := "\(.*\)"$/\1/p' justfile)" \
    && just tools \
    && rm -rf /home/tasks/.cargo/registry/* /home/tasks/.cargo/git/*

WORKDIR /work
