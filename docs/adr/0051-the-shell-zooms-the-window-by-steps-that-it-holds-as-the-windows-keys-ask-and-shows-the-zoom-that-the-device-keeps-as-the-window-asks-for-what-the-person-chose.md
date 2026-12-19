# ADR-0051: The shell zooms the window by steps that it holds, as the window's keys ask, and shows the zoom that the device keeps as the window asks for what the person chose

## Context

[On the device](../plan.md#on-the-device), The window: "Ctrl, or ⌘ on macOS, with + and − zooms the whole window in and out, up to at least 200%, and with 0 back to 100%", and What the person chose on this device keeps "the zoom of the window, on the device alone". UI-10 gives the app no shortcut of its own but those of the zoom, and the coverage map's row of 1.4 says that the zoom is how a person makes the text larger. No board draws the zoom.

Tauri 2.13.0 offers keys of a zoom of its own, `zoom_hotkeys_enabled` of a window's builder. Its source holds what it does: on macOS and Linux it adds the script zoom-hotkey.js to every page that the webview loads, which starts at 100% at each load, steps by 20% at each key, from 20% to 1000%, zooms with Ctrl and the wheel too, and asks for each zoom through the command `plugin:webview|set_webview_zoom`, and on Windows it turns on WebView2's own control of the zoom (`IsZoomControlEnabled`) and its pinch. The webview's zoom itself is `set_zoom` of a window or a webview, which Tauri's library of webviews, wry 0.58.2, gives WebView2's `SetZoomFactor`, WebKitGTK's `set_zoom_level` and WKWebView's `setPageZoom`.

The shell tests write the device store after the app has started, and the store is read the first time that something asks for what it keeps (SHELL-033). The window's composition file asks for what the person chose before it draws anything (NAVIGATION-001).

## Decision

- **The shell holds the zoom and its steps.** The window's keys (SHELL-077) send only which way to step, `in`, `out` or `reset`, through a command of the shell's own, `plugin:shell|zoom`, and the shell takes the zoom to the next of its steps, or the one before, or 100%, sets the window's zoom with `set_zoom`, and keeps it in the device store (SHELL-078). What the shell sets, and keeps, is always one of its steps, which the window can't name.
- **The steps are Chromium's preset zooms from 50% to 200%,** `kPresetBrowserZoomFactors` of page_zoom.cc of Blink, the engine that draws Chromium's pages, with its two thirds as 67%: 50%, 67%, 75%, 80%, 90%, 100%, 110%, 125%, 150%, 175% and 200%. They are the steps of the zoom of a browser built on Chromium, which WebView2 is built on too. The plan asks for 200% at least, which success criterion 1.4.4 of the accessibility bar, Resize text, asks for too (UI-11), and every step past it makes the page that the smallest window holds narrower still.
- **The device store keeps the zoom as a whole number of percent,** one of the steps but 100%, beside the theme and the folded sidebar, so that the form that SHELL-033 reads names each value that a store may hold, as no number with a fraction could.
- **The window shows the zoom that the device keeps from its ask of what the person chose** (SHELL-079, and the `shell` spec's Design, The zoom): the command `chosen` asks the main thread to set the zoom that the shell holds, and answers once it has, so that the composition file, which waits for that answer, draws the window after the webview was asked for the zoom.
- **Each zoom is set on the main thread in the order in which the shell held them,** since the shell asks the main thread under the device store's lock, so that two keys pressed at once end at the zoom that the store keeps.

The other designs:

- **Tauri's `zoom_hotkeys_enabled`.** The zoom would start at 100% at each start, and go to 1000% by steps of 20% that no browser takes, it would zoom with the wheel, which the plan doesn't name, the window would need the grant of a command that sets any zoom, and on Windows the keys would be WebView2's, whose zoom the shell would have to learn of to keep it.
- **The window holds the zoom and sends it to the shell.** The steps would be in the window's code, and the shell would have to check each zoom that the window sends against them, as it checks a choice (SEC-09).
- **The shell sets the zoom as it opens the window,** from a read of the store on the main thread before the window is built. It would read the store before any shell test can write it, and each test of a store would have to give the store to the start.

## Consequences

- SHELL-077, SHELL-078 and SHELL-079 state the keys, the command and the zoom at the start, and SHELL-033 the store's field `zoom`.
- The window's grants name `shell:allow-zoom` (SEC-04).
- Where the main thread takes no ask, or the webview takes no zoom, the command `zoom` fails, which the window's log says, and `chosen` answers all the same, with a line of the shell's log, so that the window still shows the theme and the folded sidebar that the device keeps.
- A page narrower than the boards draw follows from the zoom at the smallest window, and from the system's size of text: there the page's column narrows and wraps, by the owner's choice, as the `navigation` spec's Design says. The bar still leaves out Reflow (ADR-0016), whose reason, a window never narrower than 1100, holds of the window and not of its page at the zoom: what can't get narrower scrolls sideways, which success criterion 1.4.4 allows.

## Status

Proposed.
