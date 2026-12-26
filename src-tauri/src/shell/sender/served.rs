//! What the API serves at a path of its own, such as a picture or a public file, and an answer names by
//! that path: the path as the shell reads it, as that of an operation of the copy.

use crate::contract::Uuid;
use crate::contract::operations::{OPERATIONS, Operation};

/// A path that an answer gave: that of an operation whose path ends with its one parameter, a UUID in
/// the form of RFC 9562's text, and nothing else.
pub struct Served {
    pub operation: &'static Operation,
    /// The name of the parameter of the operation's path.
    pub name: &'static str,
    pub id: Uuid,
}

impl Served {
    /// What `path` names, where it is the path of one of `operations`, each by its name, which the copy
    /// of the contract holds, with a UUID in its parameter's place ([`Uuid::of`]), and nothing more or
    /// less.
    pub fn at(path: &str, operations: &[&str]) -> Option<Self> {
        operations.iter().find_map(|name| {
            let operation = OPERATIONS
                .iter()
                .find(|operation| operation.name == *name)?;
            let (start, parameter) = operation.path.rsplit_once('{')?;
            let name = parameter.strip_suffix('}')?;
            let id = Uuid::of(path.strip_prefix(start)?)?;
            Some(Self {
                operation,
                name,
                id,
            })
        })
    }
}
