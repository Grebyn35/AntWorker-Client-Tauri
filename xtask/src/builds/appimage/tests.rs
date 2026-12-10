use super::*;
use crate::fixture::Tree;

/// The first bytes of an ELF program for 64 bits in little-endian order whose table of `count`
/// sections of `size` bytes each starts at byte `table`.
fn header(table: u64, size: u16, count: u16) -> Vec<u8> {
    let mut header = vec![0; 0x40];
    header[..6].copy_from_slice(b"\x7fELF\x02\x01");
    header[0x28..0x30].copy_from_slice(&table.to_le_bytes());
    header[0x3A..0x3C].copy_from_slice(&size.to_le_bytes());
    header[0x3C..0x3E].copy_from_slice(&count.to_le_bytes());
    header
}

#[test]
fn code_11_the_runtime_ends_where_the_table_of_its_sections_ends() {
    let length = runtime_length(&header(1000, 64, 10)).expect("the length");

    assert_eq!(length, 1640);
}

#[test]
fn code_11_a_header_that_is_no_elf_program_for_64_bits_in_little_endian_order_is_refused() {
    let mut other_class = header(1000, 64, 10);
    other_class[4] = 1;
    let mut other_order = header(1000, 64, 10);
    other_order[5] = 2;
    let mut no_elf = header(1000, 64, 10);
    no_elf[1] = b'X';

    for (which, bytes) in [
        ("cut short", header(1000, 64, 10)[..0x3D].to_vec()),
        ("for 32 bits", other_class),
        ("in big-endian order", other_order),
        ("no ELF", no_elf),
    ] {
        assert!(runtime_length(&bytes).is_err(), "{which}");
    }
}

#[test]
fn code_11_the_repositorys_runtime_ends_where_the_table_of_its_sections_ends() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("..");
    let runtime = fs::read(root.join(TOOLS).join("runtime-x86_64")).expect("the runtime");

    let length = runtime_length(&runtime).expect("the length");

    assert_eq!(usize::try_from(length).ok(), Some(runtime.len()));
}

#[test]
fn code_11_the_files_of_an_appimage_start_where_its_runtime_ends_with_a_squashfs() {
    let tree = Tree::empty();
    let mut image = header(0x100, 64, 2);
    image.resize(0x180, 0);
    image.extend_from_slice(b"hsqs and the rest");
    tree.write_bytes("found.AppImage", &image);
    image[0x180] = b'x';
    tree.write_bytes("none.AppImage", &image);

    let start = squashfs_start(&tree.root().join("found.AppImage")).expect("the start");
    let error = squashfs_start(&tree.root().join("none.AppImage")).expect_err("refused");

    assert_eq!(start, 0x180);
    assert!(error.contains("no squashfs at byte 384"), "{error}");
}

#[test]
fn code_11_the_build_takes_out_the_typelibs_the_copies_of_license_files_and_the_static_libraries() {
    let tree = Tree::empty();
    tree.write("files/usr/lib/girepository-1.0/Gtk-3.0.typelib", "typelib")
        .write(
            "files/usr/lib/girepository-1.0/Dazzle-1.0.typelib",
            "typelib",
        )
        .write(
            "files/usr/lib/gdk-pixbuf-2.0/2.10.0/loaders/io-wmf.a",
            "!<arch>\nmembers",
        )
        .write(
            "files/usr/lib/gdk-pixbuf-2.0/2.10.0/loaders/named.a",
            "no archive",
        )
        .write("files/usr/share/doc/libgtk-3-0/copyright", "license")
        .write("files/usr/share/doc/libglib2.0-0/copyright", "license")
        .write(
            "files/usr/share/applications/app.desktop",
            "[Desktop Entry]\n",
        )
        .write("files/usr/lib/kept.txt", "kept")
        .write("files/AppRun", "#! /usr/bin/env bash\n");
    let files = tree.root().join("files");

    let taken = take_out(&files).expect("taken out");

    assert_eq!(taken, 5);
    assert!(!files.join("usr/lib/girepository-1.0").exists());
    assert!(!files.join("usr/share/doc").exists());
    assert!(
        !files
            .join("usr/lib/gdk-pixbuf-2.0/2.10.0/loaders/io-wmf.a")
            .exists()
    );
    for kept in [
        "usr/lib/gdk-pixbuf-2.0/2.10.0/loaders/named.a",
        "usr/lib/kept.txt",
        "usr/share/applications/app.desktop",
        "AppRun",
    ] {
        assert!(files.join(kept).is_file(), "{kept}");
    }
}

#[test]
fn code_11_the_soname_is_what_readelf_names_between_the_brackets_of_its_line() {
    let printed = "\nDynamic section at offset 0x1d8 contains 3 entries:\n  Tag        Type                         Name/Value\n 0x0000000000000001 (NEEDED)             Shared library: [libglib-2.0.so.0]\n 0x000000000000000e (SONAME)             Library soname: [libgio-2.0.so.0]\n";

    assert_eq!(
        soname(printed).expect("the name"),
        Some("libgio-2.0.so.0".to_owned())
    );
    assert_eq!(
        soname("\nThere is no dynamic section in this file.\n").expect("no name"),
        None
    );
}

#[test]
fn code_11_two_sonames_or_one_without_a_name_are_refused() {
    let line = " 0x000000000000000e (SONAME)             Library soname: ";
    for printed in [
        format!("{line}[liba.so.1]\n{line}[libb.so.1]\n"),
        format!("{line}[]\n"),
        format!("{line}liba.so.1\n"),
    ] {
        assert!(soname(&printed).is_err(), "{printed}");
    }
}

#[test]
fn code_11_the_sources_of_the_schemas_are_a_packages_files_directly_in_their_folder() {
    let printed = "/.\n/usr/share/glib-2.0/schemas\n/usr/share/glib-2.0/schemas/org.gtk.Settings.FileChooser.gschema.xml\n/usr/share/glib-2.0/schemas/org.gnome.desktop.enums.xml\n/usr/share/glib-2.0/schemas/10_vendor.gschema.override\n/usr/share/glib-2.0/schemas/gschema.dtd\n/usr/share/glib-2.0/schemas/other/a.gschema.xml\n/usr/share/doc/a.gschema.xml\n";

    let sources = schema_sources(printed);

    assert_eq!(
        sources,
        [
            "/usr/share/glib-2.0/schemas/org.gtk.Settings.FileChooser.gschema.xml",
            "/usr/share/glib-2.0/schemas/org.gnome.desktop.enums.xml",
            "/usr/share/glib-2.0/schemas/10_vendor.gschema.override",
        ]
    );
}

#[test]
fn code_11_a_list_that_names_no_package_for_the_compiled_schemas_fails_the_build() {
    let tree = Tree::empty();
    tree.write(
        FILES,
        "liba1: usr/lib/liba.so.1\n[toolc]: usr/share/glib-2.0/schemas/gschemas.compiled\n",
    )
    .make_dir("files")
    .make_dir("work");

    let error = compile_schemas(
        tree.root(),
        &tree.root().join("files"),
        &tree.root().join("work"),
    )
    .expect_err("refused");

    assert!(error.contains("names no package for"), "{error}");
}

#[test]
fn code_11_the_appimage_is_the_runtime_followed_by_the_packed_files() {
    let tree = Tree::empty();
    tree.write("files.squashfs", "hsqs packed");
    let made = tree.root().join("made.AppImage");

    write_image(&made, b"runtime ", &tree.root().join("files.squashfs")).expect("written");

    assert_eq!(fs::read(&made).expect("the image"), b"runtime hsqs packed");
}
