//! The window's limits, tried from inside the window's page through a driver, on Linux
//! and on Windows (ADR-0068).

use app_support::{App, Driver, SignIn, challenge};
use serde_json::json;
use test_support::UpdatePlace;

#[test]
fn shell_002_a_script_that_is_written_into_the_page_does_not_run() {
    let app = App::built();
    let driver = Driver::start(&app);

    let ran = driver.run(
        "const script = document.createElement('script');
         script.textContent = 'window.writtenScriptRan = true';
         document.body.append(script);
         const link = document.createElement('a');
         link.setAttribute('onclick', 'window.writtenHandlerRan = true');
         document.body.append(link);
         link.click();
         return [window.writtenScriptRan === true, window.writtenHandlerRan === true];",
    );

    assert_eq!(ran, json!([false, false]));
}

#[test]
fn shell_002_no_text_is_run_as_code() {
    let app = App::built();
    let driver = Driver::start(&app);

    // The tries are made in a timer of the page's, since WebView2's driver lets the script that it
    // runs itself run a text. A timer runs after each timer of the same delay that was set before
    // it, so the text's own timer has run, or been refused, when the last one calls `done`.
    let ran = driver.run_until_done(
        "const tried = [];
         setTimeout(() => {
           try { eval('window.evalRan = true'); } catch (refused) { tried.push(refused.name); }
           try { new Function('window.functionRan = true')(); } catch (refused) { tried.push(refused.name); }
           try { setTimeout('window.timeoutRan = true', 0); } catch (refused) { tried.push(refused.name); }
           setTimeout(() => done([window.evalRan === true, window.functionRan === true, window.timeoutRan === true, tried]), 0);
         }, 0);",
    );

    assert_eq!(ran[0], json!(false));
    assert_eq!(ran[1], json!(false));
    assert_eq!(ran[2], json!(false));
}

#[test]
fn sec_03_the_window_writes_no_style_element_which_the_policy_would_refuse() {
    let window = SignIn::shown(challenge());

    // What a library writes for its parts: React Aria's, which take a press, as Sign in's button
    // does, and input-otp's code boxes.
    window.type_a_code();

    let written = window
        .driver
        .run("return [...document.querySelectorAll('style')].map((style) => style.id)");
    assert_eq!(written, json!([]));
}

#[test]
fn shell_003_the_page_loads_nothing_from_an_address_outside_the_app() {
    let app = App::built();
    let outside = UpdatePlace::start();
    let address = outside.endpoint().replace("/latest.json", "");
    let driver = Driver::start(&app);

    let settled = driver.run_until_done(&format!(
        "const address = '{address}';
         const tries = [];
         const element = (name, attribute, more) => new Promise((settle) => {{
           const made = document.createElement(name);
           made.onload = () => settle(name + ' loaded');
           made.onerror = () => settle(name + ' refused');
           Object.assign(made, more);
           made.setAttribute(attribute, address + '/' + name);
           document.body.append(made);
         }});
         tries.push(element('script', 'src', {{}}));
         tries.push(element('img', 'src', {{}}));
         tries.push(element('link', 'href', {{ rel: 'stylesheet' }}));
         tries.push(element('iframe', 'src', {{}}));
         tries.push(fetch(address + '/fetch').then(() => 'fetch loaded', () => 'fetch refused'));
         tries.push(new FontFace('outside', 'url(' + address + '/font)').load().then(() => 'font loaded', () => 'font refused'));
         Promise.all(tries).then(done);",
    ));

    assert_eq!(
        outside.asked_at_all(),
        0,
        "the page reached the address: {settled}"
    );
    // A frame that is refused still says that it loaded, so only the address itself tells.
    let settled: Vec<&str> = settled
        .as_array()
        .expect("each try settles")
        .iter()
        .filter_map(|how| how.as_str())
        .collect();
    assert_eq!(
        settled,
        [
            "script refused",
            "img refused",
            "link refused",
            "iframe loaded",
            "fetch refused",
            "font refused"
        ]
    );
}

#[test]
fn shell_004_a_command_answers_only_where_the_window_is_granted_it_by_its_name() {
    let app = App::built();
    let driver = Driver::start(&app);

    let granted = driver.invoke("plugin:shell|update_status", "{}");
    let not_granted = driver.invoke("plugin:updater|check", "{}");
    // Two commands of one plugin, of which the window is granted the first and not the second.
    let listen = driver.invoke(
        "plugin:event|listen",
        "{ event: 'update_ready', target: { kind: 'Any' }, handler: window.__TAURI_INTERNALS__.transformCallback(() => {}) }",
    );
    let emit = driver.invoke(
        "plugin:event|emit",
        "{ event: 'update_ready', payload: { version: '9.9.9' } }",
    );
    // The window's code stops listening by this command (`src/startup/start.tsx`).
    let unlisten = driver.invoke(
        "plugin:event|unlisten",
        &format!("{{ event: 'update_ready', eventId: {} }}", listen[1]),
    );

    assert_eq!(granted, json!(["ok", null]));
    assert_eq!(not_granted[0], "refused", "{not_granted}");
    assert_eq!(listen[0], "ok", "{listen}");
    assert_eq!(emit[0], "refused", "{emit}");
    assert_eq!(unlisten[0], "ok", "{unlisten}");
}
