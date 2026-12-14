//! What the shell holds of its telemetry until it sends it (SHELL-046): the lines of its log, the
//! spans of the tries of the requests that the sender sent, and how long those tries took, added
//! up by their attributes, each within its bound.

use std::collections::{BTreeMap, VecDeque};
use std::time::{Duration, SystemTime};

use super::names::REQUEST_DURATION;
use crate::contract::operations::{Method, Operation};
use crate::shell::log::{Level, cut};

/// How many lines of the log the shell holds at most: where a line would make them more, the
/// oldest goes.
pub const LINES: usize = 512;

/// How many spans the shell holds at most: where a span would make them more, the oldest goes.
pub const SPANS: usize = 512;

/// How many series of [`REQUEST_DURATION`] the shell holds at most, each of one set of values of
/// its attributes: a measure of a set that would make them more is not held.
pub const SERIES: usize = 1024;

/// A line of the log, as the shell holds it for sending.
pub struct Line {
    pub time: SystemTime,
    pub level: Level,
    pub half: String,
    pub event: String,
    pub values: Vec<(String, String)>,
    /// The IDs of the span of the try that the line is about, where it is about one (SHELL-051).
    pub span: Option<Ids>,
}

impl Line {
    /// The line of `half`, at `time` and `level`, which says that `event` happened, with `values`,
    /// and is about no try: `half`, `event` and each of `values` cut as [`cut`] cuts each value of
    /// the line in the log (SHELL-005, SHELL-051).
    pub fn of(
        time: SystemTime,
        level: Level,
        half: &str,
        event: &str,
        values: &[(&str, &str)],
    ) -> Self {
        Self {
            time,
            level,
            half: cut(half).to_owned(),
            event: cut(event).to_owned(),
            values: values
                .iter()
                .map(|(name, value)| ((*name).to_owned(), cut(value).to_owned()))
                .collect(),
            span: None,
        }
    }
}

/// The IDs of a try's span: its trace ID, of 16 bytes, and its span's ID, of 8.
#[derive(Clone, Copy)]
pub struct Ids {
    pub trace_id: [u8; 16],
    pub span_id: [u8; 8],
}

impl Ids {
    /// The span's `traceparent`, of the version `00` of the trace context of the World Wide Web
    /// Consortium (W3C), with the flags `01`, which say that the client may have recorded the
    /// span (SHELL-056).
    pub fn traceparent(&self) -> String {
        format!("00-{}-{}-01", hex(&self.trace_id), hex(&self.span_id))
    }
}

/// The trace context of a try's answer, which its `Server-Timing` gave: its trace ID, of 32 digits
/// of hexadecimal in small letters, and its span's ID, of 16.
#[derive(Clone)]
pub struct Link {
    pub trace_id: String,
    pub span_id: String,
}

/// How a request ended, as its span and its measure say it.
#[derive(Clone, Copy)]
pub enum Ended {
    /// An answer that the copy documents as the operation's success, of the status.
    Succeeded(u16),
    /// A refusal of the status, with the code that [`super::names::ERROR_TYPE`] names it by.
    Refused { status: u16, error: &'static str },
    /// An answer of the status that the copy doesn't document.
    Undocumented(u16),
    /// No answer, with the name that [`super::names::ERROR_TYPE`] gives how none came.
    NoAnswer(&'static str),
}

impl Ended {
    /// The status of the answer to the last try, where one came.
    pub const fn status(self) -> Option<u16> {
        match self {
            Self::Succeeded(status) | Self::Refused { status, .. } | Self::Undocumented(status) => {
                Some(status)
            }
            Self::NoAnswer(_) => None,
        }
    }

    /// How the request failed, where it did, as [`super::names::ERROR_TYPE`] says.
    pub const fn error(self) -> Option<&'static str> {
        match self {
            Self::Succeeded(_) => None,
            Self::Refused { error, .. } => Some(error),
            Self::Undocumented(_) => Some("undocumented"),
            Self::NoAnswer(error) => Some(error),
        }
    }
}

/// A try of a request that the sender sent, from its start to its end.
pub struct Request {
    pub operation: &'static Operation,
    pub start: SystemTime,
    pub end: SystemTime,
    /// The try's number among the request's tries, from 1.
    pub tried: u32,
    pub ended: Ended,
    /// The trace context of the try's answer, where it gave one.
    pub link: Option<Link>,
}

/// The span of a try, with its IDs.
pub struct Span {
    pub ids: Ids,
    pub request: Request,
}

/// The values of the attributes of a series of [`REQUEST_DURATION`].
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct Series {
    pub method: &'static str,
    pub template: &'static str,
    pub status: Option<u16>,
    pub error: Option<&'static str>,
}

/// The measures of a series, added up: how many, their sum, the least and the greatest, in
/// seconds, and how many fell in each bucket of [`REQUEST_DURATION`].
pub struct Histogram {
    pub count: u64,
    pub sum: f64,
    pub min: f64,
    pub max: f64,
    pub buckets: Vec<u64>,
}

impl Histogram {
    /// No measure yet.
    fn new() -> Self {
        Self {
            count: 0,
            sum: 0.0,
            min: f64::INFINITY,
            max: 0.0,
            buckets: vec![0; REQUEST_DURATION.bounds().len() + 1],
        }
    }

