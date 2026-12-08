# ADR-0027: The Linux installer carries the system's libraries under the LGPL, and none under the GPL alone

## Context

ADR-0017 decided which licenses the client's dependencies may use, and left one point for the step that builds the installers: what one kind of installer carries beyond what the app is built from, such as libraries of the system, "and a license of it that asks more than its notice comes to the owner then". This record settles that point, and adds one crate to the list. It supersedes no record: the rest of ADR-0017 stands.

The `.AppImage`, Linux's one installer (ADR-0008), carries its own copies of the system's libraries that the app needs, so that it runs on other Linux systems than the one that built it. Tauri's bundler gathers them with linuxdeploy and its plugin for GTK, from the machine that builds the `.AppImage`. On Ubuntu 22.04, on 2026-12-08, the `.AppImage` of `just update-check` held the license files of 98 of Ubuntu's packages, the webview's (WebKitGTK) and the toolkit's (GTK) among them. Once its build left out `libtiff` and `libjbig`, as decided below, it carried 168 library files, of 110 packages, and held the license file of 96 of them. The libraries of the 14 others are modules in the folders that the plugin for GTK copies whole, libraries whose path `dpkg` names under `/lib`, and links that a package of headers holds.

The license files of those 98 packages, and of the 14 whose files the `.AppImage` lacked, were read on 2026-12-08:

- `libjbig0`'s names no license but the GPL. Only `libtiff` needs its library, and only GDK-PixBuf's loader of pictures in TIFF (Tagged Image File Format) needs `libtiff`. The client's own code asks for no such picture, and GTK reads the loader where one is asked for.
- `libatomic1`'s names the GPL with the GCC Runtime Library Exception, an exception that lets a program which GCC's runtime is part of be passed on under terms of its own. The webview's JavaScript engine needs its library.
- `libdbus-1-3`'s says that its library is under the GPL 2 or later, or the Academic Free License (AFL) 2.1: "GPL-2+ or AFL-2.1". The AFL 2.1 asks more than its notice: one who passes the work on makes a reasonable effort to get the express assent of those who receive it to its terms, and it ends for one who sues over a patent of the work.
- Each of the others names, for its library, the LGPL, or a license that asks no more than its notice, such as MIT, a BSD license or the public domain. Some of them name the GPL beside it, for other files of the package's source, such as programs and documents, or as a choice beside another license.

