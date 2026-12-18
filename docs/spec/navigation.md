# Navigation

## Purpose

The window's frame around every screen: the sidebar, what opens from it, and how the screens connect ([the plan](../plan.md#the-areas)), with the theme and whether the sidebar is folded, which the person chose on this device. This spec covers what is built of the area: the theme that the window shows on every screen, from its first drawing, which is the one that the device keeps, or the system's light or dark, and the frame, with what the window's composition file gives it: the sidebar, with the sections of the pages that it is given, the column of the page that is open, the folded sidebar, the account menu, and the Account sidebar.

## Boards

| Board | Behaviors |
|---|---|
| `Desk-01-Window.dc.html` | NAVIGATION-001 and NAVIGATION-002: the theme, taken from the device, which follows "The system's light or dark", "Until the person picks Light or Dark in the account menu". NAVIGATION-005: the rail "once the person folds it". The widths and what scrolls are in Design |
| `Desk-02-Keyboard.dc.html` | NAVIGATION-004: "A page, from the sidebar", where focus "stays on the sidebar's entry". NAVIGATION-006: "A menu or popover", whose focus starts on its first row, and the tooltip of the account's control on the rail, among "The rail's icons" |
| `Desk-04-Update.dc.html` | NAVIGATION-006: the account menu's last row, the running version, "Plain text, not a button" |
| `Motion-02-Moments.dc.html` | Design: "The sidebar changes to Account and back", and "Going to another page" and "Light and dark", which don't move |
| `Nav-01-Map.dc.html` | NAVIGATION-009: "Account swaps the sidebar for its own list, with Back at the top" |
| `Nav-02-Window.dc.html` | NAVIGATION-003: the sidebar beside the page. The page's panel is in Design |
| `Nav-03-Sidebar.dc.html` | NAVIGATION-003: the sections, each with its label and its name, of a fork's own pages above `Workspace`, of the workspace's pages, and of `Superadmin`'s below them, and the account's control, with the bell beside it where it is given, and without it in "Fork without three parts". NAVIGATION-004: the page that is open, on which "a workspace opens on the first". NAVIGATION-005: "Collapsed". NAVIGATION-009: "Account", which "does not collapse" |
| `Nav-04-Menus.dc.html` | NAVIGATION-002 and NAVIGATION-007: the theme, which "starts on System, which follows the device". NAVIGATION-006 to NAVIGATION-009: the account menu, its rows and what they do |
| `Nav-05-Screens.dc.html` | NAVIGATION-004: "A workspace opens on this page, until a fork adds pages of its own". NAVIGATION-009: "Account opens on this page" |
| `Nav-06-Dark.dc.html` | NAVIGATION-002: the frame in the dark theme |

## Behaviors

### The theme

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| NAVIGATION-001 | The window's composition file asks the shell for what the person chose on this device (SHELL-073) before it draws the window, as it asks for the region (SHELL-057), and draws it once the shell has answered both, in the theme that NAVIGATION-002 gives what the shell answered, from its first drawing, and holds what the shell answered, from which the frame starts (NAVIGATION-005, NAVIGATION-007). Where the ask fails, the window is drawn all the same, in the theme that NAVIGATION-002 gives `system`, holds that nothing is chosen, the theme `system` and a sidebar that is not folded, and the log gets the line `chosen.unanswered`, at `error` | UI-01, ARCH-12, CODE-14, CODE-21 | `navigation_001_` |
| NAVIGATION-002 | The window's page shows the light theme where the device keeps the theme `light`, and the dark one where it keeps `dark`, whatever the system's setting is. Where it keeps `system`, the page shows the light or the dark theme as the system's setting of light or dark is, which the webview gives the page as the media query `prefers-color-scheme`, and follows that setting when it changes while the window shows. The page's theme holds every screen, those before the app among them | UI-01 | `navigation_002_` |

