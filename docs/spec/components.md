# Components

## Purpose

The components that the screens are built from (UI-02), with the kit's tokens, and the two functions that the components and the screens share, for dates and times (UI-12) and for words (UI-03) ([the plan](../plan.md#the-areas)). This spec covers what is built of the area: the button, the fields, the overlays, the link, the key of a keyboard, the spinner, the skeleton, the empty state, the alert, the chip, the switch, the segmented control, the table, the tabs, the avatar, the status pill, the sidebar, the quick-response (QR) code, the icons, the motion classes and the window's locale, and the two functions.

## Boards

| Board | Behaviors |
|---|---|
| `Desk-01-Window.dc.html` | COMPONENTS-003 to COMPONENTS-005: a date, a time and how far off a time is, as the device's region writes them. COMPONENTS-012: a date field, in the order in which the region writes a date in numbers, where the board has date fields and lists in one format (UI-12). Where the toasts sit and how a dialog and a menu scroll are in Design, and how a popover does is an open question. COMPONENTS-023: the sidebar folds when the person folds it, and never by itself |
| `Desk-02-Keyboard.dc.html` | COMPONENTS-001: Enter and Space on a button. COMPONENTS-007: a field's error line as an alert. COMPONENTS-008: Enter in a field. COMPONENTS-009: Space on a checkbox. COMPONENTS-010: ↓, ↑, a typed letter and Space on radios. COMPONENTS-011: the keys and the paste of the code boxes. COMPONENTS-013 to COMPONENTS-018: Esc, Tab, the arrows and the letters in the overlays, where focus goes back, the tooltips, and the toasts, which take no focus. COMPONENTS-020: Space on a switch. COMPONENTS-021: ← and → on the segmented control. COMPONENTS-022: ← and → on tabs. COMPONENTS-024: the tooltip and the name of the sidebar's controls that show no words |
| `Desk-03-Built-from.dc.html` | None: the components that it names are those that this spec covers, from which a screen builds each part that it draws (UI-02) |
| `Dlg-01-In-the-window.dc.html` | COMPONENTS-019: what a screen reader reaches of an open dialog. That a dialog opens inside the window, over a backdrop, is in Design |
| `Dlg-10-Filters.dc.html` | COMPONENTS-012: the date fields, in the order of the device's region |
| `Motion-01-Rules.dc.html` | None: the motion classes are in Design, and how each component moves is its stylesheet's, which UI-09 holds to the settings that the board lists |
| `Motion-02-Moments.dc.html` | None: each moment of a component, such as a dialog that opens or the sidebar that folds, is its stylesheet's, which UI-09 holds to the board |

## Behaviors

ID 027 is retired.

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
| COMPONENTS-010 | In a group of radios, ↓ moves to the next radio and ↑ to the one before, and each chooses the radio that it moves to. Space chooses the radio that has focus. A typed letter, in either case, moves to the next radio after the one that has focus whose words start with it, or, where none follows, to the first such radio, and chooses it | UI-10 | `components_010_` |
| COMPONENTS-011 | In the code boxes, a typed character fills the box that has focus and moves to the next one, ← and → move to the box before and to the next one, a pasted code fills all six boxes at once, and Backspace clears the box before the one that has focus and moves to it | UI-10 | `components_011_` |
| COMPONENTS-012 | In the window, which `WindowLocale` holds, a date field writes its parts in the order that the device's region gives, in the locale of `formatDate`: with the region `SE`, the year, the month and the day, and with the region `US`, the month, the day and the year | UI-12 | `components_012_` |

### The overlays

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| COMPONENTS-013 | Esc closes the topmost open dialog, menu or popover, and focus goes back to the control that opened it | UI-10 | `components_013_` |
| COMPONENTS-014 | Tab and Shift+Tab move focus only among the controls of an open dialog | UI-10 | `components_014_` |
| COMPONENTS-015 | In an open menu, ↓ and ↑ move to the next row and to the one before, and a typed letter moves to the next row after the one that has focus whose words start with it, or, where none follows, to the first such row, and a letter that no row's words start with moves nothing. Letters typed one after another, each within a second of the last, move to the next row whose words start with them all | UI-10 | `components_015_` |
| COMPONENTS-016 | In a list of choices, ↓ and ↑ move to the next choice and to the one before, and a typed letter moves to the next choice after the one that has focus whose words start with it, or, where none follows, to the first such choice, and a letter that no choice's words start with moves nothing. Letters typed one after another, each within a second of the last, move to the next choice whose words start with them all | UI-10 | `components_016_` |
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