The review of this record (#36) found that the `.AppImage` carries more than libraries. The plugin for GTK copies whole folders of the build machine's: the typelibs of `usr/lib/girepository-1.0`, which describe libraries to languages that load them by name, 37 files of 15 packages that the app never reads, among them `Dazzle-1.0.typelib`, of `gir1.2-dazzle-1.0`, whose license file names no license but the GPL; and GLib's schemas of settings. linuxdeploy brings its own `AppRun`, the plugin's hook, and the AppImage's runtime. None of them had its license text in the app.

What the app reads of them was read on 2026-12-08, from the `.AppImage` of the tasks' image and of a run on CI's runner, which differed by two files. No file that the `.AppImage` carries links `libgirepository`, which reads the typelibs, and of the folder of schemas only `libgio` names a file, `gschemas.compiled`, which GLib compiles from the folder's sources: those of `gsettings-desktop-schemas` and `libgtk-3-common`, whose license files name the LGPL for them. The plugin gathers seven libraries under each of their names, and linuxdeploy copies each as a file: 14 copies, such as `libgio-2.0.so` beside `libgio-2.0.so.0`, that the loader never asks for. On the runner, the folder of picture loaders also held a static library, which no program loads. linuxdeploy also copies the license file of each package whose files it gathers into `usr/share/doc`, which nothing in the `.AppImage` reads. The tools' parts are under MIT, but the runtime: type2-runtime, whose file of its release `continuous`, a release that moves, the bundler's packer puts at the head of each `.AppImage`, links libfuse into itself, whose library is under the LGPL 2.1, beside parts under licenses of ADR-0017's list.

The LGPL lets a closed app carry a library where the person can replace it with another build of it, which an `.AppImage` allows, and where the app says where the library's source is had. The GPL alone asks that a program which includes the library be passed on under it as a whole.

`target-lexicon` is compiled while the shell is built for Linux, and reaches no app. It is under `Apache-2.0 WITH LLVM-exception`, an exception that adds a permission to Apache-2.0 and takes none away, and which ADR-0017's list lacks.

The alternatives were an `.AppImage` that carries `libjbig` as Tauri's bundler gathers it, and no `.AppImage` in the releases until the question was settled; for `libdbus`, AFL-2.1 on the list for it alone; for the other files, keeping each as the plugin copies it, with its license text; and for libfuse, no `.AppImage`, since every runtime of the kind that Tauri's tools use links it.

## Decision

The repository's owner decided it on 2026-12-08.

- **The `.AppImage` carries the system's libraries under the LGPL,** with their license files, and the installed app says where their source is had (CODE-12).
- **It carries none of a package whose license file names no license but the GPL.** Its build leaves out `libtiff` and `libjbig`, which only the TIFF loader needs.
- **It carries no `libdbus`.** The app takes the person's system's, and AFL-2.1 stays off the list.
- **Of the files that the AppImage tools gather, it carries none that nothing in it can read,** such as the typelibs, and keeps each module that GTK can load, whether or not the client's own code asks for it, **and the notices hold the license text of every file that it carries,** the AppImage tools' parts among them, which a check reads file by file.
- **It may carry GCC's `libatomic`,** under the GPL with the GCC Runtime Library Exception.
- **Its runtime may link libfuse into itself, under the LGPL 2.1,** with where the runtime's source and libfuse's are had in the notices.
- **`target-lexicon` may be under `Apache-2.0 WITH LLVM-exception`,** for that crate alone.

## Consequences

- CODE-11 names the licenses that a file of the system and a part of the AppImage tools in the `.AppImage` may be under, and `target-lexicon`'s. CODE-12 names the word on where their source is had.
- Tauri's bundler gathers the files and packs the `.AppImage` in one run of linuxdeploy, with no step between. So the build unpacks the `.AppImage` that the bundler makes, takes out the kinds of file that nothing in it can read, makes `gschemas.compiled` from the schemas of the packages that the list names for it, packs it again behind the runtime that the repository holds in `tools/linux/appimage/`, and signs it again for the updater, as `xtask/src/builds/appimage.rs` says. That runtime is type2-runtime's file of commit fedfad5, byte for byte, which the copy that the bundler's packer puts there differs from only by a digest that the packer writes into it, and that nothing in the client reads; it changes only by a change of the repository, which reads its licenses again, and not with each new build of its project.
- linuxdeploy's copies of the license files of the packages, under `usr/share/doc`, are taken out with the rest: the app's notices hold the license file of each package of the list.
- The TIFF loader's own file stays in the `.AppImage`, as each of the system's loaders of pictures does, each of which `loaders.cache`, the list that GDK-PixBuf finds its loaders by, names. Without `libtiff` it loads only where the person's system has `libtiff.so.5`.
- `tools/linux/appimage/files.txt` lists each file that the `.AppImage` may carry but the app's own, by the package or the tool that it is of, and a test fails on a file of the `.AppImage` that it doesn't list, as its header says. A file that a newer Tauri or a newer system brings in is read before the list takes it.
- The notices that the `.AppImage` carries hold the license file of each package of the list, whatever linuxdeploy copies, with the word on where the source is had, and the license texts of the runtime and of each tool that the list names, from `tools/linux/appimage/licenses/`.
- The list is of Ubuntu 22.04, the system of CI's runners and of the tasks' image. On another system, the notices fail where it lacks a package of the list, and the test fails where the `.AppImage` carries a file that the list lacks.

## Status

Proposed.
