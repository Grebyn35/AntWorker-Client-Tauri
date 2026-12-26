//! The driver: it starts the app, and reads and presses in its window as a person would, over
//! the WebDriver protocol, through `tauri-driver` and the system's own driver for its webview.

use std::net::{Ipv4Addr, TcpListener};
use std::path::Path;
use std::process::{Child, Command, Stdio};

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use serde_json::{Value, json};

use crate::app::{App, end_with_what_it_started, start_apart, try_for, wait_for};
use crate::display::Display;
#[cfg(target_os = "linux")]
use crate::display::WindowThemes;
use crate::http::request;

/// Two loopback ports that no socket of the device holds as the system picks them, for
/// `tauri-driver` and for the system's driver behind it. A port that a test names itself may be
/// one that the system gives a connection of another program, which holds it while the test runs.
///
/// # Panics
///
/// Panics where the system gives no loopback port.
fn free_ports() -> (u16, u16) {
    let port = || {
        TcpListener::bind((Ipv4Addr::LOCALHOST, 0))
            .and_then(|listener| Ok((listener.local_addr()?.port(), listener)))
            .expect("a loopback port is free")
    };
    // Both are held until both are picked, so that the system gives two.
    let ((first, _held), (second, _also)) = (port(), port());
    (first, second)
}

/// A started app with a driver on its window. Both end when this is dropped.
pub struct Driver {
    driver: Child,
    /// The loopback port that `tauri-driver` answers on.
    port: u16,
    session: String,
    #[cfg_attr(
        not(target_os = "linux"),
        expect(dead_code, reason = "only Linux's display is the test's own to read")
    )]
    display: Display,
    /// The directory of the file that this driver's programs and its app write what they say to.
    _said: tempfile::TempDir,
}

/// A key that types no character.
#[derive(Clone, Copy)]
pub enum Key {
    /// Enter, as the one beside the letters.
    Enter,
    /// Tab.
    Tab,
    /// Esc.
    Escape,
    /// ←.
    ArrowLeft,
}

impl Key {
    /// The character that the WebDriver protocol gives the key.
    const fn code(self) -> char {
        match self {
            Self::Enter => '\u{E006}',
            Self::Tab => '\u{E004}',
            Self::Escape => '\u{E00C}',
            Self::ArrowLeft => '\u{E012}',
        }
    }
}

/// A press of the key that the WebDriver protocol names `key`, which goes down and up.
fn press_of(key: char) -> [Value; 2] {
    ["keyDown", "keyUp"].map(|kind| json!({ "type": kind, "value": key }))
}

/// The file, in a directory of the driver's own, that its programs and its app write what they
/// say to.
const SAID: &str = "driver.log";

impl Driver {
    /// Starts `app` with a driver on its window.
    ///
    /// # Panics
    ///
    /// Panics where `tauri-driver` doesn't start, or opens no session with the app.
    #[must_use]
    pub fn start(app: &App) -> Self {
        let display = Display::open();
        let (port, native_port) = free_ports();
        let mut command = Command::new("tauri-driver");
        command.args([
            "--port",
            &port.to_string(),
            "--native-port",
            &native_port.to_string(),
        ]);
        // The driver of the WebView2 that the machine runs, which `just app-test` gives on Windows.
        if let Some(native) = std::env::var_os("WEBVIEW_DRIVER") {
            command.arg("--native-driver").arg(native);
        }
        // What the drivers and the app say goes to a file of this driver's own, which says why a
        // session didn't open.
        let said_dir = tempfile::tempdir().expect("the system gives a temporary directory");
        let said_file = said_dir.path().join(SAID);
        let said =
            std::fs::File::create(&said_file).expect("the file of what the drivers say opens");
        command
            .envs(app.env.iter().cloned())
            .envs(display.env.iter().cloned())
            .stdout(said.try_clone().map_or_else(|_| Stdio::null(), Stdio::from))
            .stderr(Stdio::from(said));
        let driver =
            start_apart(&mut command).expect("tauri-driver starts: `just tools` installs it");
        let mut started = Self {
            driver,
            port,
            session: String::new(),
            display,
            _said: said_dir,
        };
        let capabilities = json!({
            "capabilities": { "alwaysMatch": { "tauri:options": { "application": app.program() } } },
        });
        // The last thing that went wrong, which says why where no session opens.
        let mut wrong = String::from("nothing answered");
        let session = try_for(
            || match request(port, "POST", "/session", Some(&capabilities)) {
                Ok((_, answer)) => {
                    let session = answer["value"]["sessionId"].as_str().map(str::to_owned);
                    if session.is_none() {
                        wrong = answer.to_string();
                    }
                    session
                }
                Err(error) => {
                    wrong = error;
                    None
                }
            },
        );
        let Some(session) = session else {
            let said = std::fs::read(&said_file).unwrap_or_default();
            let said = String::from_utf8_lossy(&said);
            let last: Vec<&str> = said.lines().rev().take(30).collect();
            panic!(
                "the driver opened no session with the app: {wrong}\nthe drivers said last:\n{}\nthe app's log holds:\n{:?}",
                last.join("\n"),
                app.log_lines()
            );
        };
        started.session = session;
        started
    }

