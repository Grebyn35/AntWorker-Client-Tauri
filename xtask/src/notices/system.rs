//! On Linux, the notices of the libraries of the system that the `.AppImage` carries (CODE-11,
//! CODE-12): `system.txt`, which names the system, the packages of [`LIBRARIES`] with their files,
//! and where their source is had, and the license file of each of those packages, in `system/`.

use std::fs;
use std::path::Path;

/// The list of the library files that the `.AppImage` may carry, by package, from the root.
pub const LIBRARIES: &str = "tools/linux/appimage-libraries.txt";

/// The file in which a Linux system names itself.
const OS_RELEASE: &str = "/etc/os-release";

/// Where the system keeps the license file of each package, as `<package>/copyright`.
const DOCS: &str = "/usr/share/doc";

/// Where the archive of Ubuntu's packages gives a package's source, followed by the name of the
/// package's source.
const UBUNTU_SOURCES: &str = "https://launchpad.net/ubuntu/+source/";

/// Writes, into `directory`, `system.txt` as [`of_the_system`] gives it for [`LIBRARIES`] under
/// `root` and the system's [`OS_RELEASE`], and the license file of each package of the list, from
/// [`DOCS`], as `system/<package>/copyright`, in place of what `system/` held.
///
/// # Errors
///
/// Fails, with what failed, where the list or [`OS_RELEASE`] can't be read, where
/// [`of_the_system`] fails, where a package's license file can't be read, and where a file can't
/// be written.
pub fn write(root: &Path, directory: &Path) -> Result<(), String> {
    let list_path = root.join(LIBRARIES);
    let list = fs::read_to_string(&list_path)
        .map_err(|error| format!("{}: {error}", list_path.display()))?;
    let named = fs::read_to_string(OS_RELEASE).map_err(|error| format!("{OS_RELEASE}: {error}"))?;
    let packages = listed(&list)?;
    let system = directory.join("system.txt");
    fs::write(&system, of_the_system(&named, &packages)?)
        .map_err(|error| format!("{}: {error}", system.display()))?;
    let texts = directory.join("system");
    if texts.exists() {
        fs::remove_dir_all(&texts).map_err(|error| format!("{}: {error}", texts.display()))?;
    }
    for (package, _) in &packages {
        let from = Path::new(DOCS).join(package).join("copyright");
        let to = texts.join(package);
        fs::create_dir_all(&to).map_err(|error| format!("{}: {error}", to.display()))?;
        fs::copy(&from, to.join("copyright")).map_err(|error| {
            format!(
                "{}: {error}: {LIBRARIES} lists {package}, whose license file this system doesn't hold",
                from.display()
            )
        })?;
    }
    Ok(())
}

/// The packages of `list`, each with the line's text after its `:`: of each line that is neither
/// empty nor starts with `#`, what stands before its first `:`, and what follows it, without the
/// spaces around either.
///
/// # Errors
///
/// Fails, naming the line, on such a line that holds no `:`, or whose package is empty or holds a
/// space or a `/`.
pub fn listed(list: &str) -> Result<Vec<(String, String)>, String> {
    let mut packages = Vec::new();
    for line in list.lines() {
        if line.trim().is_empty() || line.starts_with('#') {
            continue;
        }
        let (package, files) = line
            .split_once(':')
            .ok_or_else(|| format!("{LIBRARIES}: `{line}` names no package before a `:`"))?;
        let package = package.trim();
        if package.is_empty() || package.contains([' ', '/']) {
            return Err(format!(
                "{LIBRARIES}: `{line}` names no package before a `:`"
            ));
        }
        packages.push((package.to_owned(), files.trim().to_owned()));
    }
    Ok(packages)
}

