//! The pictures that the window asks the shell for by their paths (SHELL-086), and the answers
//! that the shell reads as a picture, as a refusal, or as no answer that the copy documents
//! (SHELL-087), some of which the copy doesn't document, as TEST-04 lets a test of such an answer
//! give.

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::{
    AVATAR, AVATAR_ID, AVATAR_PATH, Started, WORKSPACE_PICTURE, picture, picture_at, picture_of,
    refusal, refused, started,
};

/// The copy of the contract, as the build read it.
const COPY: &str = include_str!(concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../contract/openapi.json"
));

/// A workspace picture's ID.
const PICTURE_ID: &str = "1d2e3f4a-5b6c-4d7e-8f9a-0b1c2d3e4f5a";

/// The media types that the copy documents for the answer of 200 of `operation`.
fn documented_kinds(operation: &str) -> Vec<String> {
    let copy: Value = serde_json::from_str(COPY).expect("the copy is JSON");
    let (_, path) = operation.split_once(' ').expect("a method and a path");
    copy["paths"][path]["get"]["responses"]["200"]["content"]
        .as_object()
        .expect("the copy documents a body of 200")
        .keys()
        .cloned()
        .collect()
}

/// An app that has started, and the bytes of the picture with which the stand-in answers each
/// request of [`AVATAR`].
fn started_with_an_avatar() -> (Started, Vec<u8>) {
    let started = started();
    let png = picture_of("image/png");
    started
        .api
        .reply(AVATAR, Reply::bytes(200, "image/png", png.clone()));
    (started, png)
}

#[test]
fn shell_086_the_shell_asks_for_the_picture_of_a_path_and_gives_the_window_its_bytes() {
    let (started, png) = started_with_an_avatar();
    started.api.reply(
        WORKSPACE_PICTURE,
        Reply::bytes(200, "image/png", png.clone()),
    );

    let avatar = picture_at(&started, AVATAR_PATH);
    let workspace = picture_at(
        &started,
        &format!("/v1/public/workspace-pictures/{PICTURE_ID}"),
    );

    assert_eq!((avatar, workspace), (Ok(png.clone()), Ok(png)));
    let sent: Vec<(String, String)> = started
        .api
        .requests()
        .into_iter()
        .map(|request| (request.method, request.path))
        .collect();
    assert_eq!(
        sent,
        [
            ("GET".to_owned(), AVATAR_PATH.to_owned()),
            (
                "GET".to_owned(),
                format!("/v1/public/workspace-pictures/{PICTURE_ID}")
            ),
        ]
    );
}

#[test]
fn shell_086_the_shell_asks_for_the_picture_of_a_path_whose_uuid_is_in_capitals() {
    let (started, png) = started_with_an_avatar();
    let capitals = format!("/v1/public/avatars/{}", AVATAR_ID.to_uppercase());

    let ended = picture_at(&started, &capitals);

    assert_eq!(ended, Ok(png));
    // RFC 9562 reads a UUID's hexadecimal digits in either case.
    let sent: Vec<(String, String)> = started
        .api
        .requests()
        .into_iter()
        .map(|request| (request.method, request.path.to_lowercase()))
        .collect();
    assert_eq!(sent, [("GET".to_owned(), AVATAR_PATH.to_owned())]);
}

#[test]
fn shell_086_the_shell_sends_nothing_of_a_path_that_is_no_pictures() {
    let started = started();
    let hyphenless = AVATAR_ID.replace('-', "");
    let paths = [
        String::new(),
        "/v1/public/avatars/".to_owned(),
        format!("/v1/public/avatars/{AVATAR_ID}/"),
        format!("/v1/public/avatars/{AVATAR_ID}?size=2"),
        format!("/v1/public/avatars/{AVATAR_ID}#top"),
        format!("/v1/public/avatars/{hyphenless}"),
        format!("/v1/public/avatars/{{{AVATAR_ID}}}"),
        format!("/v1/public/avatars/urn:uuid:{AVATAR_ID}"),
        format!("/v1/public/avatars/%37{}", &AVATAR_ID[1..]),
        format!("/v1/public/avatars/../avatars/{AVATAR_ID}"),
        format!("/v1/public//avatars/{AVATAR_ID}"),
        format!("v1/public/avatars/{AVATAR_ID}"),
        format!("https://elsewhere.example/v1/public/avatars/{AVATAR_ID}"),
        format!("/v1/users/{AVATAR_ID}"),
        format!("/v1/public/user-files/{AVATAR_ID}"),
        format!("/v1/workspaces/{AVATAR_ID}"),
        format!("/v1/public/workspace-pictures/{AVATAR_ID}/picture"),
        format!("/V1/public/avatars/{AVATAR_ID}"),
    ];
    let mut inputs: Vec<Value> = paths.iter().map(|path| json!({ "path": path })).collect();
    inputs.extend([
        json!({}),
        json!({ "path": null }),
        json!({ "path": 7 }),
        json!({ "path": [AVATAR_PATH] }),
        json!({ "path": { "avatar_id": AVATAR_ID } }),
    ]);

    // Tauri refuses a command whose input its type doesn't read with a text of its own (ARCH-15).
    let ended: Vec<bool> = inputs
        .into_iter()
        .map(|input| matches!(picture(&started, input), Err(Value::String(_))))
        .collect();

    assert!(ended.iter().all(|failed| *failed), "{ended:?}");
    assert!(started.api.requests().is_empty());
}

