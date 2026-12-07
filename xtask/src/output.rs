//! The one module of the checks that prints.

/// Prints each of `lines` on a line of the standard output.
#[expect(
    clippy::print_stdout,
    reason = "the checks report on the standard output, from here alone"
)]
pub fn print(lines: &[String]) {
    for line in lines {
        println!("{line}");
    }
}
