//! The zoom of the window: the steps through which the command `zoom` takes it, as the window's
//! keys ask (SHELL-077, SHELL-078), and the setting of the window's zoom to the one that the shell
//! holds, at each step and as the window asks for what the person chose (SHELL-079, ADR-0051).

use std::sync::Arc;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, Runtime, Webview};
use tokio::sync::oneshot;

use super::device_store::DeviceStore;
use super::failure::FailureKind;
use super::log::Log;

/// The zooms of the window, in percent, from the smallest: Chromium's preset zooms from 50% to
/// 200%, with its two thirds as 67 (ADR-0051).
const ZOOMS: [u16; 11] = [50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200];

/// The zoom at which the page is as large as the webview draws it by itself.
const ACTUAL: u16 = 100;

/// A zoom of the window, one of [`ZOOMS`], which the command `zoom` answers in percent.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Zoom(u16);

impl Default for Zoom {
    fn default() -> Self {
        Self(ACTUAL)
    }
}

impl Zoom {
    /// The zoom of `percent`, where it is one of [`ZOOMS`].
    pub fn of(percent: u64) -> Option<Self> {
        ZOOMS
            .into_iter()
            .find(|zoom| u64::from(*zoom) == percent)
            .map(Self)
    }

    /// The zoom in percent.
    pub const fn percent(self) -> u16 {
        self.0
    }

    /// The zoom that `step` takes this one to: the next of [`ZOOMS`] for `in`, the one before for
    /// `out`, which is this one where there is none, and 100% for `reset`.
    #[must_use]
    pub fn stepped(self, step: ZoomStep) -> Self {
        match step {
            ZoomStep::In => ZOOMS
                .into_iter()
                .find(|zoom| *zoom > self.0)
                .map_or(self, Self),
            ZoomStep::Out => ZOOMS
                .into_iter()
                .rev()
                .find(|zoom| *zoom < self.0)
                .map_or(self, Self),
            ZoomStep::Reset => Self::default(),
        }
    }

    /// The zoom as the factor that the webview takes, such as 1.25 for 125%.
    fn factor(self) -> f64 {
        f64::from(self.0) / f64::from(ACTUAL)
    }
}

/// A step of the zoom, as the command `zoom` takes it (SEC-09): the text `in`, `out` or `reset`,
/// and nothing else, such as an object that names one of them.
#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(try_from = "String")]
pub enum ZoomStep {
    /// To the next zoom.
    In,
    /// To the zoom before.
    Out,
    /// Back to 100%.
    Reset,
}

impl TryFrom<String> for ZoomStep {
    type Error = &'static str;

    fn try_from(text: String) -> Result<Self, Self::Error> {
        match text.as_str() {
            "in" => Ok(Self::In),
            "out" => Ok(Self::Out),
            "reset" => Ok(Self::Reset),
            _ => Err("a step is `in`, `out` or `reset`"),
        }
    }
}

/// Why the window's zoom wasn't set.
#[derive(Debug, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ZoomFailure {
    /// The main thread took no ask, or the window's webview took no zoom.
    Unshown,
}

/// What completes once the main thread has set the zoom of a webview, with whether it did.
pub struct Showing(Option<oneshot::Receiver<tauri::Result<()>>>);

impl Showing {
    /// Asks the main thread to set the zoom of `webview` to `zoom`, after each zoom that it was
    /// asked to set before, which is the order of the asks where they are made under the device
    /// store's lock.
    pub fn of<R: Runtime>(webview: &Webview<R>, zoom: Zoom) -> Self {
        let (done, shown) = oneshot::channel();
        let target = webview.clone();
        let asked = webview.run_on_main_thread(move || {
            // The answer has nowhere to go only where the command that waits for it was dropped.
            let _unheard = done.send(target.set_zoom(zoom.factor()));
        });
        Self(asked.is_ok().then_some(shown))
    }

    /// Completes once the main thread has set the zoom.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the main thread took no ask, or the webview took
    /// no zoom.
    pub async fn shown(self) -> Result<(), FailureKind> {
        match self.0 {
            Some(shown) => match shown.await {
                Ok(Ok(())) => Ok(()),
                Ok(Err(error)) => Err(FailureKind::of(&error)),
                Err(error) => Err(FailureKind::of(&error)),
            },
            None => Err(FailureKind::of(&ZoomFailure::Unshown)),
        }
    }
}

/// Takes the zoom of the window that asks by `step`, keeps it in the device store, and gives it
/// in percent, once the main thread has set the window's zoom to it (SHELL-078).
///
/// # Errors
///
/// Fails where the main thread took no ask, or the window's webview took no zoom.
#[tauri::command]
pub async fn zoom<R: Runtime>(
    app: AppHandle<R>,
    webview: Webview<R>,
    step: ZoomStep,
) -> Result<u16, ZoomFailure> {
    let log = Arc::clone(app.state::<Arc<Log>>().inner());
    let store = Arc::clone(app.state::<Arc<DeviceStore>>().inner());
    let (zoom, showing) = store
        .step_zoom(&log, step, |zoom| Showing::of(&webview, zoom))
        .await;
    showing.shown().await.map_err(|_| ZoomFailure::Unshown)?;
    Ok(zoom.percent())
}