#[test]
fn shell_087_an_answer_of_200_of_each_kind_that_the_copy_documents_is_the_picture() {
    let started = started();
    let mut kinds = Vec::new();
    let mut ended = Vec::new();

    for (operation, path) in [
        (AVATAR, AVATAR_PATH.to_owned()),
        (
            WORKSPACE_PICTURE,
            format!("/v1/public/workspace-pictures/{PICTURE_ID}"),
        ),
    ] {
        for media in documented_kinds(operation) {
            let bytes = picture_of(&media);
            started
                .api
                .reply(operation, Reply::bytes(200, &media, bytes.clone()));
            ended.push(picture_at(&started, &path) == Ok(bytes));
            kinds.push(media);
        }
    }

    assert_eq!(kinds.len(), 8, "{kinds:?}");
    assert!(ended.iter().all(|read| *read), "{kinds:?}: {ended:?}");
}

#[test]
fn shell_087_an_answer_of_200_of_a_gif_that_starts_with_gif87a_is_the_picture() {
    let started = started();
    let gif = [b"GIF87a".as_slice(), b"the rest of the picture"].concat();
    started
        .api
        .reply(AVATAR, Reply::bytes(200, "image/gif", gif.clone()));

    let ended = picture_at(&started, AVATAR_PATH);

    assert_eq!(ended, Ok(gif));
}

#[test]
fn shell_087_an_answer_of_200_whose_body_starts_as_no_picture_of_the_kind_that_it_names_is_undocumented()
 {
    let started = started();
    let png = picture_of("image/png");
    let replies = [
        Reply::bytes(200, "image/jpeg", png.clone()),
        Reply::bytes(200, "image/gif", png.clone()),
        Reply::bytes(
            200,
            "image/png",
            b"<svg xmlns='http://www.w3.org/2000/svg'/>".to_vec(),
        ),
        Reply::bytes(200, "image/png", Vec::new()),
        Reply::bytes(200, "image/webp", b"RIFF\x24\x00\x00\x00WAVEfmt ".to_vec()),
        Reply::bytes(200, "image/webp", b"RIFX\x24\x00\x00\x00WEBPVP8 ".to_vec()),
        Reply::bytes(200, "image/webp", b"RIFF\x24\x00\x00\x00WEB".to_vec()),
        Reply::undocumented(200, "image/svg+xml", png.clone()),
        Reply::undocumented(200, "text/html", png.clone()),
        Reply::undocumented(200, "application/octet-stream", png.clone()),
        Reply::undocumented(200, "image/png", png.clone()).header("Content-Type", "image/png"),
        Reply::undocumented(200, "image/png", png).without("Content-Type"),
    ];
    let count = replies.len();
    let mut ended = Vec::new();

    for reply in replies {
        started.api.reply(AVATAR, reply);
        ended.push(picture_at(&started, AVATAR_PATH));
    }

    assert_eq!(ended, vec![Err(json!({ "kind": "undocumented" })); count]);
}

#[test]
fn shell_087_an_answer_of_200_whose_etag_is_no_entity_tag_is_the_picture() {
    let started = started();
    let bytes = picture_of("image/png");
    started.api.reply(
        AVATAR,
        Reply::bytes(200, "image/png", bytes.clone()).header("ETag", "no entity tag"),
    );

    let ended = picture_at(&started, AVATAR_PATH);

    assert_eq!(ended, Ok(bytes));
}

#[test]
fn shell_087_an_answer_of_206_or_304_is_undocumented() {
    let started = started();
    let png = picture_of("image/png");
    let mut ended = Vec::new();

    for reply in [Reply::bytes(206, "image/png", png), Reply::empty(304)] {
        started.api.reply(AVATAR, reply);
        ended.push(picture_at(&started, AVATAR_PATH));
    }

    assert_eq!(ended, vec![Err(json!({ "kind": "undocumented" })); 2]);
}

#[test]
fn shell_087_a_refusal_of_a_picture_is_a_refusal() {
    let started = started();
    started.api.reply(AVATAR, refused(404, "files.not_found"));

    let ended = picture_at(&started, AVATAR_PATH).map(|_| Value::Null);

    assert_eq!(ended, refusal(404, "files.not_found", &json!({})));
}

#[test]
fn shell_087_an_answer_of_200_whose_body_is_longer_than_the_bound_is_undocumented() {
    let started = started();
    let mut ended = Vec::new();

    for length in [client::ANSWER_BOUND, client::ANSWER_BOUND + 1] {
        let mut png = picture_of("image/png");
        png.resize(length, 0);
        started
            .api
            .reply(AVATAR, Reply::bytes(200, "image/png", png.clone()));
        ended.push(picture_at(&started, AVATAR_PATH).map(|bytes| bytes == png));
    }

    assert_eq!(ended, [Ok(true), Err(json!({ "kind": "undocumented" }))]);
}