### The tabs

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| COMPONENTS-022 | In a row of tabs, → moves to the next tab and ← to the one before, and each chooses the tab that it moves to, which shows its panel | UI-10 | `components_022_` |

### The sidebar

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| COMPONENTS-023 | A press of the sidebar's collapse button, by a pointer, by Enter or by Space, folds the sidebar to its rail of icons, and the next unfolds it, and each calls `onCollapsedChange` with whether the sidebar is to be folded. Where a screen holds whether it is folded, by `collapsed`, the sidebar is folded while that holds, and a press changes it only through `onCollapsedChange`. The sidebar folds not by itself, as when the window narrows | UI-10 | `components_023_` |
| COMPONENTS-024 | The sidebar's collapse button, its action, each of its items, its workspace's control and its account's control carry a tooltip, which shows at once when keyboard focus reaches the control. Its words are those of the `title` that a screen gives the control. Where the screen gives none, they are these: for the collapse button, its name, which is `Collapse sidebar`, or `Expand sidebar` on the rail, where a screen gives it no name; for the action, its `aria-label`, which names it; and on the rail alone, for an item whose words are text, those words, which name it where a screen gives it no name, for the workspace's control, the workspace's name, and for the account's control, the person's name, each of which names its control where a screen gives it no name. Off the rail, an item, the workspace's control and the account's control with no `title` carry no tooltip, and so does an item on the rail whose words are no text | UI-10 | `components_024_` |
| COMPONENTS-030 | On the rail, Tab reaches the sidebar's action, which stands above its account, before the account, and off the rail, the account before the action beside it | UI-10 | `components_030_` |

### The QR code and the icons

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| COMPONENTS-028 | A QR code of a text that no version of a QR code holds draws an empty tile, at the size that it is given, and one of a text that a version holds draws its modules | UI-02 | `components_028_` |
| COMPONENTS-029 | An icon is hidden from a screen reader where a screen gives it no `aria-label` that holds words, and one that a screen gives such an `aria-label` is named by it | UI-10 | `components_029_` |

### The words of the parts

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| COMPONENTS-025 | The spinner is named `Loading` where a screen gives it no name. The button that closes a dialog or a confirmation is named `Close` where a screen names it neither by words of its own nor by an element. The empty state reads `No results found` where a screen gives it nothing to show. The symbol of a key, such as ⌘, has the key's name as its title, such as `Command`, where a screen gives it no title. The buttons that scroll a row of tabs are named `Scroll tabs left` and `Scroll tabs right`, and in a column of tabs `Scroll tabs up` and `Scroll tabs down`. A toast that waits shows the spinner, named `Loading`. The sidebar is named `Sidebar`, and the QR code `QR code`, where a screen names them not | UI-03 | `components_025_` |

### The window's locale

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| COMPONENTS-026 | In the window, which `WindowLocale` holds, React Aria's parts write in the locale of `formatDate`, the window's language with the device's region, also where the webview's language is another: with the window in English, the region `SE` and a webview whose `navigator.language` is Swedish, the toasts' region is named `1 notification.` | UI-03, UI-12 | `components_026_` |

### Dates and times

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| COMPONENTS-003 | `formatDate` writes a date, and a date with its time, in the form that the device's region gives them, with the months' names in the window's language, at the device's time zone, and joins the two as the webview's `Intl` joins them: with the region `SE`, as `3 Dec 2026` and, where the window tests run, `3 Dec 2026, 14:02`, and with the region `US`, as `Dec 3, 2026` and `Dec 3, 2026, 2:02 PM` | UI-12 | `components_003_` |
| COMPONENTS-004 | Where the device names no region, `formatDate` writes a date, and a date with its time, in the form of the window's language alone: `Dec 3, 2026` and, where the window tests run, `Dec 3, 2026, 2:02 PM` | UI-12 | `components_004_` |
| COMPONENTS-005 | `formatDate` writes how far off a time is in minutes while it is, rounded up to a whole minute, under 60 of them, in hours while it is, rounded up to a whole hour, under 24 of them, and in days, rounded up to a whole day, from there, and never as less than 1 minute: `in 1 minute`, `in 12 minutes`, `in 1 hour`, `in 20 hours`, `in 1 day`, `in 6 days`. Its number is written as the device's region writes one: `in 1 500 days` with the region `SE`, and `in 1,500 days` with `US` | UI-12, UI-03 | `components_005_` |

