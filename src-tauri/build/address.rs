//! Whether a build may send to an API's address, which `build.rs` asks of the address that the
//! build's settings name.

use url::{Host, Url};

/// Fails, with why, where a build may not send to `address`, which `url`, the parser of the
/// app's own `Url`, read: where its scheme is not `https`, but for `http` on a loopback address
/// where `debug`, which `build.rs` gives a build of Cargo's profile `debug`. A loopback address
/// is the host `localhost`, or a loopback IP address, such as `127.0.0.2` or `[::1]`, as the
/// sender reads one, to which it goes through no proxy.
pub fn check(address: &Url, debug: bool) -> Result<(), String> {
    let loopback = match address.host() {
        Some(Host::Domain(name)) => name == "localhost",
        Some(Host::Ipv4(ip)) => ip.is_loopback(),
        Some(Host::Ipv6(ip)) => ip.is_loopback(),
        None => false,
    };
    match address.scheme() {
        "https" => Ok(()),
        "http" if debug && loopback => Ok(()),
        _ => Err(format!(
            "the API's address `{address}` is no `https://` address, which a build needs, but a build of Cargo's profile `debug`, which may name `http://` on a loopback address"
        )),
    }
}
