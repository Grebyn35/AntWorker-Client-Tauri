//! What the checks read of the repository's documents: the rules, the areas, the architecture
//! decision records (ADRs) and the specs.

pub mod adrs;
pub mod plan;
pub mod specs;
pub mod standards;

use std::path::Path;

use crate::failure::Failure;

/// Whether `name` has the form of an area's name: lowercase letters, in words that `_` joins.
pub fn is_area_name(name: &str) -> bool {
    !name.is_empty()
        && name
            .split('_')
            .all(|word| !word.is_empty() && word.chars().all(|c| c.is_ascii_lowercase()))
}

/// The areas: those that the two tables of [`plan::AREAS`] in [`plan::PLAN`] name, where that
/// file exists, and otherwise the area of each spec ([`specs::read`]).
pub fn areas(root: &Path, files: &[String]) -> (Vec<String>, Vec<Failure>) {
    match plan::read(root) {
        Some((plan, failures)) => (
            plan.areas.into_iter().map(|area| area.name).collect(),
            failures,
        ),
        None => {
            let (specs, failures) = specs::read(root, files);
            (specs.into_iter().map(|spec| spec.area).collect(), failures)
        }
    }
}
