//! A buffer of bytes that may hold a secret, which grows without leaving a copy of them that
//! nothing clears (SEC-01).

use std::io;

use serde::Serialize;
use zeroize::Zeroizing;

use crate::shell::failure::FailureKind;

/// The room that a buffer takes when it is first written to, in bytes.
const FIRST_ROOM: usize = 256;

/// Bytes that may hold a secret, which are cleared when they are dropped. `Vec`'s own growth moves
/// its bytes into a larger allocation and frees the old one as it is, so this buffer grows by
/// itself: it moves its bytes into a buffer of at least twice the room, and clears the one that it
/// leaves.
#[derive(Default)]
pub struct ClearedBuffer(Zeroizing<Vec<u8>>);

impl ClearedBuffer {
    /// Adds `bytes` at the end, in a buffer of more room where they don't fit in its own.
    pub fn push(&mut self, bytes: &[u8]) {
        let needed = self.0.len().saturating_add(bytes.len());
        if needed > self.0.capacity() {
            let room = needed
                .max(self.0.capacity().saturating_mul(2))
                .max(FIRST_ROOM);
            let mut grown = Zeroizing::new(Vec::with_capacity(room));
            grown.extend_from_slice(&self.0);
            self.0 = grown;
        }
        self.0.extend_from_slice(bytes);
    }

    /// How many bytes it holds.
    pub fn len(&self) -> usize {
        self.0.len()
    }

    /// The bytes, which are cleared when they are dropped.
    pub fn bytes(self) -> Zeroizing<Vec<u8>> {
        self.0
    }

    /// The bytes as a `Vec`, which nothing clears when it is dropped, for reqwest, which takes the
    /// body of a request so.
    pub fn into_vec(mut self) -> Vec<u8> {
        std::mem::take(&mut *self.0)
    }

    /// The bytes as a text, which is cleared when it is dropped.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the bytes are no UTF-8, which it clears.
    pub fn text(mut self) -> Result<Zeroizing<String>, FailureKind> {
        String::from_utf8(std::mem::take(&mut *self.0))
            .map(Zeroizing::new)
            .map_err(|error| {
                let kind = FailureKind::of(&error.utf8_error());
                drop(Zeroizing::new(error.into_bytes()));
                kind
            })
    }
}

impl io::Write for ClearedBuffer {
    fn write(&mut self, bytes: &[u8]) -> io::Result<usize> {
        self.push(bytes);
        Ok(bytes.len())
    }

    fn flush(&mut self) -> io::Result<()> {
        Ok(())
    }
}

/// The JSON text of `value`, written into a [`ClearedBuffer`].
///
/// # Errors
///
/// Fails, with the kind of the failure, where `value` can't be written as JSON.
pub fn json_text(value: &impl Serialize) -> Result<Zeroizing<String>, FailureKind> {
    let mut text = ClearedBuffer::default();
    serde_json::to_writer(&mut text, value).map_err(|error| FailureKind::of(&error.classify()))?;
    text.text()
}