    /// Sends the driver a command of the session, and gives its value.
    fn send(&self, method: &str, path: &str, body: Option<&Value>) -> Result<Value, String> {
        let path = format!("/session/{}{path}", self.session);
        let (status, answer) = request(self.port, method, &path, body)?;
        if status == 200 {
            Ok(answer["value"].clone())
        } else {
            Err(answer["value"].to_string())
        }
    }

    /// The title of each window on the display that the app's window is on, as the system
    /// holds it, once the system holds one.
    ///
    /// # Panics
    ///
    /// Panics where the system holds none within the bound.
    #[cfg(target_os = "linux")]
    #[must_use]
    pub fn window_titles(&self) -> Vec<String> {
        wait_for("the system holds the window's title", || {
            let titles = self.display.window_titles();
            (!titles.is_empty()).then_some(titles)
        })
    }

    /// The themes that the app's window gives the window manager for its frame, from now on, once the
    /// first is read.
    ///
    /// # Panics
    ///
    /// Panics where the display holds no window, or the first theme isn't read, within the bound.
    #[cfg(target_os = "linux")]
    #[must_use]
    pub fn window_themes(&self) -> WindowThemes {
        let themes = self.display.window_themes();
        wait_for("the window's theme is read", || {
            (!themes.seen().is_empty()).then_some(())
        });
        themes
    }

    /// Chooses the file, or the place, at `path` in the system's file picker, or its save panel, which
    /// opens over the app's window.
    ///
    /// # Panics
    ///
    /// Panics where no picker opens within the bound, or it stays.
    #[cfg(target_os = "linux")]
    pub fn picks(&self, path: &Path) {
        self.display.picks(path);
    }

    /// The red, the green and the blue of the point of the app's display that is `x` from its left
    /// and `y` from its top, as it shows now.
    ///
    /// # Panics
    ///
    /// Panics where the display's server doesn't say what it shows.
    #[cfg(target_os = "linux")]
    #[must_use]
    pub fn color_at(&self, x: u32, y: u32) -> [u8; 3] {
        self.display.color_at(x, y)
    }

    /// How many windows the app has open.
    ///
    /// # Panics
    ///
    /// Panics where the driver gives no list of them.
    #[must_use]
    pub fn windows(&self) -> usize {
        let handles = self
            .send("GET", "/window/handles", None)
            .expect("the app has windows");
        handles.as_array().expect("the windows are a list").len()
    }

    /// Asks the system for a window of `width` by `height`.
    ///
    /// # Panics
    ///
    /// Panics where the driver refuses.
    pub fn resize(&self, width: u32, height: u32) {
        self.send(
            "POST",
            "/window/rect",
            Some(&json!({ "width": width, "height": height })),
        )
        .expect("the window takes a size");
    }

    /// Writes a photograph of the window's page into the file at `into`, in the Portable Network
    /// Graphics (PNG), once the page has drawn a frame.
    ///
    /// # Panics
    ///
    /// Panics where the driver refuses, and where the file can't be written.
    pub fn photograph(&self, into: &Path) {
        self.wait_for_a_frame();
        let taken = self
            .send("GET", "/screenshot", None)
            .expect("the driver takes a photograph");
        let bytes = STANDARD
            .decode(taken.as_str().unwrap_or_default())
            .expect("the photograph is in base64");
        std::fs::write(into, bytes).expect("the photograph is written");
    }

