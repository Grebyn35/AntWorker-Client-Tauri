//! A started app in which a test presses a button as a person would: through the driver of the
//! system's webview on Linux, and through the system's accessibility interface, which reads the
//! window as a screen reader does, on macOS and on Windows.

use std::time::Duration;

use crate::app::App;

/// How many times [`Pressing::press_button_until`] presses a button at most.
const PRESSES: usize = 3;

/// How long [`Pressing::press_button_until`] waits after a press for the line that the press makes.
const ARRIVED: Duration = Duration::from_secs(10);

/// A started app whose buttons a test can press. The app ends when this is dropped.
pub struct Pressing {
    #[cfg(target_os = "linux")]
    driver: crate::driver::Driver,
    #[cfg(not(target_os = "linux"))]
    running: crate::app::Running,
}

impl Pressing {
    /// Starts `app`.
    ///
    /// # Panics
    ///
    /// Panics where the app doesn't start.
    #[must_use]
    pub fn start(app: &App) -> Self {
        #[cfg(target_os = "linux")]
        return Self {
            driver: crate::driver::Driver::start(app),
        };
        #[cfg(not(target_os = "linux"))]
        return Self {
            running: app.start(),
        };
    }

    /// Presses the button that reads `words`, once the window shows it.
    ///
    /// # Panics
    ///
    /// Panics where the window shows no such button within the bound.
    pub fn press_button(&self, words: &str) {
        #[cfg(target_os = "linux")]
        self.driver.press_button(words);
        #[cfg(not(target_os = "linux"))]
        through_accessibility::press_button(self.running.id(), words);
    }

    /// Presses the button that reads `words` until the log of `app` holds a line of `event`,
    /// which the press makes: again where no such line comes within 10 seconds of a press, and 3
    /// times at most. On Windows, a press that the accessibility interface answers as
    /// made sometimes reaches no button of the page, whose click handler then doesn't run.
    ///
    /// # Panics
    ///
    /// Panics where the window shows no such button within the bound, and where no press makes
    /// the line.
    pub fn press_button_until(&self, words: &str, app: &App, event: &str) {
        for _ in 0..PRESSES {
            self.press_button(words);
            let arrived = test_support::try_for(ARRIVED, || {
                app.log_lines()
                    .iter()
                    .any(|line| line["event"] == event)
                    .then_some(())
            });
            if arrived.is_some() {
                return;
            }
        }
        panic!("no press of {words} made a line of {event}, of {PRESSES} presses");
    }
}

#[cfg(not(target_os = "linux"))]
mod through_accessibility {
    use std::process::Command;

    use crate::app::try_for;

    /// Presses the button that reads `words` in the first window of the process `process`.
    ///
    /// # Panics
    ///
    /// Panics, with what the system last answered, where no press comes about within the bound.
    pub fn press_button(process: u32, words: &str) {
        let mut said = String::from("nothing");
        let pressed = try_for(|| {
            let answer = script(process, words).output().ok()?;
            let answered = String::from_utf8_lossy(&answer.stdout).trim().to_owned();
            said = format!(
                "{answered} {}",
                String::from_utf8_lossy(&answer.stderr).trim()
            );
            (answered == "pressed").then_some(())
        });
        assert!(
            pressed.is_some(),
            "the window shows no button {words} to press: {said}"
        );
    }

    /// The system's own way to press the button: a script for System Events, which answers
    /// `pressed`, or the roles of what it found in the window.
    #[cfg(target_os = "macos")]
    fn script(process: u32, words: &str) -> Command {
        let script = format!(
            r#"tell application "System Events"
  tell (first process whose unix id is {process})
    set frontmost to true
    set seenText to ""
    set allParts to entire contents of window 1
    repeat with onePart in allParts
      set thePart to contents of onePart
      set partRole to ""
      try
        set partRole to (role of thePart) as text
        set seenText to seenText & partRole & " "
      end try
      if partRole is "AXButton" then
        set partWords to ""
        try
          set partWords to partWords & (name of thePart as text) & "|"
        end try
        try
          set partWords to partWords & (title of thePart as text) & "|"
        end try
        try
          set partWords to partWords & (description of thePart as text) & "|"
        end try
        set seenText to seenText & "[" & partWords & "] "
        if partWords contains "{words}" then
          click thePart
          return "pressed"
        end if
      end if
    end repeat
    return "no such button among: " & seenText
  end tell
end tell"#
        );
        let mut command = Command::new("osascript");
        command.args(["-e", &script]);
        command
    }

    /// The system's own way to press the button: a script for UI Automation, which answers
    /// `pressed`, or the kinds and the names of what it found in the window. Windows PowerShell
    /// prints the exception of a method that throws to the standard error and goes on to the
    /// next statement, so the script stops at its first error, and a press whose `Invoke` throws
    /// answers no `pressed`.
    #[cfg(windows)]
    fn script(process: u32, words: &str) -> Command {
        let script = format!(
            r#"$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$element = [System.Windows.Automation.AutomationElement]
$scope = [System.Windows.Automation.TreeScope]
$ofProcess = New-Object System.Windows.Automation.PropertyCondition($element::ProcessIdProperty, {process})
$window = $element::RootElement.FindFirst($scope::Children, $ofProcess)
if ($null -eq $window) {{ 'no window of the process'; exit }}
$isButton = New-Object System.Windows.Automation.PropertyCondition($element::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)
$isNamed = New-Object System.Windows.Automation.PropertyCondition($element::NameProperty, '{words}')
$button = $window.FindFirst($scope::Descendants, (New-Object System.Windows.Automation.AndCondition($isButton, $isNamed)))
if ($null -eq $button) {{
  $all = $window.FindAll($scope::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
  'no such button among: ' + (($all | ForEach-Object {{ $_.Current.ControlType.ProgrammaticName + ' [' + $_.Current.Name + ']' }}) -join ' ')
  exit
}}
$button.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
'pressed'"#
        );
        let mut command = Command::new("powershell");
        command.args(["-NoProfile", "-Command", &script]);
        command
    }
}
