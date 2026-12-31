//! What the app tells the API of itself on each request (SHELL-153).

/// The system that the app was built for, as the log of an API names it to a person.
const SYSTEM: &str = if cfg!(windows) {
    "Windows"
} else if cfg!(target_os = "macos") {
    "macOS"
} else {
    "Linux"
};

/// The app that a sender sends requests for.
pub struct ThisApp<'a> {
    /// The identifier that the systems know it by.
    pub identifier: String,
    /// The product's name (ARCH-14).
    pub name: &'a str,
    /// The running version.
    pub version: &'a str,
}

impl ThisApp<'_> {
    /// Its `User-Agent`, such as `Notes/0.1.0 (Desktop; macOS)` of a product `Notes`. A character of the product's name
    /// that is no letter or digit of ASCII is a `-` there, since no recipient has to take a header with a
    /// byte past ASCII's, and a product of it can hold no space (ADR-0079).
    pub(super) fn user_agent(&self) -> String {
        let name = self
            .name
            .replace(|letter: char| !letter.is_ascii_alphanumeric(), "-");
        format!("{name}/{} (Desktop; {SYSTEM})", self.version)
    }
}
