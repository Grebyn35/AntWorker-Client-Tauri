//! What the build holds for the app that a shell test starts, with what the test changes of it.

use serde_json::{Value, json};
use tauri::test::MockRuntime;

/// What the build holds for the app, under the product's name `product`, where a test gives one, whose
/// settings name the API at `api`. Of the updater's settings, a test changes where updates are asked
/// for, `endpoint` or nowhere, the key `key` that they are checked against, and the plain HTTP that a
/// place on a loopback address answers with (TEST-03), and keeps the rest.
///
/// # Panics
///
/// Panics where the build's settings hold none of the updater.
pub fn context_of(
    product: Option<&str>,
    endpoint: Option<String>,
    key: &str,
    api: &str,
) -> tauri::Context<MockRuntime> {
    let mut context = client::context::<MockRuntime>();
    if let Some(product) = product {
        product.clone_into(&mut context.package_info_mut().name);
    }
    let plugins = &mut context.config_mut().plugins.0;
    let updater = plugins
        .get_mut("updater")
        .and_then(Value::as_object_mut)
        .expect("the build's settings hold the updater's");
    updater.insert("endpoints".into(), json!(Vec::from_iter(endpoint)));
    updater.insert("pubkey".into(), json!(key));
    updater.insert("dangerousInsecureTransportProtocol".into(), json!(true));
    plugins.insert("shell".into(), json!({ "api": api }));
    context
}
