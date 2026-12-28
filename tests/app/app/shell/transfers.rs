//! The upload of a file, and of a photo, that a person chooses in the system's own file picker, and the download of a file
//! into the place that they choose in its save panel, on Linux, whose display is the tests' own to type
//! on.

use std::path::Path;

use app_support::{
    App, CONTENT, SignIn, UPLOAD, account, downloading, file, files_shown, four_files, identifier,
    photo_chosen, profile_shown, uploading,
};
use test_support::Reply;

#[test]
fn shell_111_the_systems_file_picker_opens_over_the_window_and_the_file_that_it_gives_goes_to_the_api()
 {
    let uploaded = file(9, "budget.xlsx", 12, "public");

    let window = uploading(
        files_shown(App::built(), Vec::new),
        UPLOAD,
        b"twelve bytes",
        Reply::json(201, &uploaded),
    );

    window
        .driver
        .wait_until("document.querySelector(\"[aria-label='Download budget.xlsx']\") !== null");
    let sent: Vec<_> = window
        .api
        .requests()
        .into_iter()
        .filter(|sent| sent.method == "POST" && sent.path.ends_with("/files"))
        .collect();
    assert_eq!(sent.len(), 1);
    assert_eq!(sent[0].body, b"twelve bytes");
    assert_eq!(
        sent[0].header("content-disposition"),
        Some("attachment; filename*=UTF-8''budget.xlsx")
    );
    assert_eq!(
        sent[0].query,
        [("visibility".to_owned(), "public".to_owned())]
    );
}

#[test]
fn shell_140_the_systems_file_picker_gives_the_photo_that_the_person_chooses_for_the_api() {
    let window = profile_shown(App::built(), false);

    let _directory = photo_chosen(&window, b"a picture", account(true));

    window
        .driver
        .wait_until("document.body.textContent.includes('Photo changed')");
    let requests = window.api.requests();
    let sent = requests.iter().find(|sent| sent.method == "PUT");
    let sent = sent.expect("the photo is sent");
    assert_eq!(sent.path, "/v1/users/me/avatar");
    assert_eq!(sent.body, b"a picture");
}

/// The page Files of `app`, once the person downloads its first file, of twelve bytes, into `saved.pdf`,
/// as [`downloading`] says.
fn downloads_as_saved(app: App) -> (SignIn, tempfile::TempDir) {
    let whole = Reply::bytes(200, "application/pdf", b"twelve bytes".to_vec());
    downloading(files_shown(app, four_files), CONTENT, "saved.pdf", whole)
}

#[test]
fn shell_124_the_systems_save_panel_opens_over_the_window_and_the_file_is_saved_where_it_says() {
    let (window, folder) = downloads_as_saved(App::built());

    window
        .driver
        .wait_until("document.body.textContent.includes('saved.pdf saved')");
    let saved =
        std::fs::read(folder.path().join("Downloads/saved.pdf")).expect("the file is saved");
    assert_eq!(saved, b"twelve bytes");
}

#[test]
fn shell_124_the_first_save_panel_shows_the_folder_for_downloads_with_the_files_name_filled_in() {
    let app = App::built();
    let downloads = app.home().join("Fetched");
    std::fs::create_dir_all(app.home().join(".config")).expect("the directory is made");
    std::fs::create_dir(&downloads).expect("the folder is made");
    std::fs::write(
        app.home().join(".config/user-dirs.dirs"),
        "XDG_DOWNLOAD_DIR=\"$HOME/Fetched\"\n",
    )
    .expect("the folder for downloads is named");

    saved_as_the_panel_opens(app, &downloads);
}

#[test]
fn shell_124_the_first_save_panel_shows_the_home_folder_where_the_system_names_none_for_downloads()
{
    let app = App::built();
    let home = app.home().to_owned();

    saved_as_the_panel_opens(app, &home);
}

/// Fails unless a file that a person downloads in `app`, and saves with one press of Enter in the
/// save panel, is in `folder`, by its own name.
fn saved_as_the_panel_opens(app: App, folder: &Path) {
    let window = files_shown(app, four_files);
    window.api.reply(
        CONTENT,
        Reply::bytes(200, "application/pdf", b"twelve bytes".to_vec()),
    );

    window.driver.click("[aria-label='Download Q3 report.pdf']");
    window.driver.display().saves();

    let name = folder.file_name().and_then(std::ffi::OsStr::to_str);
    let said = format!("In {}.", name.expect("the folder has a name"));
    window
        .driver
        .wait_until(&format!("document.body.textContent.includes('{said}')"));
    let saved = std::fs::read(folder.join("Q3 report.pdf")).expect("the file is saved");
    assert_eq!(saved, b"twelve bytes");
}

#[test]
fn shell_129_a_download_isnt_saved_where_a_file_stands_in_the_place_of_the_apps_own_directory_of_its_cache()
 {
    let app = App::built();
    let cache = app.home().join(".cache");
    std::fs::create_dir(&cache).expect("the directory is made");
    std::fs::write(cache.join(identifier()), "").expect("the file is written");

    let (window, _folder) = downloads_as_saved(app);

    window
        .driver
        .wait_until("document.body.textContent.includes(\"Couldn't save Q3 report.pdf\")");
}