### Words

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| COMPONENTS-006 | `words` gives an area's phrases in the language that the window shows, which is English: the text of a phrase, and, for a phrase that holds a value, what writes the phrase with the value | UI-03 | `components_006_` |

## Design

**The components** are React's, in `src/components/`, and the area's index file gives each to the other areas (ADR-0028). A component that the kit takes from Beautiful UI is written from that kit's source, at its commit `44a274e`: the button is Beautiful UI's look on React Aria Components' button, which gives it its presses and its keys, with the kit's variant `danger`. The chip, the switch and the segmented control are Beautiful UI's: the switch, and each option of the segmented control, is a plain `button` element, and so a stop of Tab, as in the kit. The switch's knob is `canvas` while the switch is on, as a rule of the kit's stylesheet makes it, so that it shows on the track of `ink` in the dark theme. The segmented control takes ← and → as React Aria's tabs do, which `Desk-02-Keyboard.dc.html` gives the same keys: round from one end to the other, choosing the option that they move to.

**HeroUI's parts.** A component that the kit adds on a part of HeroUI's is that part, which the area's index file gives as it is, but for those that the area writes over: in `fields.tsx`, the field's error, which holds its words in an element whose role is `alert`, and the group of radios, which takes a typed letter (ADR-0028), and the parts that write words of their own in English, to which the components give the area's words, as The parts' own words, below, says. The parts draw the kit's icons, iconoir's at 16 pixels with a stroke of 1.8, from `heroui-icons.tsx`, which the build puts in the place of HeroUI's own icons, as `kitIcons` in `vite.config.ts` says. The kit's script does the same. Their look is the stylesheets of `css/` that are written from the kit's stylesheet, one for each component, and four for what several share, `shared.css`, `fields.css`, `dialogs.css` and `menus.css`: in the layer `components.parts`, HeroUI's rules of its parts' layout, with their look taken out, and in `components.look`, which wins over them, the kit's look. The rules stand in the kit's order, which `styles.css` keeps where two files style one element. The build fails where those stylesheets name a class or a `data-slot` that HeroUI's code doesn't hold, as `heroUiNames` in `vite.config.ts` says, so that an update of HeroUI that renames a part fails before a part loses its look.

**The mark of a checked checkbox,** the kit's, is the file `css/check.svg`, since the content policy lets a picture come from the app's own files alone (SEC-03): the window's build writes no file that a stylesheet names into it as a `data:` URL, and fails where a stylesheet of its bundle holds the text `data:`, as `ownFilesOnly` in `vite.config.ts` says. The skeleton shimmers where it is given no `animationType`. A loading bar is given `animationType="none"`, as `Desk-03-Built-from.dc.html` says, since nothing repeats but the spinner (UI-09).

**The template's changes to the kit's look** are in `css/changes.css`, last and outside the layers, which `just kit-check` gives the kit's page too, as it does `css/forced-colors.css`'s rules and the mark `css/check.svg`, which `css/` holds beside the kit's stylesheets. A column's header and the handle that resizes a column, which the keys reach, show the ring of keyboard focus, as every control does (UI-10), where the kit's stylesheet takes the ring away. Each part of a date field that a pointer presses, its day, its month and its year, is at least 24 by 24 pixels, as success criterion 2.5.8 of the Web Content Accessibility Guidelines (WCAG) asks (UI-11), where the kit's are as narrow and as low as their text. And while the system asks for more contrast, which the page reads as `prefers-contrast: more`, where no board draws such a look, the tokens of the lines, `line`, `line-strong`, `line-soft` and `tooltip-border`, take the kit's value of `ink-3`, those of the secondary text, `ink-2` and `ink-3`, that of `ink`, and the tooltip's `tooltip-muted` that of `tooltip-fg`, in the theme that the page shows. The edges that the kit draws as the ring of one pixel of a shadow's token take the kit's value of `ink-3` as that ring, over the shadow's depth, and so do those that it draws in a color of its own: the box of a checkbox or of a radio that isn't chosen, and the ring of an avatar. A field's placeholder takes the kit's value of `ink-2`, so that an empty field doesn't read as one that holds the words.

