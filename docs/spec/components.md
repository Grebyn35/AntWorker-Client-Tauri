# Components

## Purpose

The components that the screens are built from (UI-02), with the kit's tokens, and the two functions that the components and the screens share, for dates and times (UI-12) and for words (UI-03) ([the plan](../plan.md#the-areas)). This spec covers what is built of the area: the button, and the two functions.

## Boards

| Board | Behaviors |
|---|---|
| `Desk-01-Window.dc.html` | COMPONENTS-003 to COMPONENTS-005: a date, a time and how far off a time is, as the device's region writes them |
| `Desk-02-Keyboard.dc.html` | COMPONENTS-001: Enter and Space on a button |

## Behaviors

### The button

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| COMPONENTS-001 | A button that is not disabled takes a press by a pointer, and, while it has focus, by Enter and by Space, and its action runs once for each press | UI-10 | `components_001_` |
| COMPONENTS-002 | A button that is disabled takes no press: none by a pointer, and no Enter or Space, also where it had focus when it was disabled | UI-05 | `components_002_` |

### Dates and times

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| COMPONENTS-003 | `formatDate` writes a date, and a date with its time, in the form that the device's region gives them, with the months' names in the window's language, at the device's time zone: with the region `SE`, as `3 Dec 2026` and `3 Dec 2026, 14:02`, and with the region `US`, as `Dec 3, 2026` and `Dec 3, 2026, 2:02 PM` | UI-12 | `components_003_` |
| COMPONENTS-004 | Where the device names no region, `formatDate` writes a date, and a date with its time, in the form of the window's language alone: `Dec 3, 2026` and `Dec 3, 2026, 2:02 PM` | UI-12 | `components_004_` |
| COMPONENTS-005 | `formatDate` writes how far off a time is in minutes while it is, rounded up to a whole minute, under 60 of them, in hours while it is, rounded up to a whole hour, under 24 of them, and in days, rounded up to a whole day, from there, and never as less than 1 minute: `in 1 minute`, `in 12 minutes`, `in 1 hour`, `in 20 hours`, `in 1 day`, `in 6 days`. Its number is written as the device's region writes one: `in 1 500 days` with the region `SE`, and `in 1,500 days` with `US` | UI-12, UI-03 | `components_005_` |

### Words

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| COMPONENTS-006 | `words` gives an area's phrases in the language that the window shows, which is English: the text of a phrase, and, for a phrase that holds a value, what writes the phrase with the value | UI-03 | `components_006_` |

## Design

**The components** are React's, in `src/components/`, and the area's index file gives each to the other areas (ADR-0028). A component that the kit takes from Beautiful UI is written from that kit's source, at its commit `44a274e`: the button is Beautiful UI's look on React Aria Components' button, which gives it its presses and its keys, with the kit's variant `danger`.

**The look** is the components' stylesheet, `src/components/styles.css`, which Tailwind builds from the classes that the code uses. Its classes name the tokens of the kit, whose values are in `src/components/tokens.css`: `bg-ink` is the color of the token `ink`, in the theme that the page shows. A component joins its own classes with those that a screen gives it through `cn`, in which a class of the screen's takes the place of the component's that sets the same property. The stylesheet holds the kit's two typefaces, whose files are in `src/components/fonts/`, and the rules that the kit gives the page around its components, such as its text and the ring that keyboard focus shows.

**Dates and times.** `formatDate`, in `dates.ts`, writes through the webview's `Intl`, for the locale of the window's language and the device's region, as `en-SE`: the region gives the form, such as the order of the day and the month and a clock of 24 hours, and the language the months' names, as the board's `3 Dec 2026, 14:02` (`Desk-01-Window.dc.html`). The region is the shell's (SHELL-019), for the reason that [the shell's spec](shell.md#design) gives, and `followRegion` takes it. Until it is called, and where the device names no region, the locale is the language's alone. What a form holds is the webview's own data of its locale: WebKit on macOS joins a date and its time as `3 Dec 2026 at 14:02`, where WebView2, WebKitGTK and Node, in which the window tests run, write `3 Dec 2026, 14:02`. The window tests run at the time zone `UTC`, which `vite.config.ts` sets. How far off a time is reads in the area's own words, with its number written for the same locale. How it reads from an hour to under a day, in hours, is no board's: the owner decided it.

**Words.** `words`, in `language.ts`, takes an area's phrases in each language of `Language`, and gives those of `language`, the language that the window shows (ADR-0024). An area keeps its words in `words.ts` in its directory, as the phrases that `words` gave, which its code reads, as `dates.ts` reads `say.inDays` of the area's own `words.ts`. A phrase that holds a value is a function that writes the phrase with the value. One that holds a number takes the number, which decides its form, such as `1 day` or `6 days`, and the number as the device's region writes it. The phrases of each other language have the names and the types of those of the language that the window shows, so the compiler refuses an area's words that lack a language or a phrase, or that hold a phrase more. The page's language is in `index.html`, `en` (UI-03).

**The comparison with the kit.** `just kit-check` compares each component with the kit's preview of it, as `tests/kit/compare.ts` says (ADR-0003). The plan's last step deletes it.

**The license texts** of what the area holds of others, Beautiful UI's source and its tokens' values and the two typefaces, are in `src/components/licenses/`, and the installed app's notices of the window end with them, as `xtask/src/notices/own.rs` lists them (CODE-12).

## Open design questions

None.
