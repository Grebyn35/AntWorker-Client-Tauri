//! The one list of the telemetry that the shell records (CODE-22): each span, with what names it,
//! and each metric, by its name, with its kind, its unit and its buckets, each with its
//! attributes, and the set of values that each attribute holds. A product's operator lists the
//! metrics in their deployment's configuration of clients' telemetry, as the guide to starting a
//! product says, in `docs/guides/starting-a-product.md`.
//!
//! The names are those of OpenTelemetry's semantic conventions of HTTP clients.

/// The attribute that holds a request's method, one of `GET`, `POST`, `PUT`, `PATCH` and
/// `DELETE`, which the copy of the contract gives its operations.
pub const METHOD: &str = "http.request.method";

/// The attribute that holds a request's path as the copy of the contract writes its operation's,
/// with each parameter's name in braces, as `/v1/workspaces/{workspace_id}`: one of the paths of
/// the copy, and never a path with an ID in it.
pub const URL_TEMPLATE: &str = "url.template";

/// The attribute that holds the status of the answer to a try of a request, where one came: a
/// number from 100 to 999, which is what the status of an answer that the sender reads may be.
pub const STATUS_CODE: &str = "http.response.status_code";

/// The attribute that holds how a try of a request ended where it failed: the code of a refusal
/// that the copy documents for the operation with the refusal's status, `_OTHER` for a refusal of
/// any other code and for a try that the shell couldn't make, `undocumented` where the answer is none that the copy
/// documents (ARCH-05), `timeout` where the request's time to wait for its answer ended during
/// the try, and `connection_error` where no answer came otherwise.
pub const ERROR_TYPE: &str = "error.type";

/// The attribute of a span that holds the number of a try of a request among the tries after the
/// first (SHELL-036), where it is one of them: 1 or 2.
pub const RESEND_COUNT: &str = "http.request.resend_count";

/// A span that the shell records.
pub struct Span {
    /// Its kind, as the protocol numbers it: 3 for a client's span of a request to a server.
    pub kind: u8,
    /// Its attributes, by their names.
    pub attributes: &'static [&'static str],
}

/// The span of a try of a request that the sender sends, from its start to its end (SHELL-047): a
/// span of the kind client, named by the request's operation, as
/// `GET /v1/workspaces/{workspace_id}`, which is the conventions' `{method} {url.template}`.
pub const REQUEST: Span = Span {
    kind: 3,
    attributes: &[METHOD, URL_TEMPLATE, STATUS_CODE, ERROR_TYPE, RESEND_COUNT],
};

/// A metric that the shell records.
pub struct Metric {
    /// Its name.
    pub name: &'static str,
    /// What it measures, which an operator reads beside its name.
    pub description: &'static str,
    /// The unit of what it measures, as the Unified Code for Units of Measure writes it.
    pub unit: &'static str,
    /// Its kind.
    pub kind: Kind,
    /// Its attributes, by their names.
    pub attributes: &'static [&'static str],
}

/// The kind of a metric.
pub enum Kind {
    /// A histogram of the values that it measures, added up between two sendings, in buckets of
    /// these upper bounds, from the smallest: a value falls in the first bucket whose bound is
    /// not less than the value, or in the one after the last bound.
    Histogram(&'static [f64]),
}

impl Metric {
    /// The upper bounds of its buckets, where it is a histogram.
    pub const fn bounds(&self) -> &'static [f64] {
        match self.kind {
            Kind::Histogram(bounds) => bounds,
        }
    }
}

/// How long a try of a request that the sender sent took, from its start to its end, which is
/// the length of the try's span (SHELL-047).
pub const REQUEST_DURATION: Metric = Metric {
    name: "http.client.request.duration",
    description: "How long a try of a request to the API took.",
    unit: "s",
    kind: Kind::Histogram(&[
        0.005, 0.01, 0.025, 0.05, 0.075, 0.1, 0.25, 0.5, 0.75, 1.0, 2.5, 5.0, 7.5, 10.0,
    ]),
    attributes: &[METHOD, URL_TEMPLATE, STATUS_CODE, ERROR_TYPE],
};