**The values of more contrast.** `tokens.css` gives the kit's values of `ink-2` and `ink-3`, and the depth of each shadow beneath its ring of one pixel, names of their own, `kit-ink-2`, `kit-ink-3` and the shadow's name with `-depth`, which `css/changes.css` reads, so that each value is written once (UI-01). These, and The system's contrast theme below, are how the components follow the system's settings of contrast (UI-11, clause 11.7 of EN 301 549), which review checks, since the page of a window test draws no pixels.

**The system's contrast theme.** While the page is drawn in the colors of the system's contrast theme, which the page reads as `forced-colors: active`, a state or an edge that the kit draws with a background or a shadow alone doesn't show, and those below are drawn in the theme's system colors: by `css/forced-colors.css`, by the rule of `sidebar.css` for the row of the page that is open, and by the classes `forced-colors:` of the button, the switch and the segmented control. A checkbox that is checked, or neither checked nor unchecked, a radio that is chosen, a switch that is on, the chosen option of the segmented control, the sidebar's row of the page that is open, and the row of a list or of a menu that the pointer or the keys are on, are drawn in `Highlight`, with what they hold in `HighlightText`. A switch that is off has a border and a knob of `ButtonText`. The raised segment behind a chosen tab is drawn in `Highlight`, with the tab's words in `HighlightText`, and the line under a chosen tab of the variant `secondary` in `Highlight`.

**Focus, boxes and loading in the contrast theme.** A field, and the box of a code, that hold focus, and the row and the cell of a table that the keys are on, take a ring of `Highlight`, and the part of a date field that holds focus is drawn in `Highlight`. The box of a field and of a code takes a border of `FieldText`, that of a button one of `ButtonBorder`, and a popover, a menu, a dialog, a confirmation and a toast one of `CanvasText`. A skeleton is drawn in `GrayText`, and the spinner's ring in `GrayText` with its turning part in `CanvasText`. An element whose words stand on `Highlight` takes `forced-color-adjust: none`, with the colors of what it holds given by the same rules, since otherwise the page's color is drawn behind its words. What a background or a shadow draws beside words that say the same, or around a part that holds them, is left to the theme, which draws the words. Of what states say, that is the color of a button's variant, that of a field, a checkbox or a radio that is invalid, beside its error line, the tint and the dot of a status pill, and the background that the pointer gives a button or a row of the sidebar. Of the rest, it is the tint of a chip, the box of a key cap, the circle of an avatar and of the count of the sidebar's action, the card of an alert, of an empty state and of a table, the track of a row of tabs, and the sidebar's panel.

**The overlays** are HeroUI's parts, but for the toasts' region, which `overlays.tsx` gives the place that `Desk-01-Window.dc.html` gives the toasts, the bottom right of the window, where HeroUI's sits at the bottom's middle, and no key of its own, and for the close buttons of the dialog and of the confirmation, which `overlays.tsx` names in the area's words. The tooltip's 1.5 seconds are React Aria's, which HeroUI keeps where no stylesheet sets `--tooltip-delay`, as the kit's sets none. `styles.css` holds the kit's class `primitive-icon-button` in no layer, as the kit's stylesheet does, for a control that holds an icon alone and that a screen draws, such as the trigger of a tooltip: the components' own such controls, the sidebar's, the close buttons and the buttons that scroll a row of tabs, have their own look. A dialog opens inside the window, over a backdrop that covers the window, as HeroUI's modal draws it. A dialog and a confirmation that are taller than the window keep their title and their buttons, and their body scrolls between them, as HeroUI's `scroll` of `inside`, its default, has them, and a menu scrolls inside itself, as HeroUI's rule of `.dropdown__popover` has it.

