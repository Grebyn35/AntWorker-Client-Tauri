//! The upload of a file that a person chooses in the system's own file picker, and the download of one
//! into the place that they choose in its save panel, on Linux, whose display is the tests' own to type
//! on.

use app_support::{App, downloading, file, uploading};
use test_support::Reply;

#[test]
fn shell_111_the_systems_file_picker_opens_over_the_window_and_the_file_that_it_gives_goes_to_the_api()
 {
    let uploaded = file(9, "budget.xlsx", 12, "public");

    let window = uploading(
        App::built(),
        Vec::new,
        b"twelve bytes",
        Reply::json(201, &uploaded),
    );

    window
        .driver
        .wait_until("document.querySelector(\"[aria-label='Download budget.xlsx']\") !== null");
    let sent: Vec<_> = window
        .api
        .requests()
        .into_iter()
        .filter(|sent| sent.method == "POST" && sent.path.ends_with("/files"))
        .collect();
    assert_eq!(sent.len(), 1);
    assert_eq!(sent[0].body, b"twelve bytes");
    assert_eq!(
        sent[0].header("content-disposition"),
        Some("attachment; filename*=UTF-8''budget.xlsx")
    );
    assert_eq!(
        sent[0].query,
        [("visibility".to_owned(), "public".to_owned())]
    );
}

#[test]
fn shell_124_the_systems_save_panel_opens_over_the_window_and_the_file_is_saved_where_it_says() {
    let whole = Reply::bytes(200, "application/pdf", b"twelve bytes".to_vec());

    let (window, folder) = downloading(App::built(), "saved.pdf", whole);

    window
        .driver
        .wait_until("document.body.textContent.includes('saved.pdf saved')");
    let saved =
        std::fs::read(folder.path().join("Downloads/saved.pdf")).expect("the file is saved");
    assert_eq!(saved, b"twelve bytes");
}
