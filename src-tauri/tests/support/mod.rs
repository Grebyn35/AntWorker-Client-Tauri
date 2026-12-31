//! What the shell tests share (TEST-07): the app as a test starts it and ends it, its quiet starts,
//! what keeps a test's app apart from the others', the commands that a test sends as the window's
//! code would, the stand-in for the device, which holds the device store's file, more of the device
//! store for its tests, the files that the person chooses and their uploads, the places that they
//! choose and the downloads into them, the lines that the shell gave its log by a point of a test,
//! what the system's own programs print and whom the system lets at a file, and what the tests of the
//! requests to the API, of the pictures, of a provider's page, of the session's tokens and the device tokens, of the
//! stream and of the telemetry share.

mod apart;
mod app;
mod command;
mod context;
mod device;
mod device_store;
mod downloads;
mod ended;
mod lines;
mod pictures;
pub mod providers;
mod quiet;
mod requests;
mod session;
mod stream;
mod system;
pub mod telemetry;
mod uploads;

pub use app::{
    NEWER_VERSION, PACKAGE, Start, Started, build_with_updater, joined, joined_panicked,
    next_message, release, send_line, start, start_alone, started_with_an_update_ready, wait_for,
    with_newer,
};
pub use command::command_in;
pub use device::{
    DEVICE_FILE, DEVICE_NAME, PRINT_PANIC, Panel, SECRET, SecretCall, TestDevice,
    assert_cleared_line, assert_uncleared_line, command_while_the_log_waits, copy_a_secret,
    nanos_at, seconds, with_a_secret,
};
pub use device_store::{
    assert_unreadable_store_line, chosen, started_keeping, started_with_its_store_made_a_directory,
    started_with_no_readable_store, store_failures, store_write_failures,
};
pub use downloads::{
    DOWNLOAD, ETAG, FILE, FILE_ID, bytes_at, chosen_place, download, download_as,
    download_as_aside, download_aside, download_of, failure, names_beside, place, rest,
    saved_names, shown, started_with_a_place, unanswered, whole,
};
pub use ended::Ended;
pub use lines::{
    DIRECTORY_NOT_READ, DIRECTORY_NOT_REMOVED, but_its_time, events_printed, lines_so_far,
    log_so_far, send_two_lines, the_file_alone_took_the_two_lines,
};
pub use pictures::{
    AVATAR, AVATAR_ID, AVATAR_PATH, WORKSPACE_PICTURE, picture, picture_aside, picture_at,
    picture_of, started_with_an_avatar,
};
pub use quiet::{
    quiet, started, started_alone_with, started_with, started_with_no_api, wait_for_start,
};
pub use requests::{
    ANSWER_WAIT, CHANGE_ROLE, CREATE, INVITE, MEMBERS, OTHER_TRACE_ID, PROVIDER, REFRESH, REGISTER,
    REMOVE, REMOVE_AVATAR, RESET, SIGN_IN, SIGN_OUT, USER, WORKSPACE, answer, app,
    change_cut_in_its_answer, change_role, create, empty_page, invite, keys, line_of_a_change,
    member, members, operation_of, overloaded, page, plain, provider_sign_in, rate_limited,
    read_failures, refresh, refusal, refused, refused_undocumented, register, remove, reset,
    sent_refused, session, session_with, sign_in, sign_in_body, started_answering_the_members,
    workspace,
};
pub use session::{
    CURRENT, DEVICE_TOKENS, OTHERS_PATH, REFRESH_PATH, REFRESH_WAIT, SESSION, SIGN_OUT_OTHERS,
    STREAM_FIRST_FRAME_WAIT, answered, ask_for_a_session_that_owes_no_step, ask_for_session,
    authorization, authorization_of_a_users_request, current, current_for, expired, expiring_in,
    kept, kept_with_no_end, next_wait_is_for_16_seconds, read_session, refreshed_by, refreshes,
    refreshing_aside, refused_as_expired_once, refused_as_unauthenticated, renew, renewed,
    send_aside, send_aside_until, send_until_taken, sent, sent_again, sent_again_after_a_sign_out,
    session_read_from_the_store, signed_in, signed_in_again, signed_in_and_told,
    signed_in_for_16_seconds, signed_in_for_900_seconds, signed_in_to_refresh, signed_in_with,
    signed_out, signed_out_and_in, signed_out_of_the_store, signed_out_others,
    started_and_signed_in, started_with_a_session, the_session_ended, timed, unauthenticated,
    wait_for_refreshes, wait_until_kept,
};
pub use stream::{
    FIRST, OPEN, SECOND, ended, opened, opened_again_after_a_second, opened_and_ended,
    opened_stream, opens, send_a_frame, signed_in_streaming, signed_in_with_opens,
    signed_out_and_in_during_an_open, started_with_opens, streaming, told_of_the_consent,
    waiting_to_open_again, with_a_stream,
};
#[cfg(unix)]
pub use system::mode;
pub use system::printed_by;
pub use uploads::{
    BYTES, FILE_WAIT, HELD_BACK, UPLOAD, chosen_file, file, next_try, percents, started_taking,
    started_with_a_file, stop, unreadable, upload, upload_aside, upload_request, upload_with_aside,
    uploaded, write_at,
};
