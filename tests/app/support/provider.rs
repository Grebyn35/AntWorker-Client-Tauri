//! A provider that a person signs in through, and the browser that opens its page, on Linux, where a test
//! can name the browser: a stand-in for the provider on a loopback address, and in the browser's place a
//! program that follows where each answer sends it, and keeps the page that it ends at.

use std::collections::BTreeMap;
use std::io::{BufRead, BufReader, Write};
use std::net::{Ipv4Addr, TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::time::Duration;

use serde_json::{Value, json};
use tempfile::TempDir;

use crate::app::{App, wait_for};
use crate::sign_in::{SignIn, challenge, offering};

/// How long the person's browser has to ask the provider for its page.
const ASKED_WITHIN: Duration = Duration::from_secs(60);

/// The person's browser: curl, which goes where the provider sends it, and writes the page that it ends at.
/// `xdg-open` puts the address in the place of `%u`.
fn browser(page: &Path) -> String {
    format!(
        "[Desktop Entry]\nType=Application\nName=Browser\n\
         Exec=curl --silent --location --max-time 120 --output {} %u\n\
         MimeType=x-scheme-handler/http;x-scheme-handler/https;\n",
        page.display()
    )
}

/// The list that makes [`browser`] the one that opens a page.
const LIST: &str = "[Default Applications]\nx-scheme-handler/http=browser.desktop\n\
     x-scheme-handler/https=browser.desktop\n";

/// The stand-in for a provider, with the browser of the person who goes there.
pub struct Provider {
    listener: TcpListener,
    /// A loopback port that is free, on which the app takes the provider's answer.
    back_on: u16,
    /// Holds the page that the browser ends at.
    pages: TempDir,
}

impl Provider {
    /// Starts one, on ports that the system gives.
    ///
    /// # Panics
    ///
    /// Panics where the system gives none.
    #[must_use]
    pub fn start() -> Self {
        let listen =
            || TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).expect("a loopback port is free");
        let back = listen();
        let back_on = back.local_addr().expect("a listener has an address");
        Self {
            listener: listen(),
            back_on: back_on.port(),
            pages: tempfile::tempdir().expect("the system gives a temporary directory"),
        }
    }

    /// This provider as the capabilities list one, with the name GitHub.
    ///
    /// # Panics
    ///
    /// Panics where the listener has no address.
    #[must_use]
    pub fn listed(&self) -> Value {
        let address = self
            .listener
            .local_addr()
            .expect("a listener has an address");
        json!({
            "provider": "github",
            "name": "GitHub",
            "authorization_endpoint": format!("http://{address}/authorize"),
            "scopes": ["read:user"],
            "clients": [{
                "client_id": "desktop",
                "redirect_uris": [format!("http://127.0.0.1:{}/callback", self.back_on)],
            }],
        })
    }

    /// `app`, whose person has the browser of this provider as the system's own.
    ///
    /// # Panics
    ///
    /// Panics where the browser's files can't be written.
    #[must_use]
    pub fn opened_by(&self, app: App) -> App {
        let applications = app.home().join(".local/share/applications");
        let config = app.home().join(".config");
        for directory in [&applications, &config] {
            std::fs::create_dir_all(directory).expect("the directory is made");
        }
        std::fs::write(applications.join("browser.desktop"), browser(&self.page()))
            .expect("the browser's entry is written");
        std::fs::write(config.join("mimeapps.list"), LIST).expect("the list is written");
        // A desktop that `xdg-open` doesn't know, whose list it reads by itself.
        app.with_env("XDG_CURRENT_DESKTOP", "X-Generic")
    }

    /// Sign in, in the window of `app`, whose person has this provider's browser, and whose deployment
    /// lists this provider alone, and answers a sign-in with a challenge.
    ///
    /// # Panics
    ///
    /// Panics as [`SignIn::shown`] and [`Self::opened_by`] do.
    #[must_use]
    pub fn offered(&self, app: App) -> SignIn {
        let mut capabilities = offering(&Value::Null);
        capabilities["sign_in_providers"] = json!([self.listed()]);
        SignIn::shown_offering(self.opened_by(app), &capabilities, challenge())
    }

    /// Where the browser writes the page that it ends at.
    fn page(&self) -> PathBuf {
        self.pages.path().join("page.html")
    }

    /// The person at the provider, once their browser has asked for its page.
    ///
    /// # Panics
    ///
    /// Panics where it asks for none within the bound.
    #[must_use]
    pub fn person(&self) -> Person {
        self.listener
            .set_nonblocking(true)
            .expect("the listener takes the setting");
        let stream = test_support::wait_for("the browser asks the provider", ASKED_WITHIN, || {
            self.listener.accept().ok().map(|(stream, _)| stream)
        });
        stream
            .set_nonblocking(false)
            .expect("the connection takes the setting");
        let mut first = String::new();
        BufReader::new(&stream)
            .read_line(&mut first)
            .expect("the browser sends a request");
        let target = first.split(' ').nth(1).unwrap_or_default();
        let asked = parameters_of(target);
        Person { stream, asked }
    }

    /// The page that the browser ended at, once it holds `words`.
    ///
    /// # Panics
    ///
    /// Panics where it holds none within the bound.
    #[must_use]
    pub fn page_with(&self, words: &str) -> String {
        wait_for(&format!("the browser shows {words}"), || {
            let page = std::fs::read_to_string(self.page()).ok()?;
            page.contains(words).then_some(page)
        })
    }
}

/// The parameters of the query of `target`.
fn parameters_of(target: &str) -> BTreeMap<String, String> {
    let url = url::Url::parse("http://127.0.0.1")
        .and_then(|address| address.join(target))
        .expect("the target is one");
    url.query_pairs().into_owned().collect()
}

/// A person at the provider's page, whose browser waits for where the provider sends it.
pub struct Person {
    stream: TcpStream,
    /// What the app asked the provider, by the names of the parameters.
    pub asked: BTreeMap<String, String>,
}

impl Person {
    /// Has the provider send the browser back to the app with `parameters`, such as `code=C1`, and the
    /// app's `state`.
    ///
    /// # Panics
    ///
    /// Panics where the browser has gone.
    pub fn sent_back(mut self, parameters: &str) {
        let (back, state) = (&self.asked["redirect_uri"], &self.asked["state"]);
        write!(
            self.stream,
            "HTTP/1.1 302 Found\r\nLocation: {back}?{parameters}&state={state}\r\n\
             Content-Length: 0\r\nConnection: close\r\n\r\n"
        )
        .expect("the browser takes the answer");
    }
}
