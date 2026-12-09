# Components

## Purpose

The components that the screens are built from (UI-02), with the kit's tokens, and the two functions that the components and the screens share, for dates and times (UI-12) and for words (UI-03) ([the plan](../plan.md#the-areas)). This spec covers what is built of the area: the button, the fields, the overlays, the link, the key of a keyboard, the spinner, the skeleton, the empty state, the alert, the chip, the switch, the segmented control, and the two functions.

## Boards

| Board | Behaviors |
|---|---|
| `Desk-01-Window.dc.html` | COMPONENTS-003 to COMPONENTS-005: a date, a time and how far off a time is, as the device's region writes them. COMPONENTS-012: a date field in the same form |
| `Desk-02-Keyboard.dc.html` | COMPONENTS-001: Enter and Space on a button. COMPONENTS-007: a field's error line as an alert. COMPONENTS-008: Enter in a field. COMPONENTS-009: Space on a checkbox. COMPONENTS-010: ↓, ↑, a typed letter and Space on radios. COMPONENTS-011: the keys and the paste of the code boxes. COMPONENTS-013 to COMPONENTS-018: Esc, Tab, the arrows and the letters in the overlays, where focus goes back, the tooltips, and the toasts, which take no focus. COMPONENTS-020: Space on a switch. COMPONENTS-021: ← and → on the segmented control |
| `Dlg-01-In-the-window.dc.html` | COMPONENTS-019: a dialog in the window, over what it covers |
| `Dlg-10-Filters.dc.html` | COMPONENTS-012: the date fields, in the order of the device's region |

## Behaviors

### The button

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| COMPONENTS-001 | A button that is not disabled takes a press by a pointer, and, while it has focus, by Enter and by Space, and its action runs once for each press | UI-10 | `components_001_` |
| COMPONENTS-002 | A button that is disabled takes no press: none by a pointer, and no Enter or Space, also where it had focus when it was disabled | UI-05 | `components_002_` |

### The fields

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| COMPONENTS-007 | A field that is invalid shows the words of its error, as an alert, and a field that is valid shows none of them | UI-05, UI-10 | `components_007_` |
| COMPONENTS-008 | Enter in a field sends the form that the field is in, once | UI-10 | `components_008_` |
| COMPONENTS-009 | A checkbox flips at each click, and at each Space while it has focus | UI-10 | `components_009_` |
| COMPONENTS-010 | In a group of radios, ↓ moves to the next radio and ↑ to the one before, and each chooses the radio that it moves to. Space chooses the radio that has focus. A typed letter, in either case, moves to the first radio whose words start with it, and chooses it | UI-10 | `components_010_` |
| COMPONENTS-011 | In the code boxes, a typed character fills the box that has focus and moves to the next one, ← and → move to the box before and to the next one, a pasted code fills all six boxes at once, and Backspace clears the box before the one that has focus and moves to it | UI-10 | `components_011_` |
| COMPONENTS-012 | A date field writes its parts in the order that the device's region gives, in the locale of `formatDate`: with the region `SE`, the year, the month and the day, and with the region `US`, the month, the day and the year | UI-12 | `components_012_` |

### The overlays

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| COMPONENTS-013 | Esc closes the topmost open dialog, menu or popover, and focus goes back to the control that opened it | UI-10 | `components_013_` |
| COMPONENTS-014 | Tab and Shift+Tab move focus only among the controls of an open dialog | UI-10 | `components_014_` |
| COMPONENTS-015 | In an open menu, ↓ and ↑ move to the next row and to the one before, and a typed letter moves to the first row whose words start with it | UI-10 | `components_015_` |
| COMPONENTS-016 | In a list of choices, ↓ and ↑ move to the next choice and to the one before, and a typed letter moves to the first choice whose words start with it | UI-10 | `components_016_` |
| COMPONENTS-017 | A tooltip shows 1.5 seconds after a pointer comes over its control, and at once when its control has keyboard focus | UI-10 | `components_017_` |
| COMPONENTS-018 | A toast that appears takes no focus, and Alt with T, which HeroUI's toasts take, leaves focus where it is | UI-10 | `components_018_` |
| COMPONENTS-019 | While a dialog is open, a screen reader reaches nothing of the window outside it | UI-10 | `components_019_` |

### The switch

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| COMPONENTS-020 | A switch flips at each click, and at each Space while it has focus | UI-10 | `components_020_` |

### The segmented control

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| COMPONENTS-021 | In a segmented control, → moves to the next option and ← to the one before, from the last option to the first and from the first to the last, and each chooses the option that it moves to | UI-10 | `components_021_` |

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

**The components** are React's, in `src/components/`, and the area's index file gives each to the other areas (ADR-0028). A component that the kit takes from Beautiful UI is written from that kit's source, at its commit `44a274e`: the button is Beautiful UI's look on React Aria Components' button, which gives it its presses and its keys, with the kit's variant `danger`. The chip, the switch and the segmented control are Beautiful UI's: the switch, and each option of the segmented control, is a plain `button` element, and so a stop of Tab, as in the kit. The switch's knob is `canvas` while the switch is on, as a rule of the kit's stylesheet makes it, so that it shows on the track of `ink` in the dark theme. The segmented control takes ← and → as React Aria's tabs do, which `Desk-02-Keyboard.dc.html` gives the same keys: round from one end to the other, choosing the option that they move to.