**The look** is the components' stylesheet, `src/components/styles.css`, which Tailwind builds from the classes that the code uses. Its classes name the tokens of the kit, whose values are in `src/components/tokens.css`: `bg-ink` is the color of the token `ink`, in the theme that the page shows. A component that the kit takes from Beautiful UI, the sidebar and the QR code join their own classes with those that a screen gives them through `cn`, in which a class of the screen's takes the place of the component's that sets the same property. HeroUI's parts join them as HeroUI does, one after the other, so that the stylesheet decides which of two classes that set the same property wins: a class of Tailwind's, in its layer `utilities`, wins over a part's look, in the layer `components`. The stylesheet holds the kit's two typefaces, whose files are in `src/components/fonts/`, and the rules that the kit gives the page around its components, such as its text, the ring that keyboard focus shows, and the rule under which, while the system's setting that reduces motion is on, each animation and each transition ends at once, with no delay, so that every change happens at once and the spinner stands still (UI-09).

**The sidebar and the QR code** are the kit's own, which its compiled script writes in React with no part of HeroUI's, and `sidebar.tsx` and `qr-code.tsx` write them from it, with the kit's properties. Their look is the kit's rules of them, in `sidebar.css` and `qr-code.css` beside them, outside `css/`, which `heroUiNames` doesn't read. `qr-matrix.ts` encodes a text as the kit's script does: as Unicode's encoding of 8 bits (UTF-8), in byte mode, at the smallest of the 40 versions that holds it, with the mask that the kit's count of the penalties finds cheapest. A text that no version holds draws an empty tile. The sidebar's sections hold Beautiful UI's highlight that glides between rows (`glide-menu.tsx`), its account shows HeroUI's avatar, and the count of its action is HeroUI's badge. Where the kit's sidebar gives a control a `title`, which a browser shows under the pointer alone, the client's gives that control HeroUI's tooltip with the same words, and gives the collapse button one too: `Desk-02-Keyboard.dc.html` has "Every icon-only control carries the design system's Tooltip", among them "The rail's icons", "The bell" and "Collapse and expand". The workspace's control and the account's control on the rail are named by the element of the name, where the kit's are named by their `title`. On the rail, the footer holds the action, which stands above the account, before the account, so that Tab reaches them top to bottom (UI-10, COMPONENTS-030), and `sidebar.css` keeps the action where the kit draws it; `just kit-check` gives the kit's page of the sidebar the same order. Whether the sidebar is folded is a property, `collapsed`, which the screen that holds it keeps.

**The status pill** is Beautiful UI's, from its source at its commit `44a274e`, **the table and the avatar** are HeroUI's parts as they are, and **the tabs** are HeroUI's part, but for the names of the buttons that scroll their row, which `tabs.tsx` gives (The parts' own words). In `Tabs.ListContainer`, the row of tabs stands in HeroUI's box that fades its edges where there is more to scroll, whose look is in `css/` with theirs, and whose fade the template's changes, in `css/changes.css`, give the lengths and the keyframes that the kit's stylesheet leaves out.

**The icons.** `Icons` gives the 256 icons of iconoir that the kit names, under the kit's names and in its order, drawn as the kit draws them: 16 pixels wide and high with a stroke of 1.8, where a screen gives none of its own, in the color of the text around them, and hidden from a screen reader but where a screen gives one an `aria-label`. A component's `icon`, such as a sidebar item's, takes one of their names.

**The motion classes** are the kit's seven, in `motion.css`, with the five variables of their durations: through them a screen moves what it moves itself (UI-09), such as a row that joins a table, `motion-row-in`, or leaves it, `motion-row-out`, after which the screen removes the row 400 milliseconds later, as the kit's README of the table says. While the system's setting that reduces motion is on, the rule that `styles.css` takes from the kit's page cuts every animation and transition to a hundredth of a millisecond, played once, with no delay, and the caret of the code boxes, which the kit's stylesheet blinks, stands still whatever the setting, since nothing repeats but the spinner (UI-09).

