use super::*;

#[test]
fn ops_03_each_apple_secret_that_holds_nothing_is_taken_out_of_the_environment_of_the_tauri_build()
{
    let read = |name: &str| -> Result<Option<String>, String> {
        Ok((name == "APPLE_SIGNING_IDENTITY").then(|| "Developer ID Application: A".to_owned()))
    };

    let taken_out = unset(read).expect("the names");

    assert_eq!(
        taken_out,
        [
            "APPLE_CERTIFICATE",
            "APPLE_CERTIFICATE_PASSWORD",
            "APPLE_API_ISSUER",
            "APPLE_API_KEY",
            "APPLE_API_KEY_PATH",
        ]
    );
}

#[test]
fn code_14_a_secret_of_the_build_that_is_no_unicode_fails_it_with_why() {
    let read = |name: &str| -> Result<Option<String>, String> {
        if name == "APPLE_API_KEY" {
            Err(format!("{name} holds a value that is no Unicode"))
        } else {
            Ok(None)
        }
    };

    let error = unset(read).expect_err("refused");

    assert_eq!(error, "APPLE_API_KEY holds a value that is no Unicode");
}

#[test]
fn ops_03_each_apple_secret_that_the_release_build_gets_is_taken_out_where_it_holds_nothing() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("..");
    let workflow = fs::read_to_string(root.join(".github/workflows/ci.yml")).expect("the workflow");
    let job = workflow
        .split_once("\n  release-build:\n")
        .and_then(|(_, rest)| rest.split_once("\n\n"))
        .map(|(job, _)| job)
        .expect("the job of the release's build");

    let given: Vec<&str> = job
        .lines()
        .filter_map(|line| line.trim().split_once(':').map(|(name, _)| name))
        .filter(|name| name.starts_with("APPLE_"))
        .collect();

    let taken_out = unset(|_| Ok(None)).expect("the names");

    assert_eq!(taken_out, given);
}
