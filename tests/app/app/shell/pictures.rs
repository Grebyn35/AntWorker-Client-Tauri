//! A picture that the shell gives the window, drawn in the window's page under the content
//! policy, tried from inside the page through a driver, on Linux and on Windows (ADR-0068).

use app_support::{App, Driver, api_port};
use serde_json::json;
use test_support::{Reply, StandInApi};

/// The operation of a person's avatar.
const AVATAR: &str = "GET /v1/public/avatars/{avatar_id}";

/// The path of an avatar, as an answer gives it in `avatar_url`.
const AVATAR_PATH: &str = "/v1/public/avatars/7b8c9d0e-1f2a-4b3c-8d4e-5f6a7b8c9d0e";

/// A picture of the Portable Network Graphics (PNG), 2 pixels wide and 3 high.
const PNG: [u8; 74] = [
    0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x00, 0x02, 0x00, 0x00, 0x00, 0x03, 0x08, 0x06, 0x00, 0x00, 0x00, 0xB9, 0xEA, 0xDE,
    0x81, 0x00, 0x00, 0x00, 0x11, 0x49, 0x44, 0x41, 0x54, 0x78, 0xDA, 0x63, 0xF8, 0xCF, 0xC0, 0xF0,
    0x1F, 0x84, 0x19, 0x30, 0x18, 0x00, 0xA1, 0x79, 0x0B, 0xF5, 0x30, 0x2B, 0x05, 0x19, 0x00, 0x00,
    0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82,
];

#[test]
fn shell_090_the_page_draws_the_bytes_of_a_picture_that_the_shell_gives_it_at_the_address_of_a_blob()
 {
    let api = StandInApi::start_on(api_port());
    api.reply(AVATAR, Reply::bytes(200, "image/png", PNG.to_vec()));
    let app = App::built();
    let driver = Driver::start(&app);

    let drawn = driver.run_until_done(&format!(
        "window.__TAURI_INTERNALS__.invoke('plugin:shell|picture', {{ path: '{AVATAR_PATH}' }})
           .then((bytes) => {{
             const image = new Image();
             image.src = URL.createObjectURL(new Blob([bytes]));
             return image.decode().then(
               () => [bytes instanceof ArrayBuffer, image.src.startsWith('blob:'), image.naturalWidth, image.naturalHeight],
               (why) => 'undrawn: ' + why.name,
             );
           }}, (why) => 'unanswered: ' + JSON.stringify(why))
           .then(done);",
    ));

    assert_eq!(drawn, json!([true, true, 2, 3]));
}

#[test]
fn shell_090_the_page_draws_no_picture_at_an_address_of_data() {
    let app = App::built();
    let driver = Driver::start(&app);

    let drawn = driver.run_until_done(
        "const image = new Image();
         image.onload = () => done('drawn');
         image.onerror = () => done('refused');
         image.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';",
    );

    assert_eq!(drawn, json!("refused"));
}
