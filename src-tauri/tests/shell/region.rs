//! The device's region: what the `region` command answers of the system's setting of how dates
//! and numbers are written.

use serde_json::{Value, json};

use crate::support::{Started, quiet, start, wait_for_start};

/// What the `region` command answers while the device's setting is `setting`.
fn region_of(started: &Started, setting: Option<&str>) -> Value {
    started.device.set_region_setting(setting);
    started
        .command("region", json!({}))
        .expect("the command answers")
}

#[test]
fn shell_019_the_region_is_the_one_that_the_setting_names_in_each_systems_form() {
    let started = start(quiet());

    let answers: Vec<(&str, Value)> = [
        "sv-SE",
        "en_SE",
        "sv_SE.UTF-8",
        "en_SE@rg=gbzzzz",
        "sv_SE.UTF-8@euro",
        "sr-Latn-RS",
        "sr_RS@latin",
        "es-419",
        "de-DE_phoneb",
        "en_se",
    ]
    .into_iter()
    .map(|setting| (setting, region_of(&started, Some(setting))))
    .collect();

    assert_eq!(
        answers,
        [
            ("sv-SE", json!("SE")),
            ("en_SE", json!("SE")),
            ("sv_SE.UTF-8", json!("SE")),
            ("en_SE@rg=gbzzzz", json!("SE")),
            ("sv_SE.UTF-8@euro", json!("SE")),
            ("sr-Latn-RS", json!("RS")),
            ("sr_RS@latin", json!("RS")),
            ("es-419", json!("419")),
            ("de-DE_phoneb", json!("DE")),
            ("en_se", json!("SE")),
        ]
    );
}

#[test]
fn shell_019_a_setting_that_names_no_region_answers_none() {
    let started = start(quiet());
    let long = format!("sv_SE{}", "E".repeat(10_000));

    let answers: Vec<(&str, Value)> = [
        "C.UTF-8",
        "C",
        "POSIX",
        "en",
        "en.UTF-8",
        "",
        "_SE",
        "en__SE",
        "en_S",
        "en_SWE",
        "en_S1",
        "en_41",
        "en_4190",
        "en_ŚE",
        "e_SE",
        "engl_SE",
        "sv_SE ",
        " sv_SE",
        "sr-Latn",
        "sr-Latn-Cyrl-RS",
        long.as_str(),
    ]
    .into_iter()
    .map(|setting| (setting, region_of(&started, Some(setting))))
    .collect();

    assert!(
        answers.iter().all(|(_, answer)| answer.is_null()),
        "{answers:?}"
    );
    assert_eq!(region_of(&started, None), Value::Null);
}

#[test]
fn shell_019_a_setting_that_cant_be_read_answers_none_and_is_a_line_of_the_log() {
    let started = start(quiet());
    wait_for_start(&started);
    started.device.fail_region_setting();

    let answer = started.command("region", json!({}));
    let line = started.wait_for_line("region.unread");

    assert_eq!(answer, Ok(Value::Null));
    assert_eq!(line["level"], "warn");
    assert_eq!(line["half"], "shell");
    assert_eq!(line["kind"], "TestFailure");
}
