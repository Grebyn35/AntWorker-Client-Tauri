//! Writes the license notices of what the app is built from (CODE-12), into `target/notices/`,
//! which the build of an installer puts into the app.
//!
//! `shell.txt` holds the license texts of the crates, as `cargo about` writes them through
//! `about.hbs`. `window.txt` holds those of the packages whose code may reach the window's
//! bundle, from the files of each package's own folder, the path that `package-lock.json` gives
//! it: the build of the window fails where its bundle holds code of any other, as
//! `vite.config.ts` says.

use std::fs;
use std::path::Path;
use std::process::Command;

use crate::licenses::packages;

/// Writes the two files.
///
/// # Errors
///
/// Fails, with what failed, where `target/notices/` can't be made, where `cargo about` can't run
/// or fails, where `package-lock.json` can't be read as [`packages`] says, where a package's
/// folder can't be read or holds no file whose name starts with `LICENSE`, `LICENCE`, `COPYING`
/// or `NOTICE`, in any case, where such a file can't be read as text, and where `window.txt`
/// can't be written.
pub fn write(root: &Path, _arguments: &[String]) -> Result<(), String> {
    let directory = root.join("target").join("notices");
    fs::create_dir_all(&directory).map_err(|error| format!("{}: {error}", directory.display()))?;
    let shell = directory.join("shell.txt");
    let status = Command::new("cargo")
        .args(["about", "generate", "--locked", "--fail", "--manifest-path"])
        .arg(root.join("src-tauri").join("Cargo.toml"))
        .arg("--config")
        .arg(root.join("about.toml"))
        .arg("--output-file")
        .arg(&shell)
        .arg(root.join("about.hbs"))
        .current_dir(root)
        .status()
        .map_err(|error| format!("cargo about: {error}"))?;
    if !status.success() {
        return Err(format!("cargo about failed: {status}"));
    }
    let window = directory.join("window.txt");
    fs::write(&window, of_the_window(root)?)
        .map_err(|error| format!("{}: {error}", window.display()))
}

/// The notices of the window's packages: for each, its name, its version and its license, and
/// then each file of its folder whose name starts as [`write()`] says, in the order of the names.
fn of_the_window(root: &Path) -> Result<String, String> {
    let mut notices = String::from(
        "The license texts of the packages that the window is built from.\n\nEach block below starts with a line that holds a package's name and version between two runs\nof four equals signs, and gives the package's license and then its files of license texts and\nnotices. The source of each package is had from https://www.npmjs.com/package/ and the\npackage's name.\n",
    );
    for package in packages(root)? {
        let directory = root.join(&package.path);
        let mut files = Vec::new();
        let entries = fs::read_dir(&directory)
            .map_err(|error| format!("{}: {error}", directory.display()))?;
        for entry in entries {
            let entry = entry.map_err(|error| format!("{}: {error}", directory.display()))?;
            let name = entry.file_name().to_string_lossy().into_owned();
            let upper = name.to_uppercase();
            if ["LICENSE", "LICENCE", "COPYING", "NOTICE"]
                .iter()
                .any(|starts| upper.starts_with(starts))
            {
                files.push((name, entry.path()));
            }
        }
        if files.is_empty() {
            return Err(format!(
                "{}: the package holds no file of a license's text",
                directory.display()
            ));
        }
        files.sort();
        notices.push_str(&format!(
            "\n==== {} {} ====\nLicense: {}\n",
            package.name,
            package.version,
            package.license.as_deref().unwrap_or("none named")
        ));
        for (name, path) in files {
            let text = fs::read_to_string(&path)
                .map_err(|error| format!("{}: {error}", path.display()))?;
            notices.push_str(&format!("\n---- {name} ----\n{text}\n"));
        }
    }
    Ok(notices)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::fixture::Tree;

    #[test]
    fn code_12_a_package_that_the_lock_file_nests_under_another_gives_its_own_files() {
        let root = Tree::empty();
        root.write(
            "package-lock.json",
            r#"{"packages": {"": {},
                "node_modules/a": {"version": "1.0.0", "license": "MIT"},
                "node_modules/b": {"version": "1.0.0", "license": "MIT"},
                "node_modules/b/node_modules/a": {"version": "2.0.0", "license": "ISC"}}}"#,
        )
        .write("node_modules/a/LICENSE", "the license of a 1.0.0")
        .write("node_modules/b/LICENSE", "the license of b")
        .write(
            "node_modules/b/node_modules/a/LICENSE",
            "the license of a 2.0.0",
        );

        let notices = of_the_window(root.root()).expect("the notices");

        for (block, text) in [
            ("==== a 1.0.0 ====", "the license of a 1.0.0"),
            ("==== a 2.0.0 ====", "the license of a 2.0.0"),
            ("==== b 1.0.0 ====", "the license of b"),
        ] {
            let (_, after) = notices.split_once(block).expect("the package's block");
            let own = after.split("\n==== ").next().unwrap_or_default();
            assert!(own.contains(text), "{block}: {own}");
        }
    }
}