**Dates and times.** `formatDate`, in `dates.ts`, writes through the webview's `Intl`, for the locale of the window's language and the device's region, as `en-SE`: the region gives the form, such as the order of the day and the month and a clock of 24 hours, and the language the months' names, as the board's `3 Dec 2026, 14:02` (`Desk-01-Window.dc.html`). The region is the shell's (SHELL-019), for the reason that [the shell's spec](shell.md#design) gives, and `followRegion` takes it. Until it is called, and where the device names no region, the locale is the language's alone. `WindowLocale` gives React Aria the same locale, in which a date field writes its parts (COMPONENTS-012). What a form holds is the webview's own data of its locale: WebKit on macOS joins a date and its time as `3 Dec 2026 at 14:02`, where WebView2, WebKitGTK and Node, in which the window tests run, write `3 Dec 2026, 14:02`. The window tests run at the time zone `UTC`, which `vite.config.ts` sets. How far off a time is reads in the area's own words, with its number written for the same locale. How it reads from an hour to under a day, in hours, is no board's.

**Words.** `words`, in `language.ts`, takes an area's phrases in each language of `Language`, and gives those of `language`, the language that the window shows (ADR-0024). An area keeps its words in `words.ts` in its directory, as the phrases that `words` gave, which its code reads, as `dates.ts` reads `say.inDays` of the area's own `words.ts`. A phrase that holds a value is a function that writes the phrase with the value. One that holds a number takes the number, which decides its form, such as `1 day` or `6 days`, and the number as the device's region writes it. The phrases of each other language have the names and the types of those of the language that the window shows, so the compiler refuses an area's words that lack a language or a phrase, or that hold a phrase more. The page's language is in `index.html`, `en` (UI-03).

**The parts' own words.** HeroUI's parts write some words in English in their code, and each component that stands on such a part gives it the area's words in their place, from the area's `words.ts` (ADR-0029): `spinner.tsx` names the spinner, `empty-state.tsx` gives the empty state its words where a screen gives it nothing to show, `kbd.tsx` gives the symbol of a key the key's name as its title, and `overlays.tsx` names the close button of the dialog and of the confirmation, and draws a toast that waits with the area's spinner, where HeroUI's region would draw HeroUI's. A screen's own words take the place of the area's where it gives a property for them. `tabs.tsx` names the buttons that scroll a row of tabs, which no property of HeroUI's names: it finds the area's words for each button by the words that HeroUI gives it, and a button whose words it doesn't hold fails as it draws, so that an update of HeroUI that changes them fails the tests that draw the row. The symbols that a key cap shows, such as ⌘ and `Fn`, are the keys' own, as keyboards bear them. The words that React Aria writes itself, such as the name of the toasts' region and those of a date field's parts, are React Aria's (UI-03). `WindowLocale`, in `locale.tsx`, gives React Aria the locale of `formatDate` as it draws, and holds the whole window: the window's composition file draws everything inside it, as `draw` does each page that a window test draws. Without it, React Aria writes in the locale of the webview's `navigator.language`.

**The comparison with the kit.** `just kit-check` compares each component with the kit's preview of it, as `tests/kit/compare.ts` says (ADR-0003). The plan's last step deletes it.

**Targets.** Review checks them, since the page of a window test draws no pixels (UI-11). In the kit's previews, in both themes, as drawn and with each control that opens something pressed, each target of a pointer that a component draws is at least 24 by 24 pixels, or spaced, as WCAG 2.5.8 allows (UI-11): a circle 24 pixels across, around the middle of each that is smaller, meets no other target and no such circle of another, as of the label of a checkbox or of a radio, 19.5 pixels high, or the text box of an input group or of a search field, 16 pixels high. A screen keeps its targets so, under UI-11.

**The license texts** of what the area holds of others, Beautiful UI's source and its tokens' values, HeroUI's rules of its parts' layout and the two typefaces, are in `src/components/licenses/`, and the installed app's notices of the window end with them, as `xtask/src/notices/own/parts.rs` lists them (CODE-12).

## Open design questions

- **Whether a popover that holds more than the window's height scrolls inside itself,** as `Desk-01-Window.dc.html` draws it. HeroUI's rules of the popover give it no scrolling, where they give a menu's and a dialog's body theirs, and no screen yet puts in a popover what can grow. What settles it: the fifth step's workspace switcher, a popover whose list of workspaces grows, drawn with more workspaces than the window holds in a run of `just dev`, after which its scrolling is built where it is missing, and stated in Design.
