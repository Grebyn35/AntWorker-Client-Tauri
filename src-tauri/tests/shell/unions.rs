//! A union of the copy, the entries of an audit log, as the shell's types read it: from an object
//! alone, at its top and in each member, where serde reads a union from a list too (SHELL-023).
//! No answer of an operation that the window sends reaches a union of the copy yet, so the test
//! reads the shell's type itself.

use client::contract::schemas::AuditEntry;
use serde_json::{Value, json};

/// An entry of `avatar.copied`, which holds a client of the entry's request.
fn entry() -> Value {
    json!({
        "action": "avatar.copied",
        "actor_user_id": null,
        "client": { "ip": "192.0.2.1", "user_agent": null },
        "created_at": "2026-12-01T10:00:00Z",
        "details": {},
        "id": "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
        "resource_id": null,
        "resource_type": "avatar",
        "target_user_id": null,
        "trace_id": null,
        "workspace_id": null,
    })
}

#[test]
fn shell_023_a_union_of_the_copy_is_read_from_an_object_alone() {
    let mut client_as_list = entry();
    client_as_list["client"] = json!(["192.0.2.1", null]);
    let whole_as_list = json!([
        "avatar.copied",
        null,
        { "ip": "192.0.2.1", "user_agent": null },
        "2026-12-01T10:00:00Z",
        {},
        "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
        null,
        "avatar",
        null,
        null,
        null
    ]);

    let read: Vec<bool> = [entry(), client_as_list, whole_as_list]
        .iter()
        .map(|value| serde_json::from_value::<AuditEntry>(value.clone()).is_ok())
        .collect();

    assert_eq!(read, [true, false, false]);
}
