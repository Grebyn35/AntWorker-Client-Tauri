//! Sign in, in the window of an app that a driver drives, over a stand-in for its API.

use serde_json::{Value, json};
use test_support::{Reply, StandInApi, session_with};

use crate::app::{App, api_port};
use crate::driver::{Driver, Key};

/// The password that [`SignIn::fill`] types.
pub const PASSWORD: &str = "correct horse";

/// An app whose window shows Sign in, with a driver on it, and the stand-in for its API. The app and
/// the driver end when this is dropped.
pub struct SignIn {
    /// The driver on the window.
    pub driver: Driver,
    /// The stand-in for the app's API.
    pub api: StandInApi,
    _app: App,
}

impl SignIn {
    /// Starts the build of the tests, whose API answers each sign-in with `answer`, and waits until
    /// the window shows Sign in, whose first field has focus.
    ///
    /// # Panics
    ///
    /// Panics where the window doesn't show it within the bound, and as [`Driver::start`] does.
    #[must_use]
    pub fn shown(answer: Reply) -> Self {
        Self::shown_by(App::built(), answer)
    }

    /// Starts `app`, a build of the tests, as [`SignIn::shown`] starts one.
    ///
    /// # Panics
    ///
    /// Panics as [`SignIn::shown`] does.
    #[must_use]
    pub fn shown_by(app: App, answer: Reply) -> Self {
        Self::shown_offering(app, &offering(&Value::Null), answer)
    }

    /// Starts `app`, as [`SignIn::shown_by`] does, whose API's capabilities are `capabilities`.
    ///
    /// # Panics
    ///
    /// Panics as [`SignIn::shown`] does.
    #[must_use]
    pub fn shown_offering(app: App, capabilities: &Value, answer: Reply) -> Self {
        let api = StandInApi::start_on(api_port());
        api.reply("GET /v1/capabilities", Reply::json(200, capabilities));
        api.reply("POST /v1/sessions", answer);
        let driver = Driver::start(&app);
        driver.wait_until("document.activeElement.name === 'email'");
        Self {
            driver,
            api,
            _app: app,
        }
    }

    /// Types an email address and a password, as a person would on the keyboard, which leaves focus
    /// on the password.
    ///
    /// # Panics
    ///
    /// Panics where the driver refuses a key.
    pub fn fill(&self) {
        self.driver.type_keys("owner@example.com");
        self.driver.press(Key::Tab);
        self.driver.type_keys(PASSWORD);
    }

    /// Types an email address and a password, and walks on to the button `Sign in`, as a person
    /// would on the keyboard, and presses it by Enter.
    ///
    /// # Panics
    ///
    /// Panics where the driver refuses a key.
    pub fn sign_in(&self) {
        self.fill();
        // `Show password` and `Forgot password?` stand between the field and `Sign in`.
        self.driver.press(Key::Tab);
        self.driver.press(Key::Tab);
        self.driver.press(Key::Tab);
        self.driver.press(Key::Enter);
    }

    /// Signs in, where the API's answer asks for the code of an authenticator app, and types one of
    /// six digits into the code boxes, which have focus once they show.
    ///
    /// # Panics
    ///
    /// Panics where the window doesn't show the boxes, or what was typed, within the bound.
    pub fn type_a_code(&self) {
        self.sign_in();
        self.wait_for_code("");
        self.driver.type_keys("123456");
        self.wait_for_code("123456");
    }

    /// Waits until the field of the code has focus and holds `code`.
    ///
    /// # Panics
    ///
    /// Panics where that doesn't come within the bound.
    pub fn wait_for_code(&self, code: &str) {
        self.driver.wait_until(&format!(
            "document.activeElement.autocomplete === 'one-time-code' && document.activeElement.value === '{code}'"
        ));
    }
}

/// The capabilities of a deployment that sends email and keeps files, whose terms of service are `terms`.
#[must_use]
pub fn offering(terms: &Value) -> Value {
    json!({
        "features": { "email": true, "files": true },
        "sign_in_providers": [],
        "terms_of_service": terms,
    })
}

/// The API's refusal of a request, which the person can fix nothing of, and which the stand-in
/// holds until it is released.
#[must_use]
pub fn held_failure() -> Reply {
    Reply::problem(500, "request.internal_error", &json!({})).held()
}

/// The API's refusal of one request too many, whose `Retry-After` is `seconds`.
#[must_use]
pub fn too_many(seconds: &str) -> Reply {
    Reply::problem(429, "request.rate_limited", &json!({})).header("Retry-After", seconds)
}

/// The API's answer to a sign-in of an account that has an authenticator app.
#[must_use]
pub fn challenge() -> Reply {
    let challenge = json!({ "challenge": "a-challenge", "expires_at": "2026-12-23T10:00:00Z" });
    Reply::json(200, &challenge)
}

/// The API's answer to a sign-in of an account whose session is `session_with(fields)`, such as one
/// that owes a step before the app.
#[must_use]
pub fn signed_in(fields: &Value) -> Reply {
    let mut session = session_with(fields);
    session["access_token"] = json!("an-access-token");
    session["refresh_token"] = json!("a-refresh-token");
    Reply::json(201, &session)
}
