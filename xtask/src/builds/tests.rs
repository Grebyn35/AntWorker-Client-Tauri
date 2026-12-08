use super::*;

/// The value that the settings that follow each `--config` give `bundle.createUpdaterArtifacts`,
/// in the order that Tauri's command line merges them.
fn updater_package(arguments: &[&str]) -> Vec<Value> {
    arguments
        .windows(2)
        .filter(|pair| pair[0] == "--config")
        .map(|pair| match serde_json::from_str::<Value>(pair[1]) {
            Ok(settings) => settings["bundle"]["createUpdaterArtifacts"].clone(),
            Err(_) => Value::Null,
        })
        .collect()
}

#[test]
fn ops_01_a_build_with_the_private_key_makes_the_updater_package() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("..");
    let settings = json_of(&root.join("src-tauri").join("tauri.conf.json")).expect("the settings");

    let arguments = build_arguments(true);

    assert_eq!(settings["bundle"]["createUpdaterArtifacts"], json!(true));
    assert_eq!(arguments, ["build", "--config", BUNDLE, "--", "--locked"]);
}

#[test]
fn ops_01_a_build_without_the_private_key_leaves_the_updater_package_out() {
    let arguments = build_arguments(false);

    assert_eq!(&arguments[..3], ["build", "--config", BUNDLE]);
    assert_eq!(&arguments[arguments.len() - 2..], ["--", "--locked"]);
    assert_eq!(updater_package(&arguments), [Value::Null, json!(false)]);
}