/// The text of `system.txt` for a build on the system that `os_release`, the text of
/// [`OS_RELEASE`], names, with `packages` and their files: the system by its `PRETTY_NAME`, and,
/// where its `ID` is `ubuntu`, the address of [`UBUNTU_SOURCES`]. It reads each line that is a
/// name, `=` and a value, with the value's quotes, double or single, taken off, and takes the
/// first such line of a name.
///
/// # Errors
///
/// Fails where `os_release` holds no `PRETTY_NAME`.
fn of_the_system(os_release: &str, packages: &[(String, String)]) -> Result<String, String> {
    let value = |name: &str| {
        os_release.lines().find_map(|line| {
            let value = line.strip_prefix(name)?.strip_prefix('=')?;
            Some(value.trim_matches(['"', '\'']).to_owned())
        })
    };
    let system = value("PRETTY_NAME").ok_or(format!("{OS_RELEASE} names no PRETTY_NAME"))?;
    let archive = if value("ID").as_deref() == Some("ubuntu") {
        format!(", at {UBUNTU_SOURCES} and the name of the package's source")
    } else {
        String::new()
    };
    let mut text = format!(
        "The libraries of the system that the .AppImage carries.\n\nThe .AppImage carries libraries of the system that it was built on, {system}, so that\nthe app runs on other Linux systems too. Each line below names a package of that system, and\nthe library files of it that the .AppImage carries. The license file of each package is in the\nfolder system/ beside this file, in the folder named for the package. The source of each\nlibrary is had from that system's archive of packages{archive}, at the version\nthat the system held when the .AppImage was built.\n\n"
    );
    for (package, files) in packages {
        text.push_str(&format!("{package}: {files}\n"));
    }
    Ok(text)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A list of two packages, as the file of [`LIBRARIES`] gives it.
    const LIST: &str = "# The list.\n\nliba1: liba.so.1\nlibb2 : libb.so.2 libb-x.so.2 \n";

    #[test]
    fn code_12_the_list_of_the_systems_libraries_gives_each_package_with_its_files() {
        let packages = listed(LIST).expect("the packages");

        assert_eq!(
            packages,
            [
                ("liba1".to_owned(), "liba.so.1".to_owned()),
                ("libb2".to_owned(), "libb.so.2 libb-x.so.2".to_owned()),
            ]
        );
    }

    #[test]
    fn code_12_a_line_of_the_list_that_names_no_package_fails_it() {
        for line in [
            "liba.so.1",
            ": liba.so.1",
            "lib a: liba.so.1",
            "../a: liba.so.1",
        ] {
            let error = listed(&format!("liba1: liba.so.1\n{line}\n")).expect_err(line);

            assert!(error.contains(line), "{line}: {error}");
        }
    }

    #[test]
    fn code_12_the_word_on_the_systems_libraries_names_the_system_ubuntus_archive_and_each_package()
    {
        let release = "NAME=\"Ubuntu\"\nPRETTY_NAME=\"Ubuntu 22.04.5 LTS\"\nID=ubuntu\nPRETTY_NAME=\"Other\"\n";
        let packages = listed(LIST).expect("the packages");

        let word = of_the_system(release, &packages).expect("the word");

        assert!(
            word.contains("built on, Ubuntu 22.04.5 LTS, so that"),
            "{word}"
        );
        assert!(
            word.contains("https://launchpad.net/ubuntu/+source/"),
            "{word}"
        );
        assert!(
            word.ends_with("\n\nliba1: liba.so.1\nlibb2: libb.so.2 libb-x.so.2\n"),
            "{word}"
        );
    }

    #[test]
    fn code_12_the_word_on_the_libraries_of_a_system_that_is_not_ubuntu_names_no_address() {
        let release = "PRETTY_NAME='Debian GNU/Linux 12 (bookworm)'\nID=debian\nID_LIKE=ubuntu\n";

        let word = of_the_system(release, &[]).expect("the word");

        assert!(
            word.contains("built on, Debian GNU/Linux 12 (bookworm), so that"),
            "{word}"
        );
        assert!(!word.contains("launchpad"), "{word}");
    }

    #[test]
    fn code_12_a_system_that_names_no_pretty_name_fails_the_word_on_its_libraries() {
        let error =
            of_the_system("NAME=Ubuntu\nID=ubuntu\nPRETTY_NAMES=x\n", &[]).expect_err("refused");

        assert!(error.contains("PRETTY_NAME"), "{error}");
    }
}