    /// Adds `seconds`.
    fn add(&mut self, seconds: f64) {
        self.count = self.count.saturating_add(1);
        self.sum += seconds;
        self.min = self.min.min(seconds);
        self.max = self.max.max(seconds);
        let bucket = REQUEST_DURATION
            .bounds()
            .iter()
            .position(|bound| seconds <= *bound)
            .unwrap_or(REQUEST_DURATION.bounds().len());
        if let Some(count) = self.buckets.get_mut(bucket) {
            *count = count.saturating_add(1);
        }
    }
}

/// What the shell holds, and how many lines and spans went, and measures were not held, since it
/// last took what it held, or since it last began to hold, as it holds nothing in between.
#[derive(Default)]
pub struct Held {
    lines: VecDeque<Line>,
    spans: VecDeque<Span>,
    series: BTreeMap<Series, Histogram>,
    /// The start of the first try whose measure it holds.
    since: Option<SystemTime>,
    dropped: u64,
}

/// What the shell sends of what it held, with the start of the first try whose measure it held,
/// and the time at which it took them.
pub struct Taken {
    pub lines: Vec<Line>,
    pub spans: Vec<Span>,
    pub series: Vec<(Series, Histogram)>,
    pub from: SystemTime,
    pub to: SystemTime,
    pub dropped: u64,
}

impl Held {
    /// Holds `line`, in place of the oldest where it holds [`LINES`].
    pub fn line(&mut self, line: Line) {
        if self.lines.len() >= LINES {
            self.lines.pop_front();
            self.dropped = self.dropped.saturating_add(1);
        }
        self.lines.push_back(line);
    }

    /// Holds `span`, in place of the oldest where it holds [`SPANS`], and the measure of its try,
    /// where it holds fewer than [`SERIES`] series or one of the try's.
    pub fn request(&mut self, span: Span) {
        let request = &span.request;
        let series = Series {
            method: method(request.operation.method),
            template: request.operation.path,
            status: request.ended.status(),
            error: request.ended.error(),
        };
        let seconds = request
            .end
            .duration_since(request.start)
            .unwrap_or(Duration::ZERO)
            .as_secs_f64();
        if self.series.len() < SERIES || self.series.contains_key(&series) {
            self.since.get_or_insert(request.start);
            self.series
                .entry(series)
                .or_insert_with(Histogram::new)
                .add(seconds);
        } else {
            self.dropped = self.dropped.saturating_add(1);
        }
        if self.spans.len() >= SPANS {
            self.spans.pop_front();
            self.dropped = self.dropped.saturating_add(1);
        }
        self.spans.push_back(span);
    }

    /// Takes what the shell holds, at `now`, and holds nothing from then on.
    pub fn take(&mut self, now: SystemTime) -> Taken {
        let held = std::mem::take(self);
        Taken {
            lines: held.lines.into(),
            spans: held.spans.into(),
            series: held.series.into_iter().collect(),
            from: held.since.unwrap_or(now),
            to: now,
            dropped: held.dropped,
        }
    }
}

/// `bytes` in hexadecimal digits of small letters.
pub fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|byte| format!("{byte:02x}")).collect()
}

/// The name of `method`, as a request carries it.
pub const fn method(method: Method) -> &'static str {
    match method {
        Method::Get => "GET",
        Method::Post => "POST",
        Method::Put => "PUT",
        Method::Patch => "PATCH",
        Method::Delete => "DELETE",
    }
}
