# Navigation

## Purpose

The window's frame around every screen: the sidebar, what opens from it, and how the screens connect ([the plan](../plan.md#the-areas)), with the theme and whether the sidebar is folded, which the person chose on this device. This spec covers what is built of the area: the theme that the window shows on every screen, from its first drawing, which is the one that the device keeps, or the system's light or dark.

## Boards

| Board | Behaviors |
|---|---|
| `Desk-01-Window.dc.html` | NAVIGATION-001 and NAVIGATION-002: the theme, taken from the device, which follows "The system's light or dark", "Until the person picks Light or Dark in the account menu" |
| `Nav-04-Menus.dc.html` | NAVIGATION-002: the theme, which "starts on System, which follows the device" |

## Behaviors

### The theme

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| NAVIGATION-001 | The window's composition file asks the shell for what the person chose on this device (SHELL-073) before it draws the window, as it asks for the region (SHELL-057), and draws it once the shell has answered both, in the theme that NAVIGATION-002 gives what the shell answered, from its first drawing. Where the ask fails, the window is drawn all the same, in the theme that NAVIGATION-002 gives `system`, and the log gets the line `chosen.unanswered`, at `error` | UI-01, ARCH-12, CODE-14, CODE-21 | `navigation_001_` |
| NAVIGATION-002 | The window's page shows the light theme where the device keeps the theme `light`, and the dark one where it keeps `dark`, whatever the system's setting is. Where it keeps `system`, the page shows the light or the dark theme as the system's setting of light or dark is, which the webview gives the page as the media query `prefers-color-scheme`, and follows that setting when it changes while the window shows. The page's theme holds every screen, those before the app among them | UI-01 | `navigation_002_` |

## Design

**The theme** is the attribute `data-theme` of the page's root, `light` or `dark`, whose tokens `src/components/tokens.css` gives what the root holds (UI-01), so the dialogs, menus and toasts that React Aria draws in the page's body, outside the window's element, take it too. `src/navigation/theme.ts` is the one code outside `src/components/` that reads which theme is on. For the system's setting it reads the media query `(prefers-color-scheme: dark)`, and listens for its changes. The window sets no theme of Tauri's window.

**What the webview gives of the system's setting.** Runs on CI's runners (the branch `probe/theme`, runs 50290273354 and 50291687030) changed each system's setting before the app started and while it ran, and read what the page's media query and Tauri's theme of the window said:

- Windows Server 2025, with WebView2 158: `AppsUseLightTheme` and `SystemUsesLightTheme` of the current user's `Personalize` key, set to 0 and to 1, with the message `WM_SETTINGCHANGE` of `ImmersiveColorSet` to every window. The page's query gave the setting at the start, and changed with it while the app ran.
- Ubuntu 22.04, with WebKitGTK 2.50.4: GNOME's `color-scheme`, set to `prefer-dark` and to `default`, which `xdg-desktop-portal` 1.14.4 gives through `xdg-desktop-portal-gtk` 1.14.0 as the portal's `color-scheme`, and which tao 0.38.0 reads there and gives GTK as its preference of the dark theme. The page's query gave the setting at the start, and changed with it while the app ran. With no portal, and `GTK_THEME` set to `Adwaita:dark`, the page's query gave dark where Tauri's theme said light, so the window reads the page's query and not Tauri's theme.
- macOS 15: the dark mode of System Events' appearance preferences, set before the start, and to light and to dark again while the app ran. The page's query gave the setting at the start, and changed with it while the app ran.

On each system Tauri's theme of the window said what the page's query said, once both had changed, but in the case of `GTK_THEME` above.

## Open design questions

- **The title bar, where the theme that the person chose differs from the system's.** The window sets no theme of Tauri's window, and no run has shown what the system's title bar shows on each system where the page's theme is not the system's. A run on each system, once the account menu lets the person choose the theme, settles it. Where the title bar then keeps the system's, whether it follows the theme that the person chose, as Tauri's theme of the window could make it, is a look that no board draws, so it is the owner's (ADR-0007): `Desk-01-Window.dc.html` says only that the app draws nothing there.
