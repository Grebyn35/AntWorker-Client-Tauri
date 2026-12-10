//! Each part of others that the window holds as its own files, such as its typefaces, whose
//! blocks the notices of the window's packages end with (CODE-12). The test of the installed
//! app's notices takes the list from this file too, so the file names nothing of the crate that
//! holds it.

/// A part of others that the window holds as its own files.
pub struct Own {
    /// What the part is, as its block of the notices names it.
    pub part: &'static str,
    /// The files of the repository that hold the part, from the repository's root.
    pub files: &'static [&'static str],
    /// The identifier of the part's license.
    pub license: &'static str,
    /// Whether the part is a typeface, which CODE-11 lets be under `OFL-1.1` too.
    pub typeface: bool,
    /// Where the text of the license was read.
    pub source: &'static str,
    /// The file of the repository that holds the text, from the repository's root.
    pub text: &'static str,
}

/// Each part of others that the window holds as its own files.
pub const OWN: [Own; 5] = [
    Own {
        part: "Beautiful UI, at its commit 44a274e, from which the window's components take the \
               source of the button, the chip, the switch, the segmented control, the status pill \
               and the highlight that glides between rows, and the values of the tokens",
        files: &[
            "src/components/button.tsx",
            "src/components/chip.tsx",
            "src/components/glide-menu.tsx",
            "src/components/segmented-control.tsx",
            "src/components/status-pill.tsx",
            "src/components/switch.tsx",
            "src/components/tokens.css",
        ],
        license: "MIT",
        typeface: false,
        source: "the file LICENSE of https://github.com/slev12397/beautiful-ui at its commit \
                 44a274e",
        text: "src/components/licenses/beautiful-ui.txt",
    },
    Own {
        part: "HeroUI's styles, version 3.2.9, from which the stylesheets of the window's \
               components take the rules of the layout of HeroUI's parts, and those that fade the \
               ends of a row of tabs where there is more to scroll",
        files: &[
            "src/components/css/alert-dialog.css",
            "src/components/css/alert.css",
            "src/components/css/avatar.css",
            "src/components/css/badge.css",
            "src/components/css/button.css",
            "src/components/css/changes.css",
            "src/components/css/checkbox.css",
            "src/components/css/close-button.css",
            "src/components/css/date-field.css",
            "src/components/css/dropdown.css",
            "src/components/css/fields.css",
            "src/components/css/header.css",
            "src/components/css/input-group.css",
            "src/components/css/input-otp.css",
            "src/components/css/kbd.css",
            "src/components/css/link.css",
            "src/components/css/list-box.css",
            "src/components/css/modal.css",
            "src/components/css/popover.css",
            "src/components/css/radio.css",
            "src/components/css/scroll-shadow.css",
            "src/components/css/search-field.css",
            "src/components/css/skeleton.css",
            "src/components/css/spinner.css",
            "src/components/css/table.css",
            "src/components/css/tabs.css",
            "src/components/css/text-field.css",
            "src/components/css/toast.css",
            "src/components/css/tooltip.css",
        ],
        license: "Apache-2.0",
        typeface: false,
        source: "the file LICENSE of the package @heroui/styles, version 3.2.9, of npm's registry",
        text: "src/components/licenses/heroui.txt",
    },
    Own {
        part: "Inter, version 4.001, the typeface of the window's text",
        files: &["src/components/fonts/InterVariable.woff2"],
        license: "OFL-1.1",
        typeface: true,
        source: "the file LICENSE.txt of https://github.com/rsms/inter at its tag v4.1",
        text: "src/components/licenses/inter.txt",
    },
    Own {
        part: "JetBrains Mono, the typeface of the window's code, of which the window holds the \
               characters of the Latin script alone",
        files: &["src/components/fonts/JetBrainsMono-latin.woff2"],
        license: "OFL-1.1",
        typeface: true,
        source: "the file OFL.txt of https://github.com/JetBrains/JetBrainsMono",
        text: "src/components/licenses/jetbrains-mono.txt",
    },
    Own {
        part: "Project Nayuki's QR Code generator library, release 1.8.0, from which the window's \
               components take how they encode a text into the modules of a QR code",
        files: &["src/components/qr-matrix.ts"],
        license: "MIT",
        typeface: false,
        source: "the head of the file typescript-javascript/qrcodegen.ts of \
                 https://github.com/nayuki/QR-Code-generator at its tag v1.8.0",
        text: "src/components/licenses/qr-code-generator.txt",
    },
];
