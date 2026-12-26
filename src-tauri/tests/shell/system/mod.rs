//! What the shell keeps in the system that the app runs on, puts there and opens there: the store
//! of secrets, the clipboard, the browser and the program that shows a folder. Each test asks the system itself, through the
//! `Device` that the app has, and changes what the person at the device has of it, such as what
//! they last copied. So each is marked `#[ignore]`, and `just device-test` alone runs them, one at
//! a time (TEST-02, ADR-0059).

mod clipboard;
mod folders;
mod pages;
mod secrets;
