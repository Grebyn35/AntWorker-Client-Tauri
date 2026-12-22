//! The zoom of the window, which the window's keys step through the command `zoom`, and which the
//! shell keeps in the device store (SHELL-078), and which the window has once it has asked for what
//! the person chose (SHELL-079).

use std::thread;

use serde_json::{Value, json};

use crate::support::{
    Started, command_in, joined, sign_in_body, started, store_failures, store_made_a_directory,
    store_write_failures,
};

/// Sends the command `zoom` with `step`, and gives what it answers, or its failure.
fn zoom(started: &Started, step: &str) -> Result<Value, Value> {
    started.command("zoom", json!({ "step": step }))
}

#[test]
fn shell_078_each_step_takes_the_zoom_to_the_next_the_one_before_or_100_and_keeps_it_beside_the_other_fields()
 {
    let started = started();
    started.device.keep_device_store(
        br#"{"installation_id":"k","theme":"dark","sidebar_folded":true,"zoom":125}"#,
    );

    for (step, answer) in [
        ("out", 110),
        ("out", 100),
        ("out", 90),
        ("out", 80),
        ("out", 75),
        ("out", 67),
        ("out", 50),
        ("out", 50),
        ("reset", 100),
        ("in", 110),
        ("in", 125),
        ("in", 150),
        ("in", 175),
        ("in", 200),
        ("in", 200),
        ("reset", 100),
        ("reset", 100),
    ] {
        assert_eq!(
            zoom(&started, step),
            Ok(json!(answer)),
            "{step} to {answer}"
        );

        let mut kept = json!({ "installation_id": "k", "theme": "dark", "sidebar_folded": true });
        if answer != 100 {
            kept["zoom"] = json!(answer);
        }
        assert_eq!(started.device.device_stored(), kept, "{step} to {answer}");
    }
    assert_eq!(store_failures(&started), Vec::<Value>::new());
}

#[test]
fn shell_078_a_zoom_where_the_store_holds_nothing_is_kept_beside_the_id_that_the_first_sign_in_adds()
 {
    let started = started();

    assert_eq!(zoom(&started, "in"), Ok(json!(110)));

    assert_eq!(started.device.device_stored(), json!({ "zoom": 110 }));
    let body = sign_in_body(&started);
    assert_eq!(
        started.device.device_stored(),
        json!({ "installation_id": body["device_id"], "zoom": 110 })
    );
    assert_eq!(store_failures(&started), Vec::<Value>::new());
}

#[test]
fn shell_078_a_step_in_another_form_is_refused_and_changes_nothing() {
    let held = r#"{"installation_id":"k","zoom":150}"#;
    let started = started();
    started.device.keep_device_store(held.as_bytes());

    for input in [
        json!({ "step": "In" }),
        json!({ "step": "up" }),
        json!({ "step": 1 }),
        json!({ "step": 125 }),
        json!({ "step": null }),
        json!({ "step": ["in"] }),
        json!({ "step": { "in": true } }),
        json!({ "step": { "in": null } }),
        json!({ "step": { "reset": null } }),
        json!({ "zoom": 125 }),
        json!({}),
    ] {
        assert!(started.command("zoom", input.clone()).is_err(), "{input}");

        assert_eq!(
            started.device.device_stored(),
            serde_json::from_str::<Value>(held).expect("JSON"),
            "{input}"
        );
    }
    assert_eq!(zoom(&started, "in"), Ok(json!(175)));
    assert_eq!(store_failures(&started), Vec::<Value>::new());
}

#[test]
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn shell_078_where_the_store_cant_be_written_the_zoom_holds_while_the_app_runs_and_the_log_says_so()
{
    let started = started();
    store_made_a_directory(&started);

    assert_eq!(zoom(&started, "in"), Ok(json!(110)));
    assert_eq!(zoom(&started, "in"), Ok(json!(125)));

    let writes = store_write_failures(&started);
    assert_eq!(writes.len(), 2, "{writes:?}");
    for line in &writes {
        assert_eq!(line["level"], "warn", "{writes:?}");
        assert!(line["kind"].is_string(), "{writes:?}");
    }
    assert!(started.device.device_store().is_dir());
}

/// Sends the shell of `started` the command `name` with `input` while the app's main thread is
/// held, which sets no zoom meanwhile, and gives whether the command answered while it was, and
/// what it answered once the main thread was let go.
fn answer_around_the_main_threads(
    started: Started,
    name: &'static str,
    input: Value,
) -> (bool, Result<Value, Value>) {
    let (_ended, (answered, asked)) = started.end_after(move |window| {
        let asking = window.clone();
        let asked = thread::spawn(move || command_in(&asking, name, input));
        // These need nothing of the main thread, so each answers while it is held, after the
        // command's own turn at the device store.
        for theme in ["dark", "light"] {
            let choice = json!({ "choice": { "theme": theme } });
            assert_eq!(
                command_in(window, "plugin:shell|choose", choice),
                Ok(Value::Null)
            );
        }
        (asked.is_finished(), asked)
    });
    (answered, joined("the command answers", asked))
}

#[test]
fn shell_078_a_step_is_answered_once_the_main_thread_has_set_the_zoom() {
    let (while_held, answer) =
        answer_around_the_main_threads(started(), "plugin:shell|zoom", json!({ "step": "in" }));

    assert!(!while_held, "the command answered before the zoom was set");
    assert_eq!(answer, Ok(json!(110)));
}

#[test]
fn shell_079_the_ask_of_what_the_person_chose_is_answered_once_the_main_thread_has_set_the_kept_zoom()
 {
    let started = started();
    started.device.keep_device_store(br#"{"zoom":150}"#);

    let (while_held, answer) =
        answer_around_the_main_threads(started, "plugin:shell|chosen", json!({}));

    assert!(!while_held, "the command answered before the zoom was set");
    assert!(answer.is_ok(), "{answer:?}");
}