    /// The size of the page that the window draws, in the page's own pixels, as
    /// `[width, height]`.
    ///
    /// # Panics
    ///
    /// Panics as [`Driver::run`] does.
    #[must_use]
    pub fn inner_size(&self) -> Value {
        self.run("return [window.innerWidth, window.innerHeight]")
    }

    /// Runs `script` in the window's page, and gives what it returns.
    ///
    /// # Panics
    ///
    /// Panics where the script throws.
    #[must_use]
    pub fn run(&self, script: &str) -> Value {
        self.send(
            "POST",
            "/execute/sync",
            Some(&json!({ "script": script, "args": [] })),
        )
        .unwrap_or_else(|error| panic!("the script runs: {error}"))
    }

    /// Runs `script` in the window's page, and gives what the script hands to `done`, the
    /// function that it is given as its last argument.
    ///
    /// # Panics
    ///
    /// Panics where the script throws, or never calls `done`.
    #[must_use]
    pub fn run_until_done(&self, script: &str) -> Value {
        let script = format!("const done = arguments[arguments.length - 1];\n{script}");
        self.send(
            "POST",
            "/execute/async",
            Some(&json!({ "script": script, "args": [] })),
        )
        .unwrap_or_else(|error| panic!("the script runs: {error}"))
    }

    /// Waits until `holds`, an expression of JavaScript, is `true` in the window's page.
    ///
    /// # Panics
    ///
    /// Panics where it isn't within the bound, and where the expression throws.
    pub fn wait_until(&self, holds: &str) {
        let script = format!("return ({holds}) === true;");
        wait_for(holds, || (self.run(&script) == json!(true)).then_some(()));
    }

    /// Waits until the window's page has drawn a frame since the call, with which a webview takes the
    /// focus from an element that can hold it no more.
    ///
    /// # Panics
    ///
    /// Panics where the page draws none within the bound.
    pub fn wait_for_a_frame(&self) {
        drop(self.run(
            "window.frameDrawn = false;
             requestAnimationFrame(() => requestAnimationFrame(() => { window.frameDrawn = true; }));",
        ));
        self.wait_until("window.frameDrawn");
    }

    /// Waits until `holds`, an expression of JavaScript, is `true` in the window's page, also once
    /// the page has drawn a frame since, and gives the words of the element that has focus then, and
    /// whether it says that it takes no press, as `[words, aria-disabled]`. The page reads it all at
    /// once, so that a time that the page counts, such as a wait of 6 seconds, ends in no part of it.
    ///
    /// # Panics
    ///
    /// Panics where it isn't within the bound, and where the expression throws.
    #[must_use]
    pub fn focused_once(&self, holds: &str) -> Value {
        // The page reads in the frame's own callback, and keeps what it read until it is asked for,
        // so that each script of the driver's ends at once, and what the page waits for is waited for
        // here, within the tests' bound.
        let script = format!(
            "const holds = () => ({holds}) === true;
             if (window.focusRead === undefined && holds()) {{
               window.focusRead = null;
               requestAnimationFrame(() => requestAnimationFrame(() => {{
                 const focused = document.activeElement;
                 window.focusRead = holds() ? [focused.textContent, focused.ariaDisabled] : undefined;
               }}));
             }}
             const read = window.focusRead ?? null;
             if (read !== null) delete window.focusRead;
             return read;",
        );
        wait_for(holds, || {
            let read = self.run(&script);
            (!read.is_null()).then_some(read)
        })
    }

