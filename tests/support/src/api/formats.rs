//! What a schema's `format` and `pattern` say of a value, as the stand-in API reads them
//! (TEST-04): a `pattern` is a regular expression of ECMA-262, as JSON Schema says, which the
//! stand-in gives the `regex` crate as that crate reads the same expression.

use regex::Regex;
use serde_json::Value;

/// What ECMA-262's `\s` matches, as the members of a class of the `regex` crate: its white space
/// and its ends of a line.
const ECMA_SPACE: &str =
    r"\t\n\x0B\x0C\r \u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF";

/// What ECMA-262's `.` matches outside a class, as a class of the `regex` crate: a character that
/// is no end of a line.
const ECMA_ANY: &str = r"[^\n\r\u2028\u2029]";

/// What follows the `\` of each escape that ECMA-262 and the `regex` crate may read differently,
/// of those that the crate reads, which [`pattern`] refuses: the negation of `\s`, `\d`, `\w` and
/// `\b` and their negations, `\p` and `\P`, `\a`, which the crate reads as a bell, `\A`, `\z`, `\<`
/// and `\>`, which it reads as assertions, and `\U`, which it reads as the number of a character.
/// ECMA-262 reads each of `\a`, `\A`, `\z`, `\<`, `\>` and `\U` as the character after the `\`, or,
/// with its flag `u`, refuses it.
const OTHER_ESCAPES: [char; 15] = [
    'S', 'd', 'D', 'w', 'W', 'b', 'B', 'p', 'P', 'a', 'A', 'z', '<', '>', 'U',
];

/// Checks `value` against the format `named`: a text of the format `uuid` is a UUID ([`is_uuid`]),
/// one of `date-time` a time of RFC 3339 ([`is_date_time`]), and a number of `int32` or `int64`
/// an integer that 32 or 64 bits hold with its sign. `binary` and `password` say nothing of a
/// value, and a format holds of a value of a type that it doesn't name.
///
/// # Errors
///
/// Fails, with why, where `value` isn't of the format, and where `named` is another format.
pub fn check_format(named: &str, value: &Value) -> Result<(), String> {
    let holds = match named {
        "uuid" => value.as_str().is_none_or(is_uuid),
        "date-time" => value.as_str().is_none_or(is_date_time),
        "int32" => value
            .as_number()
            .is_none_or(|number| number.as_i64().is_some_and(|n| i32::try_from(n).is_ok())),
        "int64" => value
            .as_number()
            .is_none_or(|number| number.as_i64().is_some()),
        "binary" | "password" => true,
        _ => {
            return Err(format!(
                "the copy's schema holds the format `{named}`, which the stand-in doesn't read"
            ));
        }
    };
    if holds {
        Ok(())
    } else {
        Err(format!("{value} is of no value of the format `{named}`"))
    }
}

/// The regular expression `written`, as ECMA-262 reads it, for the `regex` crate: the expression
/// with each `\s` as what ECMA-262's matches ([`ECMA_SPACE`]), and each `.` outside a class as
/// [`ECMA_ANY`].
///
/// # Errors
///
/// Fails, with why, where `written` holds what the two may read differently and the stand-in
/// doesn't give the crate another way: an escape of [`OTHER_ESCAPES`], a `\x` or a `\u` that a `{`
/// follows, which the crate reads as the number of a character between the braces, and in a class
/// a `[`, a `]` just after the `[` or the `[^` that opens the class, and the same of `&`, `-` or
/// `~` twice in a row. It fails, too, where it ends in a `\`, and where the crate can't read the
/// result.
pub fn pattern(written: &str) -> Result<Regex, String> {
    let differently = |what: &str| {
        Err(format!(
            "the pattern {written:?} holds {what}, which ECMA-262 and the stand-in read differently"
        ))
    };
    let mut read = String::new();
    let mut class = false;
    let mut letters = written.chars().peekable();
    while let Some(letter) = letters.next() {
        match letter {
            '\\' => match letters.next() {
                Some('s') if class => read.push_str(ECMA_SPACE),
                Some('s') => read.push_str(&format!("[{ECMA_SPACE}]")),
                Some(escaped) if OTHER_ESCAPES.contains(&escaped) => {
                    return differently(&format!("`\\{escaped}`"));
                }
                Some(escaped @ ('x' | 'u')) if letters.peek() == Some(&'{') => {
                    return differently(&format!("`\\{escaped}{{`"));
                }
                Some(escaped) => {
                    read.push('\\');
                    read.push(escaped);
                }
                None => return Err(format!("the pattern {written:?} ends in `\\`")),
            },
            '[' if class => return differently("a `[` in a class"),
            '[' => {
                class = true;
                read.push('[');
                if letters.next_if_eq(&'^').is_some() {
                    read.push('^');
                }
                if letters.peek() == Some(&']') {
                    return differently("a class that a `]` closes at once");
                }
            }
            ']' if class => {
                class = false;
                read.push(']');
            }
            '&' | '-' | '~' if class && letters.peek() == Some(&letter) => {
                return differently(&format!("`{letter}{letter}` in a class"));
            }
            '.' if !class => read.push_str(ECMA_ANY),
            other => read.push(other),
        }
    }
    Regex::new(&read)
        .map_err(|error| format!("the stand-in can't read the pattern {written:?}: {error}"))
}

