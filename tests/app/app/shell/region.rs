//! The device's region on Linux, which the shell reads of the variables of the locale, asked for
//! from inside the window's page through a driver (ADR-0021).

use app_support::{App, Driver};
use serde_json::{Value, json};

/// What the window gets when it asks for the region, in an app whose `LC_ALL`, `LC_TIME` and
/// `LANG` are `variables`, each empty where it is `""`.
fn region_with(variables: [&str; 3]) -> Value {
    let [all, time, lang] = variables;
    let app = App::built()
        .with_env("LC_ALL", all)
        .with_env("LC_TIME", time)
        .with_env("LANG", lang);
    let driver = Driver::start(&app);
    driver.invoke("plugin:shell|region", "{}")
}

#[test]
fn shell_019_on_linux_the_setting_is_the_first_of_lc_all_lc_time_and_lang_that_holds_a_value() {
    let all = region_with(["de_DE.UTF-8", "sv_SE.UTF-8", "en_US.UTF-8"]);
    let time = region_with(["", "sv_SE.UTF-8", "en_US.UTF-8"]);
    let lang = region_with(["", "", "en_GB.UTF-8"]);
    let none = region_with(["", "", ""]);

    assert_eq!(all, json!(["ok", "DE"]));
    assert_eq!(time, json!(["ok", "SE"]));
    assert_eq!(lang, json!(["ok", "GB"]));
    assert_eq!(none, json!(["ok", null]));
}
