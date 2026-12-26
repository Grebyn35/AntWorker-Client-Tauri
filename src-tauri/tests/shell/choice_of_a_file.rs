//! The choice of a file in the system's file picker (SHELL-111).

use std::collections::BTreeSet;
use std::path::PathBuf;

use serde_json::{Value, json};

use crate::support::{Started, file, started};

/// The copy of the contract, as the build read it.
const COPY: &str = include_str!(concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../contract/openapi.json"
));

/// What the shell answers the window that asks it to open the file picker, under the words `Files`.
fn asked(started: &Started) -> Result<Value, Value> {
    started.command("choose_file", json!({ "words": "Files" }))
}

#[test]
fn shell_111_the_window_gets_the_number_the_name_and_the_size_of_the_file_and_nothing_of_where_it_is()
 {
    let started = started();
    for (number, (name, bytes)) in [
        ("report.pdf", b"twelve bytes".as_slice()),
        ("empty.txt", b""),
    ]
    .into_iter()
    .enumerate()
    {
        started.device.will_choose(file(&started, name, bytes));

        let chosen = asked(&started);

        assert_eq!(
            chosen,
            Ok(json!({ "file": number + 1, "name": name, "size": bytes.len() }))
        );
    }
}

/// The extensions of a file of the media type `media`.
///
/// # Panics
///
/// Panics where the copy documents a media type that this names none of.
fn extensions_of(media: &str) -> &'static [&'static str] {
    match media {
        "application/pdf" => &["pdf"],
        "application/vnd.openxmlformats-officedocument.presentationml.presentation" => &["pptx"],
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" => &["xlsx"],
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document" => &["docx"],
        "image/gif" => &["gif"],
        "image/jpeg" => &["jpg", "jpeg"],
        "image/png" => &["png"],
        "image/webp" => &["webp"],
        "text/csv" => &["csv"],
        "text/markdown" => &["md"],
        "text/plain" => &["txt"],
        _ => panic!("no extension of {media}"),
    }
}

#[test]
fn shell_111_the_picker_offers_the_kinds_of_file_that_the_copy_documents_under_the_windows_words() {
    let started = started();
    let copy: Value = serde_json::from_str(COPY).expect("the copy is JSON");
    let documented: BTreeSet<&str> =
        copy["paths"]["/v1/workspaces/{workspace_id}/files/{file_id}/content"]["get"]["responses"]
            ["200"]["content"]
            .as_object()
            .expect("the copy documents a body of 200")
            .keys()
            .map(String::as_str)
            .collect();

    let input = json!({ "words": "What the API takes" });
    assert_eq!(started.command("choose_file", input), Ok(Value::Null));

    let extensions: Vec<&str> = documented
        .iter()
        .flat_map(|media| extensions_of(media))
        .copied()
        .collect();
    let offered = [("What the API takes".to_owned(), extensions)];
    assert_eq!(started.device.offered(), offered);
}

#[test]
fn shell_111_a_file_that_cant_be_read_fails_as_unreadable_with_a_line_that_holds_no_path() {
    let started = started();
    let gone = PathBuf::from("/nowhere/secret plans.pdf");
    let directory = file(&started, "beside.txt", b"")
        .parent()
        .expect("a file is in a directory")
        .to_owned();
    for path in [gone, directory] {
        started.device.will_choose(path);

        assert_eq!(asked(&started), Err(json!("unreadable")));
    }

    let lines = started.wait_for_lines("file.unreadable", 2);
    assert_eq!(lines[0]["level"], "error");
    assert_eq!(lines[0]["kind"], "NotFound");
    assert!(!started.log_text().contains("secret plans"));
}

#[cfg(unix)]
#[test]
fn shell_111_a_named_pipe_is_no_file_and_isnt_waited_for() {
    let started = started();
    let pipe = started.device.of_the_test("pipe.pdf");
    let made = std::process::Command::new("mkfifo").arg(&pipe).status();
    assert!(made.expect("mkfifo runs").success());
    started.device.will_choose(pipe);

    assert_eq!(asked(&started), Err(json!("unreadable")));

    assert_eq!(
        started.wait_for_line("file.unreadable")["kind"],
        "InvalidInput"
    );
}