/// Whether `text` is a UUID: 32 digits of hexadecimal, in groups of 8, 4, 4, 4 and 12, apart by
/// `-`.
fn is_uuid(text: &str) -> bool {
    let groups: Vec<&str> = text.split('-').collect();
    groups.iter().map(|group| group.len()).eq([8, 4, 4, 4, 12])
        && groups
            .iter()
            .all(|group| group.bytes().all(|b| b.is_ascii_hexdigit()))
}

/// Whether `text` is a `date-time` of RFC 3339, section 5.6: a date, `T`, a time of day with its
/// seconds and any fraction of them, and `Z` or an offset of hours and minutes, with `t` and `z`
/// for `T` and `Z`, as its grammar lets them be. The month is one of 12, the day one that the
/// month has in that year, the hour one of 24 and the minute one of 60, in the offset too, and the
/// second one of 60, or the 61st, which is a leap second, where the time is the last minute of a
/// day in Coordinated Universal Time (UTC).
fn is_date_time(text: &str) -> bool {
    let bytes = text.as_bytes();
    let number = |from: usize, digits: usize| -> Option<u32> {
        let digits = bytes.get(from..from + digits)?;
        digits.iter().all(u8::is_ascii_digit).then(|| {
            digits
                .iter()
                .fold(0, |number, digit| number * 10 + u32::from(digit - b'0'))
        })
    };
    let at = |index: usize, wanted: &[u8]| bytes.get(index).is_some_and(|b| wanted.contains(b));
    let (Some(year), Some(month), Some(day), Some(hour), Some(minute), Some(second)) = (
        number(0, 4),
        number(5, 2),
        number(8, 2),
        number(11, 2),
        number(14, 2),
        number(17, 2),
    ) else {
        return false;
    };
    let separated = at(4, b"-") && at(7, b"-") && at(10, b"Tt") && at(13, b":") && at(16, b":");
    let mut end = 19;
    if at(end, b".") {
        let digits = bytes
            .iter()
            .skip(end + 1)
            .take_while(|b| b.is_ascii_digit())
            .count();
        if digits == 0 {
            return false;
        }
        end += 1 + digits;
    }
    // The offset, in minutes, that the local time is ahead of UTC.
    let offset = match bytes.get(end..) {
        Some([b'Z' | b'z']) => Some(0),
        Some([sign @ (b'+' | b'-'), _, _, b':', _, _]) => number(end + 1, 2)
            .zip(number(end + 4, 2))
            .filter(|(hours, minutes)| *hours < 24 && *minutes < 60)
            .and_then(|(hours, minutes)| {
                i64::from(hours * 60 + minutes).checked_mul(if *sign == b'+' { 1 } else { -1 })
            }),
        _ => None,
    };
    let Some(offset) = offset else {
        return false;
    };
    let in_utc = (i64::from(hour * 60 + minute) - offset).rem_euclid(24 * 60);
    separated
        && (1..=12).contains(&month)
        && (1..=days_of(year, month)).contains(&day)
        && hour < 24
        && minute < 60
        && (second < 60 || (second == 60 && in_utc == 24 * 60 - 1))
}

/// How many days `month` has in `year`, of the Gregorian calendar.
fn days_of(year: u32, month: u32) -> u32 {
    match month {
        2 if year.is_multiple_of(4) && (!year.is_multiple_of(100) || year.is_multiple_of(400)) => {
            29
        }
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    }
}
