//! The commands that a shell test sends the shell as the window's code would: the request of a
//! command, from the address of the window's own page, and its answer.

use std::thread;

use serde_json::{Value, json};
use tauri::WebviewWindow;
use tauri::ipc::{CallbackFn, InvokeBody, InvokeResponseBody};
use tauri::test::{INVOKE_KEY, MockRuntime, get_ipc_response};
use tauri::webview::InvokeRequest;

use super::app::joined;

/// The address that the window's own page has on this system, which is where Tauri takes a
/// command from as the window's.
const WINDOW_ADDRESS: &str = if cfg!(windows) {
    "http://tauri.localhost"
} else {
    "tauri://localhost"
};

/// Sends the shell the command `name`, such as `plugin:shell|send`, from `window`, as the window's
/// code would, and gives its answer, or its failure: a test that waits for the answer on a thread
/// of its own sends it so, since the app itself stays on the test's thread.
///
/// # Panics
///
/// Panics where the shell doesn't answer within the bound, and where its answer is no JSON.
pub fn command_in(
    window: &WebviewWindow<MockRuntime>,
    name: &str,
    input: Value,
) -> Result<Value, Value> {
    answer_of_command_in(window, name, input)
        .map(|answer| answer.deserialize::<Value>().expect("an answer is JSON"))
}

/// Sends the shell the command `name` from `window`, as [`command_in`] does, and gives its answer
/// as Tauri gives it, JSON or bytes, or its failure.
///
/// # Panics
///
/// Panics where the shell doesn't answer within the bound.
pub fn answer_of_command_in(
    window: &WebviewWindow<MockRuntime>,
    name: &str,
    input: Value,
) -> Result<InvokeResponseBody, Value> {
    let request = InvokeRequest {
        cmd: name.to_owned(),
        callback: CallbackFn(0),
        error: CallbackFn(1),
        url: WINDOW_ADDRESS.parse().expect("an address"),
        body: InvokeBody::Json(input),
        headers: Default::default(),
        invoke_key: INVOKE_KEY.to_string(),
    };
    // Tauri gives the answer once the shell has given it, so a thread of its own waits for it.
    let window = window.clone();
    let answered = thread::spawn(move || get_ipc_response(&window, request));
    joined(&format!("the shell answers `{name}`"), answered)
}

/// Sends the shell `request`, a request of an operation, from `window`, as [`command_in`] does.
pub fn send_in(window: &WebviewWindow<MockRuntime>, request: Value) -> Result<Value, Value> {
    command_in(window, "plugin:shell|send", json!({ "request": request }))
}