### The frame

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| NAVIGATION-003 | The frame shows the sidebar beside the column of the page. The sidebar holds, from its top: the workspace's control that the window's composition file gives it, and the collapse button; the section of a product's own pages, named `The fork's own pages`, with no label; the section of the workspace's pages, labelled `Workspace` and named `This workspace`; the section of the pages of every workspace, labelled `Superadmin` and named `Every workspace`; and the account's control, named `<name>, account menu`, of the person's name that the composition file gives. Beside it stands the action that the composition file gives, such as the bell, where it gives one, and the account's control then shows no three dots. Each of the three sections shows only where the composition file gives it a page, and each page's entry shows the icon and the words that the composition file gives with the page | UI-02, UI-03, ARCH-12, ADR-0049 | `navigation_003_` |
| NAVIGATION-004 | The column shows the page that is open, whose entry is marked as the page that the person is on (`aria-current` `page`). The frame opens on the first page of the sidebar: of a product's own pages, or else of the workspace's, or else of every workspace's. A press of an entry, by a pointer, by Enter or by Space, opens its page, and focus stays on the entry. Where the page that is open is given no more, the first page of the sidebar opens, and the page that was given no more doesn't open again where it is given again | UI-10, ADR-0049 | `navigation_004_` |
| NAVIGATION-005 | The sidebar starts folded to its rail where the window holds that the person folded it (NAVIGATION-001), and the collapse button folds and unfolds it (COMPONENTS-023). The window holds each fold and each unfold, as a frame that is drawn again shows, and asks the shell to keep it on the device (SHELL-074). Where that ask fails, the log gets the line `choose.unanswered`, at `error`, and the window holds the fold all the same | UI-10, CODE-14, CODE-21 | `navigation_005_` |

### The account menu

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| NAVIGATION-006 | The account's control says that it opens a dialog, by `aria-haspopup` `dialog`, and whether that is open, by `aria-expanded`. A press of it opens the account menu over the page, a dialog named `<name>, account menu`, whose focus starts on `Account`, and which holds, in this order: the person's name and the email address that the composition file gives, `Account`, the group `Theme`, with the choice of `System`, `Light` and `Dark`, `Sign out`, and `Version <version>`, words that are no control, of the version that runs, which the frame asks the shell for as it is drawn (SHELL-075). Where that ask fails, the menu holds no version, and the log gets the line `version.unanswered`, at `error`. Esc closes the menu, and focus goes back to the account's control (COMPONENTS-013). On the rail, the account's control shows the person's name in a tooltip when keyboard focus reaches it | UI-03, UI-10, CODE-14, CODE-21, ADR-0049 | `navigation_006_` |
| NAVIGATION-007 | The choice of `Theme` shows the theme that the window holds. A theme that the person chooses in it, by a press or by ← and → (COMPONENTS-021), shows at once, as NAVIGATION-002 says, and the window holds it, as the menu of a frame that is drawn again shows, and asks the shell to keep it on the device (SHELL-074). Where that ask fails, the log gets NAVIGATION-005's line, and the window shows and holds the theme all the same | UI-01, CODE-14, CODE-21 | `navigation_007_` |
| NAVIGATION-008 | A press of `Sign out` asks for the sign-out that the window's composition file gives the frame, and `Sign out` shows that it is working, with the spinner, and takes no further press, until that sign-out has ended, whether it ended the session or failed | UI-05, ARCH-12 | `navigation_008_` |
| NAVIGATION-009 | A press of `Account` closes the menu, with focus back on the account's control, and shows the Account sidebar in the sidebar's place, named `Account sidebar`: the entry `Back to <workspace>`, of the workspace's name that the composition file gives, and the section `Account`, of the account's pages, with no workspace's control and no collapse button, and not folded, where the person folded the sidebar too. Each time it shows, the column shows its first page, and a press of an entry opens its page. A press of `Back to <workspace>` shows the sidebar again, folded as the window holds it, on the page that was open before `Account`, with focus on that page's entry | UI-10, ADR-0049 | `navigation_009_` |

## Design

**The theme** is the attribute `data-theme` of the page's root, `light` or `dark`, whose tokens `src/components/tokens.css` gives what the root holds (UI-01), so the dialogs, menus and toasts that React Aria draws in the page's body, outside the window's element, take it too. `src/navigation/theme.ts` is the one code outside `src/components/` that reads which theme is on. For the system's setting it reads the media query `(prefers-color-scheme: dark)`, and listens for its changes. The window sets no theme of Tauri's window.

**What the webview gives of the system's setting.** Runs on CI's runners (the branch `probe/theme`, runs 50290273354 and 50291687030) changed each system's setting before the app started and while it ran, and read what the page's media query and Tauri's theme of the window said:

- Windows Server 2025, with WebView2 158: `AppsUseLightTheme` and `SystemUsesLightTheme` of the current user's `Personalize` key, set to 0 and to 1, with the message `WM_SETTINGCHANGE` of `ImmersiveColorSet` to every window. The page's query gave the setting at the start, and changed with it while the app ran.
- Ubuntu 22.04, with WebKitGTK 2.50.4: GNOME's `color-scheme`, set to `prefer-dark` and to `default`, which `xdg-desktop-portal` 1.14.4 gives through `xdg-desktop-portal-gtk` 1.14.0 as the portal's `color-scheme`, and which tao 0.38.0 reads there and gives GTK as its preference of the dark theme. The page's query gave the setting at the start, and changed with it while the app ran. With no portal, and `GTK_THEME` set to `Adwaita:dark`, the page's query gave dark where Tauri's theme said light, so the window reads the page's query and not Tauri's theme.
- macOS 15: the dark mode of System Events' appearance preferences, set before the start, and to light and to dark again while the app ran. The page's query gave the setting at the start, and changed with it while the app ran.

On each system Tauri's theme of the window said what the page's query said, once both had changed, but in the case of `GTK_THEME` above.

**What the window holds of the person's choices** is in `src/navigation/chosen.ts`: what the shell answered as the window started (NAVIGATION-001), and each choice that the frame made since, which a frame that is drawn again reads, such as after a sign-out and a sign-in.

**The frame's pages** (ADR-0049). The window's composition file gives the frame each page in one of its four places, `own`, `workspace`, `everyWorkspace` and `account`, with its key, its icon, the words of its entry, which are its area's (UI-03), and the page itself, which draws its title, so that `navigation` names no area (ARCH-12). It gives only the pages that the person may open (UI-04), and gives the frame, too, the workspace's control, the account, the sign-out and the action beside the account's control, such as the bell, where there is one. The words of the sections and of the Account sidebar are `navigation`'s. An entry is a button, and holds no address, since the window opens none.

**The layout** (`Desk-01-Window.dc.html`, `Nav-02-Window.dc.html`). The frame is as high as the window, on `canvas`. The column is the white panel, `surface`, with the window's radius, which scrolls as one, and holds the page in a column of at most 1200 pixels, in its middle. The sidebar stays put: the list of the sections of a product's own pages and of the workspace's, `Sidebar.Content`, scrolls by itself where it is taller than the window, and the section of every workspace stays under it. The sidebar's widths, 224 pixels and the rail's 52, are the component's.

**Motion** (`Motion-02-Moments.dc.html`). The rows of the sections fade in, by `motion-fade-in`, as the sidebar changes to Account and back, and the frame doesn't move. They don't fade in as the frame is first drawn. A page opens at once. The sidebar's fold moves as the component moves it, and the account menu opens as the popover does.

**The account menu is a popover**, a dialog, and not a menu (ADR-0049): `Nav-04-Menus.dc.html` puts the choice of the theme, a segmented control, among its rows, and React Aria's menu holds rows that are each an item. Tab, and not ↑ and ↓, walks its controls, and the account's control says that it opens a dialog, where the board writes `menu` (NAVIGATION-006). HeroUI's trigger of a popover gives its control `aria-expanded` and no `aria-haspopup`, which the frame gives it. The account's control is HeroUI's trigger of the popover, with the sidebar's class of the control and its label (the `components` spec's Design, The sidebar's footer and a screen's own triggers), so the frame gives it its name and its tooltip.

## Open design questions

- **The title bar, where the theme that the person chose differs from the system's.** The window sets no theme of Tauri's window, and no run has shown what the system's title bar shows on each system where the page's theme is not the system's. A run on each system, once the window's composition file draws the frame, whose account menu lets the person choose the theme, settles it. Where the title bar then keeps the system's, whether it follows the theme that the person chose, as Tauri's theme of the window could make it, is a look that no board draws, so it is the owner's (ADR-0007): `Desk-01-Window.dc.html` says only that the app draws nothing there.
