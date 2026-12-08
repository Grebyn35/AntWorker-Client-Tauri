//! The `.AppImage` that Tauri's bundler makes, made into the one that an installer of the client
//! is (CODE-11, CODE-12): the build unpacks it, takes out the kinds of file that nothing that it
//! carries can read, as [`take_out`] names them, makes its compiled schemas from the packages that
//! the list of its files names for them, packs it again behind the repository's copy of the
//! AppImage's runtime, and signs it again for the updater where the bundler signed it.

use std::ffi::OsStr;
use std::fs;
use std::io::{self, Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::process::Command;

use super::tauri;
use crate::notices::appimage::{FILES, Owner, listed};

/// The folder of the repository that holds what the `.AppImage` carries of the AppImage tools: the
/// runtime of each chip, as `runtime-<chip>`, and the license texts of the tools' parts.
pub const TOOLS: &str = "tools/linux/appimage";

/// The folder of the typelibs, which describe libraries to the languages that load them by name.
/// Nothing that the `.AppImage` carries links `libgirepository`, which reads them.
const TYPELIBS: &str = "usr/lib/girepository-1.0";

/// The folder of GLib's schemas of settings. Of what it holds, GLib reads only
/// [`COMPILED_SCHEMAS`].
const SCHEMAS: &str = "usr/share/glib-2.0/schemas";

/// The file that GLib reads the schemas from, which the build makes.
pub const COMPILED_SCHEMAS: &str = "usr/share/glib-2.0/schemas/gschemas.compiled";

/// The names of the files that the build compiles into [`COMPILED_SCHEMAS`], as they end.
const SCHEMA_SOURCES: [&str; 3] = [".gschema.xml", ".enums.xml", ".gschema.override"];

/// The folder of the libraries that linuxdeploy gathers.
const LIBRARIES: &str = "usr/lib";

/// The folder in which linuxdeploy copies the license file of each package whose files it
/// gathers, which nothing in the `.AppImage` can read. The notices of the `.AppImage` hold the license
/// file of each package of the list of its files (CODE-12).
const DOCS: &str = "usr/share/doc";

/// How a static library starts: an archive, which no program loads while it runs.
const ARCHIVE: &[u8] = b"!<arch>\n";

/// How a squashfs, the file system that an `.AppImage` holds after its runtime, starts.
const SQUASHFS: &[u8] = b"hsqs";

/// The folder of the build's directory in which the `.AppImage` is unpacked and packed again.
const WORK: &str = "target/appimage";

/// Makes the `.AppImage` at `appimage`, which Tauri's bundler made for `version`, into the
/// installer, as the module's documentation says, and in this order:
///
/// 1. Unpacks its files, which follow its runtime ([`runtime_length`]), with `unsquashfs`.
/// 2. Takes out the kinds of file that nothing that it carries can read ([`take_out`]).
/// 3. Makes [`COMPILED_SCHEMAS`] ([`compile_schemas`]).
/// 4. Packs the files with `mksquashfs`, compressed with zstd at its level 19, as the files of
///    root, and with the time of the file system's making set to 0, as in the `.AppImage` that
///    the bundler makes.
/// 5. Writes, in place of `appimage`, the repository's runtime for this chip ([`runtime`])
///    followed by the packed files, with the permissions that `appimage` had.
/// 6. Where the bundler signed it for the updater, which made `<appimage>.sig`, signs it again
///    with `tauri signer sign`, bound to `version`, with `env` set as [`tauri`] says, which holds
///    the key where the environment of this process doesn't.
///
/// # Errors
///
/// Fails, with what failed, where the repository holds no runtime for this chip or a runtime that
/// [`runtime_length`] refuses or that doesn't end where its table of sections does, where
/// `appimage` can't be read or [`runtime_length`] refuses it, where it holds no squashfs where
/// its runtime ends, where a program fails or can't be started, where [`take_out`] or
/// [`compile_schemas`] fails, where a file can't be written, and where the signer makes no
/// signature.
pub fn trim(
    root: &Path,
    appimage: &Path,
    version: &str,
    env: &[(&str, Option<&OsStr>)],
) -> Result<(), String> {
    let runtime_path = runtime(root);
    let runtime =
        fs::read(&runtime_path).map_err(|error| format!("{}: {error}", runtime_path.display()))?;
    let ends =
        runtime_length(&runtime).map_err(|error| format!("{}: {error}", runtime_path.display()))?;
    if usize::try_from(ends).ok() != Some(runtime.len()) {
        return Err(format!(
            "{} ends at byte {}, and its table of sections at byte {ends}",
            runtime_path.display(),
            runtime.len()
        ));
    }
    let start = squashfs_start(appimage)?;

    let work = root.join(WORK);
    remove_folder(&work)?;
    fs::create_dir_all(&work).map_err(|error| format!("{}: {error}", work.display()))?;
    let tree = work.join("files");
    run(Command::new("unsquashfs")
        .args(["-quiet", "-no-progress", "-dest"])
        .arg(&tree)
        .arg("-offset")
        .arg(start.to_string())
        .arg(appimage))?;
    let taken = take_out(&tree)?;
    let compiled = compile_schemas(root, &tree, &work)?;
    let packed = work.join("files.squashfs");
    run(Command::new("mksquashfs").arg(&tree).arg(&packed).args([
        "-comp",
        "zstd",
        "-Xcompression-level",
        "19",
        "-root-owned",
        "-noappend",
        "-mkfs-time",
        "0",
        "-quiet",
        "-no-progress",
    ]))?;

    let made = work.join("made.AppImage");
    write_image(&made, &runtime, &packed)?;
    let permissions = fs::metadata(appimage)
        .map_err(|error| format!("{}: {error}", appimage.display()))?
        .permissions();
    fs::set_permissions(&made, permissions)
        .map_err(|error| format!("{}: {error}", made.display()))?;
    fs::rename(&made, appimage)
        .map_err(|error| format!("{} to {}: {error}", made.display(), appimage.display()))?;
    sign_again(root, appimage, version, env)?;
    remove_folder(&work)?;
    crate::output::print(&[format!(
        "{}: {taken} files that nothing in it can read taken out, {COMPILED_SCHEMAS} made from {compiled} sources of schemas, and packed behind {}",
        appimage.display(),
        runtime_path
            .strip_prefix(root)
            .unwrap_or(&runtime_path)
            .display()
    )]);
    Ok(())
}

/// The repository's runtime for the chip that this program runs on.
pub fn runtime(root: &Path) -> PathBuf {
    root.join(TOOLS)
        .join(format!("runtime-{}", std::env::consts::ARCH))
}

/// Where the runtime that `header`, the first bytes of an `.AppImage` or of a runtime, starts
/// with ends, as the runtime finds it: where the table of the sections of its program ends, as
/// the header of an ELF program for 64 bits, in little-endian order, gives it.
///
/// # Errors
///
/// Fails where `header` is shorter than such a header, and where it is not one of an ELF program
/// for 64 bits in little-endian order.
pub fn runtime_length(header: &[u8]) -> Result<u64, String> {
    let field = |from: usize, to: usize| -> Result<&[u8], String> {
        header
            .get(from..to)
            .ok_or("is shorter than the header of an ELF program for 64 bits".to_owned())
    };
    if field(0, 4)? != b"\x7fELF" {
        return Err("doesn't start as an ELF program".into());
    }
    if field(4, 6)? != [2, 1] {
        return Err("is no ELF program for 64 bits in little-endian order".into());
    }
    let mut table = [0; 8];
    table.copy_from_slice(field(0x28, 0x30)?);
    let mut size = [0; 2];
    size.copy_from_slice(field(0x3A, 0x3C)?);
    let mut count = [0; 2];
    count.copy_from_slice(field(0x3C, 0x3E)?);
    u64::from(u16::from_le_bytes(size))
        .checked_mul(u64::from(u16::from_le_bytes(count)))
        .and_then(|length| length.checked_add(u64::from_le_bytes(table)))
        .ok_or("names a table of sections that ends past the largest length of a file".into())
}

/// Where the files of the `.AppImage` at `appimage` start: where its runtime ends
/// ([`runtime_length`]), where a squashfs starts. It fails, naming the file, where the file can't
/// be read, where [`runtime_length`] refuses its first bytes, and where no squashfs starts where
/// its runtime ends.
fn squashfs_start(appimage: &Path) -> Result<u64, String> {
    let named = |error: String| format!("{}: {error}", appimage.display());
    let mut file = fs::File::open(appimage).map_err(|error| named(error.to_string()))?;
    let mut header = Vec::new();
    Read::by_ref(&mut file)
        .take(0x40)
        .read_to_end(&mut header)
        .map_err(|error| named(error.to_string()))?;
    let start = runtime_length(&header).map_err(named)?;
    let mut mark = [0; 4];
    file.seek(SeekFrom::Start(start))
        .and_then(|_| file.read_exact(&mut mark))
        .map_err(|error| named(format!("byte {start}: {error}")))?;
    if mark != SQUASHFS {
        return Err(named(format!(
            "holds no squashfs at byte {start}, where its runtime ends"
        )));
    }
    Ok(start)
}

/// Takes out of the unpacked files under `tree` what nothing that the `.AppImage` carries can read,
/// and gives how many files it took out:
///
/// - the folders [`TYPELIBS`] and [`DOCS`];
/// - each file under `tree` that starts as [`ARCHIVE`] says;
/// - each file directly in [`LIBRARIES`] whose `SONAME`, the name that the loader asks for, as
///   `readelf` prints it ([`soname`]), is not its own name and is the name of a file of that
///   folder: the plugin for GTK gathers a library under each of its names, such as
///   `libgio-2.0.so` and `libgio-2.0.so.0.7200.4` beside `libgio-2.0.so.0`, and linuxdeploy copies
///   each as a file. It reads each file of that folder whose name holds `.so`.
///
/// [`compile_schemas`] takes the files of [`SCHEMAS`] out.
///
/// # Errors
///
/// Fails, naming the file, where a folder or a file can't be read or removed, and where `readelf`
/// fails on a file that it reads, or [`soname`] refuses what it prints.
fn take_out(tree: &Path) -> Result<usize, String> {
    let mut taken = 0;
    for folder in [TYPELIBS, DOCS] {
        let folder = tree.join(folder);
        if folder.exists() {
            taken += files_under(&folder)?.len();
            remove_folder(&folder)?;
        }
    }
    for file in files_under(tree)? {
        let kind =
            fs::symlink_metadata(&file).map_err(|error| format!("{}: {error}", file.display()))?;
        if !kind.is_file() {
            continue;
        }
        let mut start = Vec::new();
        fs::File::open(&file)
            .and_then(|opened| opened.take(ARCHIVE.len() as u64).read_to_end(&mut start))
            .map_err(|error| format!("{}: {error}", file.display()))?;
        if start == ARCHIVE {
            remove_file(&file)?;
            taken += 1;
        }
    }
    let libraries = tree.join(LIBRARIES);
    let mut copies = Vec::new();
    for entry in
        fs::read_dir(&libraries).map_err(|error| format!("{}: {error}", libraries.display()))?
    {
        let entry = entry.map_err(|error| format!("{}: {error}", libraries.display()))?;
        let name = entry.file_name().to_string_lossy().into_owned();
        let kind = entry
            .file_type()
            .map_err(|error| format!("{}: {error}", entry.path().display()))?;
        if !kind.is_file() || !name.contains(".so") {
            continue;
        }
        let printed = output(Command::new("readelf").args(["-d", "-W"]).arg(entry.path()))?;
        let read =
            soname(&printed).map_err(|error| format!("{}: {error}", entry.path().display()))?;
        if let Some(asked) = read
            && asked != name
            && libraries.join(&asked).is_file()
        {
            copies.push(entry.path());
        }
    }
    for copy in &copies {
        remove_file(copy)?;
    }
    Ok(taken + copies.len())
}

/// The `SONAME` that `printed`, what `readelf -d -W` printed of a file, names: what stands
/// between the first `[` and the last `]` of its line that holds `(SONAME)`, or none where no
/// line holds it.
///
/// # Errors
///
/// Fails where two lines hold `(SONAME)`, and where such a line holds no name between `[` and
/// `]`.
fn soname(printed: &str) -> Result<Option<String>, String> {
    let mut found = None;
    for line in printed.lines().filter(|line| line.contains("(SONAME)")) {
        let name = line
            .split_once('[')
            .and_then(|(_, rest)| rest.rsplit_once(']'))
            .map(|(name, _)| name)
            .filter(|name| !name.is_empty())
            .ok_or(format!("readelf names no SONAME in `{line}`"))?;
        if found.replace(name.to_owned()).is_some() {
            return Err("readelf names two SONAMEs".into());
        }
    }
    Ok(found)
}

/// Replaces the files of [`SCHEMAS`] under `tree` with [`COMPILED_SCHEMAS`], which it makes with
/// `glib-compile-schemas --strict` from the sources of schemas ([`SCHEMA_SOURCES`]) that
/// `dpkg-query` lists for each package that the list of the `.AppImage`'s files ([`FILES`] under
/// `root`) names for [`COMPILED_SCHEMAS`], copied into `work`. It gives how many sources it
/// compiled.
///
/// # Errors
///
/// Fails, with what failed, where the list can't be read or [`listed`] refuses it, where it names
/// no package for [`COMPILED_SCHEMAS`], where `dpkg-query` fails for such a package or lists no
/// source of schemas for it, where two of the sources have the same name, where a file can't be
/// read, copied, written or removed, and where `glib-compile-schemas` fails.
fn compile_schemas(root: &Path, tree: &Path, work: &Path) -> Result<usize, String> {
    let list_path = root.join(FILES);
    let list = fs::read_to_string(&list_path)
        .map_err(|error| format!("{}: {error}", list_path.display()))?;
    let packages: Vec<String> = listed(&list)?
        .into_iter()
        .filter(|owned| owned.files.iter().any(|file| file == COMPILED_SCHEMAS))
        .filter_map(|owned| match owned.owner {
            Owner::Package(package) => Some(package),
            Owner::Tool(_) => None,
        })
        .collect();
    if packages.is_empty() {
        return Err(format!("{FILES} names no package for {COMPILED_SCHEMAS}"));
    }
    let sources = work.join("schemas");
    fs::create_dir_all(&sources).map_err(|error| format!("{}: {error}", sources.display()))?;
    for package in &packages {
        let printed = output(Command::new("dpkg-query").arg("--listfiles").arg(package))?;
        let files = schema_sources(&printed);
        if files.is_empty() {
            return Err(format!(
                "{FILES} names {package} for {COMPILED_SCHEMAS}, and dpkg-query lists no schema of it under /{SCHEMAS}"
            ));
        }
        for file in files {
            let name = Path::new(file).file_name().unwrap_or_default();
            let copy = sources.join(name);
            if copy.exists() {
                return Err(format!(
                    "two packages that {FILES} names for {COMPILED_SCHEMAS} hold a schema named {}",
                    name.to_string_lossy()
                ));
            }
            fs::copy(file, &copy).map_err(|error| format!("{file}: {error}"))?;
        }
    }
    let folder = tree.join(SCHEMAS);
    remove_folder(&folder)?;
    fs::create_dir_all(&folder).map_err(|error| format!("{}: {error}", folder.display()))?;
    run(Command::new("glib-compile-schemas")
        .args(["--strict", "--targetdir"])
        .arg(&folder)
        .arg(&sources))?;
    Ok(files_under(&sources)?.len())
}

/// Of the paths that `printed`, what `dpkg-query --listfiles` printed of a package, names, one on
/// each line, those directly in `/` and [`SCHEMAS`] whose name ends as one of [`SCHEMA_SOURCES`].
fn schema_sources(printed: &str) -> Vec<&str> {
    let folder = format!("/{SCHEMAS}/");
    printed
        .lines()
        .filter(|line| {
            line.strip_prefix(&folder).is_some_and(|name| {
                !name.contains('/') && SCHEMA_SOURCES.iter().any(|ends| name.ends_with(ends))
            })
        })
        .collect()
}

/// Writes, to `path`, `runtime` followed by the bytes of the file at `packed`.
fn write_image(path: &Path, runtime: &[u8], packed: &Path) -> Result<(), String> {
    let named = |file: &Path, error: io::Error| format!("{}: {error}", file.display());
    let mut made = fs::File::create(path).map_err(|error| named(path, error))?;
    made.write_all(runtime)
        .map_err(|error| named(path, error))?;
    let mut files = fs::File::open(packed).map_err(|error| named(packed, error))?;
    io::copy(&mut files, &mut made).map_err(|error| named(path, error))?;
    made.sync_all().map_err(|error| named(path, error))
}

/// Where `<appimage>.sig` is there, takes it out and signs `appimage` again with Tauri's signer,
/// bound to `version`, with `env`, and fails where the signer makes no `<appimage>.sig`.
fn sign_again(
    root: &Path,
    appimage: &Path,
    version: &str,
    env: &[(&str, Option<&OsStr>)],
) -> Result<(), String> {
    let signature = PathBuf::from(format!("{}.sig", appimage.display()));
    if !signature.exists() {
        return Ok(());
    }
    remove_file(&signature)?;
    tauri(
        root,
        &["signer", "sign", "--app-version", version],
        &[appimage],
        env,
    )?;
    if signature.is_file() {
        Ok(())
    } else {
        Err(format!("Tauri's signer made no {}", signature.display()))
    }
}

/// The files and links under `folder`, at any depth, in no order.
fn files_under(folder: &Path) -> Result<Vec<PathBuf>, String> {
    let mut found = Vec::new();
    for entry in fs::read_dir(folder).map_err(|error| format!("{}: {error}", folder.display()))? {
        let entry = entry.map_err(|error| format!("{}: {error}", folder.display()))?;
        let kind = entry
            .file_type()
            .map_err(|error| format!("{}: {error}", entry.path().display()))?;
        if kind.is_dir() {
            found.extend(files_under(&entry.path())?);
        } else {
            found.push(entry.path());
        }
    }
    Ok(found)
}

/// Removes the folder at `path` with what it holds, where it is there.
fn remove_folder(path: &Path) -> Result<(), String> {
    if path.exists() {
        fs::remove_dir_all(path).map_err(|error| format!("{}: {error}", path.display()))?;
    }
    Ok(())
}

/// Removes the file or link at `path`.
fn remove_file(path: &Path) -> Result<(), String> {
    fs::remove_file(path).map_err(|error| format!("{}: {error}", path.display()))
}

/// Runs `command` to its end, and fails, naming the program and how it ended, where it can't be
/// started or ends with a failure.
fn run(command: &mut Command) -> Result<(), String> {
    output(command).map(drop)
}

/// What `command` prints on its standard output, once it has run to its end. It fails, naming
/// the program, how it ended and what it printed on its standard error, where it can't be started
/// or ends with a failure.
fn output(command: &mut Command) -> Result<String, String> {
    let program = command.get_program().to_string_lossy().into_owned();
    let ran = command
        .output()
        .map_err(|error| format!("{program}: {error}"))?;
    if !ran.status.success() {
        return Err(format!(
            "{program}: {}: {}",
            ran.status,
            String::from_utf8_lossy(&ran.stderr).trim()
        ));
    }
    Ok(String::from_utf8_lossy(&ran.stdout).into_owned())
}

#[cfg(test)]
mod tests;
