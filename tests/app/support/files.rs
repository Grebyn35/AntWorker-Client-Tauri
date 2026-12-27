//! A page of files, whichever area's, in the window of an app that a driver drives, over a stand-in
//! for its API: its rows, the upload of a file from it, and the download of one.

#[cfg(target_os = "linux")]
use test_support::Reply;

#[cfg(target_os = "linux")]
use crate::app::wait_for;
use crate::sign_in::SignIn;

/// Waits until the page of files that shows in `window`, whose table is named `table`, shows `count`
/// rows, or, where that is 0, what stands there where there is no file.
pub fn rows_shown(window: &SignIn, table: &str, count: usize) {
    window.driver.wait_until(&if count == 0 {
        "document.querySelector('.empty-state') !== null".to_owned()
    } else {
        // The table of the still bars, such as `Files, loading`, has another name.
        format!(
            "document.querySelectorAll(\"[aria-label='{table}'] [role=row]\").length === {}",
            count + 1
        )
    });
}

/// The page of files that `window` shows, with the dialog that uploads a file open.
///
/// # Panics
///
/// Panics where the dialog doesn't show within the bound.
#[must_use]
pub fn upload_dialog_shown(window: SignIn) -> SignIn {
    window.driver.click("main header button");
    window
        .driver
        .wait_until("document.querySelector('[role=dialog]') !== null");
    window
}

/// The dialog that uploads a file, as [`upload_dialog_shown`] shows it, once the person chose the
/// file `budget.xlsx`, of the bytes `bytes`, in the system's file picker, with the directory that
/// holds the file until it is dropped.
///
/// # Panics
///
/// Panics as [`upload_dialog_shown`] does, where no picker opens, and where the dialog doesn't show
/// the file within the bound.
#[cfg(target_os = "linux")]
#[must_use]
pub fn file_chosen(window: SignIn, bytes: &[u8]) -> (SignIn, tempfile::TempDir) {
    let window = upload_dialog_shown(window);
    let directory = tempfile::tempdir().expect("the system gives a temporary directory");
    let path = directory.path().join("budget.xlsx");
    std::fs::write(&path, bytes).expect("the file is written");
    window.driver.click("[role=dialog] button");
    window.driver.display().picks(&path);
    window
        .driver
        .wait_until("document.querySelector('[role=dialog]').textContent.includes('budget.xlsx')");
    (window, directory)
}

/// The page of files that `window` shows, once the person uploaded `budget.xlsx`, as [`file_chosen`]
/// has them choose it, for everyone who has its link, whose upload, by the operation `upload`, the API
/// answers with `reply`, and the API has its bytes.
///
/// # Panics
///
/// Panics as [`file_chosen`] does, and where the API gets no upload within the bound.
#[cfg(target_os = "linux")]
#[must_use]
pub fn uploading(window: SignIn, upload: &str, bytes: &[u8], reply: Reply) -> SignIn {
    let (window, _directory) = file_chosen(window, bytes);
    window.api.reply(upload, reply);
    window
        .driver
        .click("[role=dialog] label:has(input[value=public])");
    window
        .driver
        .click("[role=dialog] .modal__footer button:last-child");
    wait_for("the API has the file", || {
        window
            .api
            .requests()
            .iter()
            .any(|sent| sent.method == "POST" && sent.path.ends_with("/files"))
            .then_some(())
    });
    window
}

/// The page of files that `window` shows, once the person asked for the download of its first file, by
/// the operation `content`, which the API answers with `reply`, into the place `name` of the folder
/// `Downloads`, which they chose in the system's save panel, in a directory of the test's own, and that
/// directory, which goes once this is dropped.
///
/// # Panics
///
/// Panics where no panel opens, or it stays.
#[cfg(target_os = "linux")]
#[must_use]
pub fn downloading(
    window: SignIn,
    content: &str,
    name: &str,
    reply: Reply,
) -> (SignIn, tempfile::TempDir) {
    window.api.reply(content, reply);
    let folder = tempfile::tempdir().expect("the system gives a temporary directory");
    let downloads = folder.path().join("Downloads");
    std::fs::create_dir(&downloads).expect("the folder is made");
    window.driver.click("[aria-label^='Download ']");
    window.driver.display().picks(&downloads.join(name));
    (window, folder)
}