**HeroUI's parts.** A component that the kit adds on a part of HeroUI's is that part, which the area's index file gives as it is, but for three that `fields.tsx` writes over it: the field's error, which holds its words in an element whose role is `alert`, the group of radios, which takes a typed letter, and the date field, which gives React Aria the locale of `formatDate` (ADR-0028). The parts draw the kit's icons, iconoir's at 16 pixels with a stroke of 1.8, from `heroui-icons.tsx`, which the build puts in the place of HeroUI's own icons, as `kitIcons` in `vite.config.ts` says. The kit's script does the same. Their look is the stylesheets of `css/`, one for each component and one for what several share, written from the kit's stylesheet: in the layer `components.parts`, HeroUI's rules of its parts' layout, with their look taken out, and in `components.look`, which wins over them, the kit's look. The rules stand in the kit's order, which `styles.css` keeps where two files style one element. The build fails where those stylesheets name a class or a `data-slot` that HeroUI's code doesn't hold, as `heroUiNames` in `vite.config.ts` says, so that an update of HeroUI that renames a part fails before a part loses its look. The skeleton shimmers where it is given no `animationType`. A loading bar is given `animationType="none"`, as `Desk-03-Built-from.dc.html` says, since nothing repeats but the spinner (UI-09).

**The overlays** are HeroUI's parts, but for the toasts' region, which `overlays.tsx` gives the place that `Desk-01-Window.dc.html` gives the toasts, the bottom right of the window, where HeroUI's sits at the bottom's middle, and no key of its own. The tooltip's 1.5 seconds are React Aria's, which HeroUI keeps where no stylesheet sets `--tooltip-delay`, as the kit's sets none. A control that holds an icon alone takes the kit's class `primitive-icon-button`, which `styles.css` gives in no layer, as the kit's stylesheet does.

**The look** is the components' stylesheet, `src/components/styles.css`, which Tailwind builds from the classes that the code uses. Its classes name the tokens of the kit, whose values are in `src/components/tokens.css`: `bg-ink` is the color of the token `ink`, in the theme that the page shows. A component joins its own classes with those that a screen gives it through `cn`, in which a class of the screen's takes the place of the component's that sets the same property. The stylesheet holds the kit's two typefaces, whose files are in `src/components/fonts/`, and the rules that the kit gives the page around its components, such as its text, the ring that keyboard focus shows, and the rule under which, while the system's setting that reduces motion is on, each animation and each transition ends at once, so that every change happens at once and the spinner stands still (UI-09).

**Dates and times.** `formatDate`, in `dates.ts`, writes through the webview's `Intl`, for the locale of the window's language and the device's region, as `en-SE`: the region gives the form, such as the order of the day and the month and a clock of 24 hours, and the language the months' names, as the board's `3 Dec 2026, 14:02` (`Desk-01-Window.dc.html`). The region is the shell's (SHELL-019), for the reason that [the shell's spec](shell.md#design) gives, and `followRegion` takes it. Until it is called, and where the device names no region, the locale is the language's alone. What a form holds is the webview's own data of its locale: WebKit on macOS joins a date and its time as `3 Dec 2026 at 14:02`, where WebView2, WebKitGTK and Node, in which the window tests run, write `3 Dec 2026, 14:02`. The window tests run at the time zone `UTC`, which `vite.config.ts` sets. How far off a time is reads in the area's own words, with its number written for the same locale. How it reads from an hour to under a day, in hours, is no board's: the owner decided it.

**Words.** `words`, in `language.ts`, takes an area's phrases in each language of `Language`, and gives those of `language`, the language that the window shows (ADR-0024). An area keeps its words in `words.ts` in its directory, as the phrases that `words` gave, which its code reads, as `dates.ts` reads `say.inDays` of the area's own `words.ts`. A phrase that holds a value is a function that writes the phrase with the value. One that holds a number takes the number, which decides its form, such as `1 day` or `6 days`, and the number as the device's region writes it. The phrases of each other language have the names and the types of those of the language that the window shows, so the compiler refuses an area's words that lack a language or a phrase, or that hold a phrase more. The page's language is in `index.html`, `en` (UI-03).

**The comparison with the kit.** `just kit-check` compares each component with the kit's preview of it, as `tests/kit/compare.ts` says (ADR-0003). The plan's last step deletes it.

**The license texts** of what the area holds of others, Beautiful UI's source and its tokens' values, HeroUI's rules of its parts' layout and the two typefaces, are in `src/components/licenses/`, and the installed app's notices of the window end with them, as `xtask/src/notices/own.rs` lists them (CODE-12).

## Open design questions

None.
