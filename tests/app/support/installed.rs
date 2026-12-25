//! The builds that the check of an update installs and serves, which `just update-check` makes,
//! the installer of a release, which the release job builds, and the system's way to install one.

use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use serde_json::Value;
use test_support::{INSTALLER_BOUND, status_within};

use crate::app::{App, identifier, repository, settings};

/// What `just update-check` built: an older version as this system's installer, and a newer
/// one as the package that an installed app updates to, signed with a key of the check's own.
pub struct Builds {
    /// The name under which the systems know the check's builds, which is not the product's,
    /// so that the check touches no app that a person installed.
    pub name: String,
    /// The version of the build that the check installs.
    pub older_version: String,
    /// That build, as this system's installer.
    pub older_installer: PathBuf,
    /// The version of the build that the installed app updates to.
    pub newer_version: String,
    /// That build, as the package that an installed app updates to.
    pub newer_package: PathBuf,
    /// The signature of the newer package, as a release's file names it.
    pub newer_signature: String,
}

impl Builds {
    /// Reads what was built.
    ///
    /// # Panics
    ///
    /// Panics where `just update-check` has built nothing.
    #[must_use]
    pub fn read() -> Self {
        let directory = repository().join("target/update-check");
        let list = std::fs::read_to_string(directory.join("builds.json"))
            .expect("the builds are there: `just update-check` makes them");
        let list: Value = serde_json::from_str(&list).expect("the list of the builds is JSON");
        let text = |name: &str| {
            list[name]
                .as_str()
                .unwrap_or_else(|| panic!("the list names {name}"))
                .to_owned()
        };
        let signature = std::fs::read_to_string(directory.join(text("newer_signature")))
            .expect("the newer package has a signature");
        Self {
            name: text("name"),
            older_version: text("older_version"),
            older_installer: directory.join(text("older_installer")),
            newer_version: text("newer_version"),
            newer_package: directory.join(text("newer_package")),
            newer_signature: signature,
        }
    }
}

/// The installer of a release for this system, as the release job's build left it in
/// `target/release-files/`, with what the release's settings and its manifest say of the app.
pub struct Release {
    /// The product's name.
    pub name: String,
    /// The identifier that the systems know the app by.
    pub identifier: String,
    /// The version that the release's commit gives the app.
    pub version: String,
    /// The release's installer for this system.
    pub installer: PathBuf,
}

impl Release {
    /// Reads what the release job's build left.
    ///
    /// # Panics
    ///
    /// Panics where `target/release-files/` holds other than one installer of this system, or
    /// the settings or the manifest lack what is read of them.
    #[must_use]
    pub fn read() -> Self {
        let ending = if cfg!(windows) {
            "-setup.exe"
        } else if cfg!(target_os = "macos") {
            ".dmg"
        } else {
            ".AppImage"
        };
        let files = repository().join("target/release-files");
        let installers: Vec<PathBuf> = std::fs::read_dir(&files)
            .expect("the release's files are there: the release job's build makes them")
            .map(|entry| {
                entry
                    .expect("each entry of the release's files can be read")
                    .path()
            })
            .filter(|path| path.to_string_lossy().ends_with(ending))
            .collect();
        let [installer] = installers.as_slice() else {
            panic!(
                "{} holds {} files that end with {ending}, and one is expected",
                files.display(),
                installers.len()
            );
        };
        let settings = settings();
        let text = |name: &str| {
            settings[name]
                .as_str()
                .unwrap_or_else(|| panic!("the app's settings name {name}"))
                .to_owned()
        };
        let version = include_str!("../../../src-tauri/Cargo.toml")
            .lines()
            .find_map(|line| line.strip_prefix("version = \""))
            .and_then(|rest| rest.strip_suffix('"'))
            .expect("the shell's manifest names the app's version");
        Self {
            name: text("productName"),
            identifier: text("identifier"),
            version: version.to_owned(),
            installer: installer.clone(),
        }
    }
}

/// An app that the system's installer installed, which is removed when this is dropped.
pub struct Installed {
    /// The installed app.
    pub app: App,
    /// The directory that holds what the installer put on the device beside the program, such
    /// as the license notices. On Linux it is unpacked from the `.AppImage` when it is asked for.
    resources: PathBuf,
    _own: Option<tempfile::TempDir>,
    #[cfg_attr(
        not(windows),
        expect(
            dead_code,
            reason = "only the setup program leaves a program that removes the app"
        )
    )]
    uninstaller: Option<PathBuf>,
}

impl Installed {
    /// Installs the older build as a person does on this system.
    ///
    /// # Panics
    ///
    /// Panics where the system's installer fails.
    #[must_use]
    pub fn install(builds: &Builds) -> Self {
        install(&builds.older_installer, &builds.name, identifier())
    }

    /// Installs the release's installer as a person does on this system.
    ///
    /// # Panics
    ///
    /// Panics where the system's installer fails.
    #[must_use]
    pub fn install_release(release: &Release) -> Self {
        install(
            &release.installer,
            &release.name,
            release.identifier.clone(),
        )
    }

