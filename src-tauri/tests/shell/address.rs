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
