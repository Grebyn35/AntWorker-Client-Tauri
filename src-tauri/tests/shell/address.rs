//! The build's check of the API's address that the build's settings name, which
//! `src-tauri/build.rs` runs (SHELL-020).

#[path = "../../build/address.rs"]
mod checked;

use url::Url;

#[test]
fn shell_020_a_build_names_https_or_in_the_profile_debug_http_on_a_loopback_address() {
    let cases = [
        ("https://api.example", false, true),
        ("HTTPS://API.EXAMPLE:8443/v1", false, true),
        ("http://127.0.0.1:8080", true, true),
        ("http://127.0.0.1:8080", false, false),
        ("http://127.0.0.2", true, true),
        ("http://127.1:8080", true, true),
        ("http://[::1]:8080", true, true),
        ("HTTP://LOCALHOST:8080/", true, true),
        ("http://127.0.0.1:8080@other.example/", true, false),
        ("http://localhost:8080@other.example", true, false),
        ("http://localhost.:8080", true, false),
        ("http://localhost.example", true, false),
        ("http://localhostx:8080", true, false),
        ("http://10.0.0.1:8080", true, false),
        ("ftp://127.0.0.1", true, false),
        ("data:,api", true, false),
    ];
    let taken: Vec<(&str, bool, bool)> = cases
        .iter()
        .map(|(address, debug, _)| {
            let parsed = Url::parse(address).expect("the address is read");
            (*address, *debug, checked::check(&parsed, *debug).is_ok())
        })
        .collect();

    assert_eq!(taken, cases);
}

#[test]
fn shell_020_a_build_reads_the_address_of_its_settings_with_their_patch_and_its_profile() {
    let https = r#"{ "plugins": { "shell": { "api": "https://api.example" } } }"#;
    let loopback =
        r#"{ "identifier": "a", "plugins": { "shell": { "api": "http://127.0.0.1:8080" } } }"#;
    let to_https = r#"{ "plugins": { "shell": { "api": "https://api.example" } } }"#;
    let to_other = r#"{ "plugins": { "shell": { "api": "http://10.0.0.1:8080" } } }"#;
    let removed = r#"{ "plugins": { "shell": { "api": null } } }"#;
    let none = r#"{ "plugins": { "shell": {} } }"#;
    let cases = [
        (https, None, "release", true),
        (loopback, None, "debug", true),
        (loopback, None, "release", false),
        (loopback, Some(to_https), "release", true),
        (loopback, Some(r#"{ "identifier": "b" }"#), "debug", true),
        (loopback, Some(to_other), "debug", false),
        (https, Some(removed), "release", false),
        (https, Some(r#""https://api.example""#), "release", false),
        (none, None, "debug", false),
        (none, Some(to_https), "release", true),
        (
            r#"{ "plugins": { "shell": { "api": "not an address" } } }"#,
            None,
            "debug",
            false,
        ),
        (
            r#"{ "plugins": { "shell": { "api": 8080 } } }"#,
            None,
            "debug",
            false,
        ),
        ("{", None, "debug", false),
        (https, Some("{"), "release", false),
    ];
    let taken: Vec<(&str, Option<&str>, &str, bool)> = cases
        .iter()
        .map(|(settings, patch, profile, _)| {
            let taken = checked::check_settings(settings, *patch, profile).is_ok();
            (*settings, *patch, *profile, taken)
        })
        .collect();

    assert_eq!(taken, cases);
}
