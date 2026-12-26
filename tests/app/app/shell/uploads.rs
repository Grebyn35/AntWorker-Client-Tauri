//! The upload of a file that a person chooses in the system's own file picker, on Linux, whose
//! display is the tests' own to type on.

use app_support::{App, file, uploading};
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

    window.driver.wait_until(
        "document.querySelectorAll(\"[aria-label='Files'] [role=row] button\").length === 1",
    );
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