    /// The directory of what the app carries beside its program.
    ///
    /// # Panics
    ///
    /// Panics on Linux where the `.AppImage` can't be unpacked.
    #[must_use]
    pub fn resources(&self) -> PathBuf {
        if cfg!(target_os = "linux") {
            let into = self.resources.clone();
            let mut unpacks = Command::new(self.app.program());
            unpacks
                .arg("--appimage-extract")
                .current_dir(&into)
                .stdout(Stdio::null());
            run(unpacks);
            return into.join("squashfs-root/usr/lib");
        }
        self.resources.clone()
    }
}

/// Installs `installer`, the installer of an app whose name is `name`, which the systems know
/// by `identifier`.
#[cfg(target_os = "linux")]
fn install(installer: &Path, _name: &str, identifier: String) -> Installed {
    use std::os::unix::fs::PermissionsExt;

    let own = tempfile::tempdir().expect("the system gives a temporary directory");
    let program = own.path().join("installed.AppImage");
    std::fs::copy(installer, &program).expect("the AppImage is copied");
    std::fs::set_permissions(&program, std::fs::Permissions::from_mode(0o755))
        .expect("the AppImage may run");
    let resources = own.path().join("unpacked");
    std::fs::create_dir(&resources).expect("a directory to unpack into");
    Installed {
        app: App::known_as(program, identifier),
        resources,
        _own: Some(own),
        uninstaller: None,
    }
}

/// Installs `installer`, the installer of an app whose name is `name`, which the systems know
/// by `identifier`.
#[cfg(target_os = "macos")]
fn install(installer: &Path, name: &str, identifier: String) -> Installed {
    let own = tempfile::tempdir().expect("the system gives a temporary directory");
    // The system's temporary directory is reached through a link, and Tauri's updater refuses
    // to read the app's own place through one, so the app is put at the path behind the link.
    let behind = own
        .path()
        .canonicalize()
        .expect("the temporary directory has a path of its own");
    let mount = behind.join("mount");
    let applications = behind.join("Applications");
    std::fs::create_dir(&applications).expect("a directory for the app");
    let mut mounts = Command::new("hdiutil");
    mounts
        .args(["attach", "-nobrowse", "-readonly", "-mountpoint"])
        .arg(&mount)
        .arg(installer);
    run(mounts);
    let bundle = format!("{name}.app");
    let mut copies = Command::new("cp");
    copies.arg("-R").arg(mount.join(&bundle)).arg(&applications);
    run(copies);
    let mut unmounts = Command::new("hdiutil");
    unmounts.arg("detach").arg(&mount);
    run(unmounts);
    let bundle = applications.join(bundle);
    let program = bundle.join("Contents/MacOS/client");
    Installed {
        app: App::known_as(program, identifier),
        resources: bundle.join("Contents/Resources"),
        _own: Some(own),
        uninstaller: None,
    }
}

/// Installs `installer`, the installer of an app whose name is `name`, which the systems know
/// by `identifier`.
#[cfg(windows)]
fn install(installer: &Path, name: &str, identifier: String) -> Installed {
    // `/S` installs without a window, for the person's account alone, as the setup program is built.
    let mut installs = Command::new(installer);
    installs.arg("/S");
    run(installs);
    let local = PathBuf::from(
        std::env::var_os("LOCALAPPDATA")
            .expect("the system names the person's local application data"),
    );
    let directory = local.join(name);
    Installed {
        app: App::known_as(directory.join("client.exe"), identifier),
        resources: directory.clone(),
        _own: None,
        uninstaller: Some(directory.join("uninstall.exe")),
    }
}

impl Drop for Installed {
    fn drop(&mut self) {
        end_all(self.app.program());
        #[cfg(windows)]
        if let Some(uninstaller) = &self.uninstaller
            && let Some(directory) = uninstaller.parent()
        {
            // `_?=` makes the uninstaller run in place, so that this waits for its end.
            let in_place = format!("_?={}", directory.display());
            // An uninstaller that fails leaves the check's own app, which the next install replaces.
            let mut removes = Command::new(uninstaller);
            removes.arg("/S").arg(in_place);
            let _left = status_within(removes, INSTALLER_BOUND);
        }
    }
}

/// Ends every process that runs the program at `program`, also one that the app started when
/// it opened itself again.
pub fn end_all(program: &Path) {
    #[cfg(windows)]
    crate::processes::end_processes_of(program);
    #[cfg(not(windows))]
    {
        // On Linux the program that runs is inside the mounted `.AppImage`, under its own name.
        let pattern = if cfg!(target_os = "linux") {
            "/usr/bin/client".to_owned()
        } else {
            program.display().to_string()
        };
        for pattern in [pattern, program.display().to_string()] {
            let mut ends = Command::new("pkill");
            ends.args(["-KILL", "-f", &pattern]);
            // A program that no process runs needs no end, so what the system's tool answers is left.
            let _none_runs = status_within(ends, test_support::PROGRAM_BOUND);
        }
    }
}

/// Runs `command`, one of the steps by which an app is installed, unpacked or removed, to its end,
/// and fails unless it succeeds within [`INSTALLER_BOUND`].
fn run(command: Command) {
    let succeeds = format!("{command:?} succeeds");
    let status = status_within(command, INSTALLER_BOUND);
    assert!(status.is_some_and(|status| status.success()), "{succeeds}");
}
