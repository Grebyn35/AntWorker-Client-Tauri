//! What the shell tests share (TEST-07): the app as a test starts it and ends it, its quiet starts,
//! what keeps a test's app apart from the others', the commands that a test sends as the window's
//! code would, the stand-in for the device, which holds the device store's file, more of the device
//! store for its tests, the lines that the shell gave its log by a point of a test, what the
//! system's own programs print and whom the system lets at a file, and what the tests of the
//! requests to the API, of the pictures, of the session's tokens and the device tokens, of the
//! stream and of the telemetry share.

mod apart;
mod app;
mod command;
mod device;
mod device_store;
mod ended;
mod lines;
mod pictures;
mod quiet;
mod requests;
mod session;
mod stream;
mod system;
pub mod telemetry;

pub use app::{
    NEWER_VERSION, PACKAGE, Start, Started, build_with_updater, joined, joined_panicked,
    next_message, release, send_line, start, start_alone, started_with_an_update_ready, wait_for,
    with_newer,
};
pub use command::command_in;
pub use device::{
    DEVICE_FILE, DEVICE_NAME, PRINT_PANIC, SECRET, SecretCall, TestDevice, assert_cleared_line,
    assert_uncleared_line, command_while_the_log_waits, copy_a_secret, nanos_at, seconds,
    with_a_secret,
};
pub use device_store::{
    chosen, started_keeping, started_with_no_readable_store, store_failures,
    store_made_a_directory, store_write_failures,
};
pub use lines::{
    DIRECTORY_NOT_READ, DIRECTORY_NOT_REMOVED, events_printed, lines_so_far, log_so_far,
    send_two_lines, the_file_alone_took_the_two_lines,
};
pub use pictures::{
    AVATAR, AVATAR_ID, AVATAR_PATH, WORKSPACE_PICTURE, picture, picture_aside, picture_at,
    picture_of,
};
pub use quiet::{
    quiet, started, started_alone_with, started_with, started_with_no_api, wait_for_start,
};
pub use requests::{
    ANSWER_WAIT, CHANGE_ROLE, CREATE, INVITE, MEMBERS, OTHER_TRACE_ID, PROVIDER, REFRESH, REGISTER,
    REMOVE, REMOVE_AVATAR, RESET, SIGN_IN, SIGN_OUT, USER, WORKSPACE, answer, app, change_role,
    create, empty_page, invite, keys, member, members, operation_of, overloaded, page, plain,
    provider_sign_in, rate_limited, read_failures, refresh, refusal, refused, refused_undocumented,
    register, remove, reset, sent_refused, session, session_with, sign_in, sign_in_body, workspace,
};
pub use session::{
    CURRENT, DEVICE_TOKENS, OTHERS_PATH, REFRESH_PATH, REFRESH_WAIT, SESSION, SIGN_OUT_OTHERS,
    STREAM_FIRST_FRAME_WAIT, answered, ask_for_session, authorization,
    authorization_of_a_users_request, current, current_for, expired, expiring_in, kept,
    kept_with_no_end, refreshed_by, refreshes, refused_as_expired_once, renew, renewed, send_aside,
    send_until_taken, sent, sent_again, sent_again_after_a_sign_out, session_read_from_the_store,
    signed_in, signed_in_again, signed_in_and_told, signed_in_with, signed_out, signed_out_and_in,
    signed_out_others, started_with_a_session, the_session_ended, timed, unauthenticated,
    wait_for_refreshes, wait_until_kept,
};
pub use stream::{
    FIRST, OPEN, SECOND, ended, opened, opened_again_after_a_second, opened_and_ended,
    opened_stream, opens, signed_in_streaming, signed_in_with_opens,
    signed_out_and_in_during_an_open, started_with_opens, streaming, told_of_the_consent,
    with_a_stream,
};
#[cfg(unix)]
pub use system::mode;
pub use system::printed_by;
