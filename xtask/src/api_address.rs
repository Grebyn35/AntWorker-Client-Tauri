//! `api-address`, which sets the API that a product's installers reach (OPS-08): its address,
//! as `plugins.shell.api` of the settings of an installer's build.

use std::fs;
use std::path::Path;

use serde_json::Value;
use url::Url;

use crate::builds::{BUNDLE, read};
use crate::rename::with_text;

/// The key of the API's address in [`BUNDLE`], as [`with_text`] finds it.
const KEY: &str = "api";

/// Where the API's address stands in the build's settings, as a JSON Pointer.
const POINTER: &str = "/plugins/shell/api";

/// Reads the one argument of the task, and gives the address in the form in which the app reads
/// it, which `url`, the parser of the app's own `Url`, gives: as `https://api.acme.example/` for
/// `https://api.acme.example`.
///
/// The address holds no `"`, no `\`, no whitespace and no control character, `url` reads it,
/// and what `url` reads has the scheme `https`, no user name, no password, no query and no
/// fragment.
///
/// - `url` keeps a `"` that stands in a host, at which the settings' text would end, and reads
///   a `\` as a `/`.
/// - An installer's build fails on another scheme (`src-tauri/build.rs`).
/// - reqwest, with which the sender sends, gives a request the user name and the password of its
///   address as a header of its own, and the address is in the built app, which holds no
///   credential (SEC-14).
/// - The sender adds the query of a request to the query of the address (`url` in
///   `src-tauri/src/shell/sender/address.rs`), so that a query of the address would go with every
///   request, and a fragment names a part of a page, which an API's address has no use for.
///
/// # Errors
///
/// Fails, with the form that is asked, on other than one argument, and on one of another form.
pub fn address(arguments: &[String]) -> Result<Url, String> {
    let [text] = arguments else {
        return Err(
            "just api-address takes the address of the product's API, as in `just api-address https://api.acme.example`".to_owned(),
        );
    };
    let refused = |why: &str| {
        Err(format!(
            "`{text}` is no address of an API that the task takes: {why}. It takes an address over HTTPS, as https://api.acme.example, with no user name, no password, no query and no fragment."
        ))
    };
    if text.contains(|letter: char| {
        letter == '"' || letter == '\\' || letter.is_whitespace() || letter.is_control()
    }) {
        return refused("it holds a `\"`, a `\\`, a space or a control character");
    }
    let address = match Url::parse(text) {
        Ok(address) => address,
        Err(error) => return refused(&error.to_string()),
    };
    if address.scheme() != "https" {
        return refused("it is not https://");
    }
    if !address.username().is_empty() || address.password().is_some() {
        return refused("it holds a user name or a password");
    }
    if address.query().is_some() || address.fragment().is_some() {
        return refused("it holds a query or a fragment");
    }
    Ok(address)
}

/// `settings`, the text of [`BUNDLE`], with `address` as the text of [`KEY`].
///
/// # Errors
///
/// Fails where [`with_text`] does, and where the text that it gives is no JSON, or doesn't hold
/// `address` at [`POINTER`], as where the one [`KEY`] of `settings` stands elsewhere.
pub fn with_address(settings: &str, address: &Url) -> Result<String, String> {
    let written = with_text(BUNDLE, settings, KEY, address.as_str())?;
    let holds = serde_json::from_str::<Value>(&written)
        .map_err(|error| format!("{BUNDLE}: {error}"))?
        .pointer(POINTER)
        .and_then(Value::as_str)
        == Some(address.as_str());
    if holds {
        Ok(written)
    } else {
        Err(format!(
            "{BUNDLE} holds `\"{KEY}\": \"` elsewhere than at `plugins.shell.api`: nothing is changed."
        ))
    }
}

/// Sets the API that the installers of the product at `root` reach, as the one argument says
/// ([`address`]): it writes [`BUNDLE`] as [`with_address`] gives it.
///
/// # Errors
///
/// Fails, and changes no file, where [`address`] or [`with_address`] does, and where [`BUNDLE`]
/// can't be read. Fails, too, where [`BUNDLE`] can't be written.
pub fn run(root: &Path, arguments: &[String]) -> Result<(), String> {
    let address = address(arguments)?;
    let settings = with_address(&read(&root.join(BUNDLE))?, &address)?;
    fs::write(root.join(BUNDLE), settings).map_err(|error| format!("{BUNDLE}: {error}"))?;
    crate::output::print(&[format!(
        "The product's installers reach the API at {address}. A build that merges no other address into its settings, such as just dev's, reaches the address that src-tauri/tauri.conf.json names."
    )]);
    Ok(())
}

#[cfg(test)]
mod tests;