    /// Sends the shell `command` with `input`, a value of JavaScript, from the window's page, as
    /// the window's code would, and gives `["ok", answer]`, or `["refused", what came back]`.
    ///
    /// # Panics
    ///
    /// Panics where the script throws.
    #[must_use]
    pub fn invoke(&self, command: &str, input: &str) -> Value {
        self.run_until_done(&format!(
            "window.__TAURI_INTERNALS__.invoke('{command}', {input}).then(
               (answer) => done(['ok', answer]),
               (refusal) => done(['refused', String(refusal)]));",
        ))
    }

    /// Sends the shell `command`, which takes no input and ends the app, from the window's page, as
    /// the window's code would, and waits for no answer of the shell's. The app may end before the
    /// driver has the script's end, so what the driver answers says nothing, and is left.
    pub fn send_command_to_the_end(&self, command: &str) {
        let script = format!("window.__TAURI_INTERNALS__.invoke('{command}', {{}});");
        let body = json!({ "script": script, "args": [] });
        drop(self.send("POST", "/execute/sync", Some(&body)));
    }

    /// Sends the driver `presses`, each a key of the WebDriver protocol that goes down or up.
    fn send_presses(&self, presses: &[Value]) {
        self.send(
            "POST",
            "/actions",
            Some(&json!({ "actions": [{ "type": "key", "id": "keyboard", "actions": presses }] })),
        )
        .expect("the keys take a press");
    }

    /// Presses and lets go each key that types a character of `text`, one after the other, as a
    /// person would on the keyboard.
    ///
    /// # Panics
    ///
    /// Panics where the driver refuses.
    pub fn type_keys(&self, text: &str) {
        let presses: Vec<Value> = text.chars().flat_map(press_of).collect();
        self.send_presses(&presses);
    }

    /// Presses `key` and lets it go, as a person would on the keyboard.
    ///
    /// # Panics
    ///
    /// Panics where the driver refuses.
    pub fn press(&self, key: Key) {
        self.send_presses(&press_of(key.code()));
    }

    /// Presses `key`, a key of the WebDriver protocol such as `=`, with Ctrl held, as a person
    /// would on the keyboard.
    ///
    /// # Panics
    ///
    /// Panics where the driver refuses.
    pub fn press_with_ctrl(&self, key: &str) {
        /// The WebDriver protocol's Ctrl.
        const CTRL: &str = "\u{E009}";
        self.send_presses(&[
            json!({ "type": "keyDown", "value": CTRL }),
            json!({ "type": "keyDown", "value": key }),
            json!({ "type": "keyUp", "value": key }),
            json!({ "type": "keyUp", "value": CTRL }),
        ]);
    }

    /// Presses the pointer's button over the middle of the element that the CSS selector `selector`
    /// finds, and lets it go, as a person would with a mouse: whatever stands there takes the click.
    ///
    /// # Panics
    ///
    /// Panics where the page holds no such element, and where the driver refuses.
    pub fn click(&self, selector: &str) {
        let middle = self.run(&format!(
            "const box = document.querySelector(\"{selector}\").getBoundingClientRect();
             return [Math.round(box.x + box.width / 2), Math.round(box.y + box.height / 2)];"
        ));
        let actions = json!([
            { "type": "pointerMove", "duration": 0, "x": middle[0], "y": middle[1], "origin": "viewport" },
            { "type": "pointerDown", "button": 0 },
            { "type": "pointerUp", "button": 0 },
        ]);
        let pointer = json!({ "type": "pointer", "id": "mouse", "actions": actions });
        self.send("POST", "/actions", Some(&json!({ "actions": [pointer] })))
            .expect("the pointer takes a press");
    }

    /// Presses the link that reads `words`: an element `a`, or one whose role is `link`.
    ///
    /// # Panics
    ///
    /// Panics where the window shows no such link within the bound, and where the driver answers
    /// its click with a failure.
    pub fn press_link(&self, words: &str) {
        self.press_what_reads("self::a or @role='link'", words);
    }

    /// Presses the button that reads `words`, and panics as [`Self::press_link`] does.
    pub fn press_button(&self, words: &str) {
        self.press_what_reads("self::button", words);
    }

    /// Presses the element that reads `words`, of those of which the condition `kind` of XPath holds.
    fn press_what_reads(&self, kind: &str, words: &str) {
        let xpath = format!("//*[{kind}][normalize-space()='{words}']");
        let body = json!({ "using": "xpath", "value": xpath });
        let element = wait_for(&format!("the window shows what reads {words}"), || {
            let found = self.send("POST", "/element", Some(&body)).ok()?;
            let id = found.as_object()?.values().next()?.as_str();
            id.map(str::to_owned)
        });
        let click = format!("/element/{element}/click");
        self.send("POST", &click, Some(&json!({})))
            .expect("the element takes a press");
    }
}

impl Drop for Driver {
    fn drop(&mut self) {
        // The session's end closes the app. A session that is gone, as after the app restarted
        // itself, needs no end, and the driver's own end takes what it started with it.
        drop(self.send("DELETE", "", None));
        end_with_what_it_started(&mut self.driver);
    }
}
