# The design

What the client is written from: the design's boards, and the kit of components that the boards are built with (ADR-0003). Both are a reference. The app's build reads no file of this directory: what the client takes of the kit as it is, the files of its two typefaces and the values of its tokens, the client's own source holds copies of (ADR-0003). Nobody changes a file of `export/` or `kit/`: a newer export replaces its directory whole, again without the one file that [Reading a board](#reading-a-board) names (ADR-0011).

## What is here

| Path | Holds |
|---|---|
| `export/` | The design, as the design tool exported it. [export/README.md](export/README.md) lists every board with its file. Each `.dc.html` file is one board |
| `kit/` | The kit, as it was exported. [kit/README.md](kit/README.md) describes it: its tokens, its stylesheet, a README and a preview for each component, a file of every component's properties, and the components' code as one compiled script |
| `licenses/` | The license texts of what the kit is made of |

## Reading a board

A board's file holds its markup, and, in a script element at its end, the data that the markup shows.

The export's README names a directory `_runtime/`, which runs a board in a browser. One file of it is not here: `support.js`, the design tool's own program, which states no license and so is not passed on. Without it a browser draws no board from this directory, and the way of viewing that the export's README gives does not work. A board is read as text.

## Licenses

The kit's README names what the kit is made of. Each part keeps the license it came under:

| Part | Where it is | License | Text |
|---|---|---|---|
| Beautiful UI, the kit that this one was made from | `kit/`, and inside its compiled script and its stylesheet | MIT | [beautiful-ui.txt](licenses/beautiful-ui.txt) |
| HeroUI, whose headless parts the added components use | The compiled script | Apache License 2.0 | [heroui.txt](licenses/heroui.txt) |
| React Aria Components | The compiled script | Apache License 2.0 | [react-aria.txt](licenses/react-aria.txt), with [its notice](licenses/react-aria-NOTICE.txt) |
| The iconoir icons | The compiled script | MIT | [iconoir.txt](licenses/iconoir.txt) |
| Tailwind CSS, whose output the stylesheet is | `kit/components/bundle.css` | MIT | [tailwindcss.txt](licenses/tailwindcss.txt) |
| React | `kit/components/lib/` and `export/_runtime/` | MIT | [react.txt](licenses/react.txt) |
| The typeface Inter | `kit/fonts/` | SIL Open Font License 1.1 | [inter.txt](licenses/inter.txt) |
| The typeface JetBrains Mono | `kit/fonts/` | SIL Open Font License 1.1 | [jetbrains-mono.txt](licenses/jetbrains-mono.txt) |

`export/ds/` holds a copy of the kit's compiled script, of its stylesheet, of its tokens and of its two typefaces, which the boards load.

The compiled script, `kit/components/bundle.js`, may hold libraries that the kit's README doesn't name. This directory then lacks their license texts.

The boards, and what the kit adds to the kit it was made from, are the work of the repository's owner, and have no license, as the repository's [README](../README.md#license-and-suggestions) says.
