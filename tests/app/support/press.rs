//! A started app in which a test presses a link as a person would: through the driver of the
//! system's webview on Linux, and through the system's accessibility interface, which reads the
//! window as a screen reader does, on macOS and on Windows.

use std::time::Duration;

use crate::app::App;

/// How many times [`Pressing::press_link_until`] presses a link at most.
const PRESSES: usize = 3;

/// How long [`Pressing::press_link_until`] waits after a press for the line that the press makes.
const ARRIVED: Duration = Duration::from_secs(10);

/// A started app whose links a test can press. The app ends when this is dropped.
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

    /// Presses the link that reads `words`, once the window shows it.
    ///
    /// # Panics
    ///
    /// Panics where the window shows no such link within the bound, and where the link takes no
    /// press.
    pub fn press_link(&self, words: &str) {
        #[cfg(target_os = "linux")]
        self.driver.press_link(words);
        #[cfg(not(target_os = "linux"))]
        through_accessibility::press_link(self.running.id(), words);
    }

    /// Presses the link that reads `words` until the log of `app` holds a line of `event`, as a
    /// press makes one: again where the log holds none within 10 seconds of a press, and 3 times
    /// at most. On Windows, a press that the accessibility interface answers as
    /// made sometimes reaches no control of the page, whose click handler then doesn't run.
    ///
    /// # Panics
    ///
    /// Panics where the window shows no such link within the bound, where the link takes no
    /// press, and where the log holds no such line after the last press.
    pub fn press_link_until(&self, words: &str, app: &App, event: &str) {
        for _ in 0..PRESSES {
            self.press_link(words);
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

    /// Presses the link that reads `words` in the first window of the process `process`.
    ///
    /// # Panics
    ///
    /// Panics, with what the system last answered, where no press comes about within the bound.
    pub fn press_link(process: u32, words: &str) {
        let mut said = String::from("nothing");
        let pressed = try_for(|| {
            let answer = test_support::output_of(script(process, words)).ok()?;
            let answered = String::from_utf8_lossy(&answer.stdout).trim().to_owned();
            said = format!(
                "{answered} {}",
                String::from_utf8_lossy(&answer.stderr).trim()
            );
            (answered == "pressed").then_some(())
        });
        assert!(
            pressed.is_some(),
            "the window shows no link {words} to press: {said}"
        );
    }

    /// The system's own way to press the link: a script for System Events, which answers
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
      if partRole is "AXLink" then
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
    return "no such link among: " & seenText
  end tell
end tell"#
        );
        let mut command = Command::new("osascript");
        command.args(["-e", &script]);
        command
    }

    /// The system's own way to press the link: a script for UI Automation, which answers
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
$isLink = New-Object System.Windows.Automation.PropertyCondition($element::ControlTypeProperty, [System.Windows.Automation.ControlType]::Hyperlink)
$isNamed = New-Object System.Windows.Automation.PropertyCondition($element::NameProperty, '{words}')
$link = $window.FindFirst($scope::Descendants, (New-Object System.Windows.Automation.AndCondition($isLink, $isNamed)))
if ($null -eq $link) {{
  $all = $window.FindAll($scope::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
  'no such link among: ' + (($all | ForEach-Object {{ $_.Current.ControlType.ProgrammaticName + ' [' + $_.Current.Name + ']' }}) -join ' ')
  exit
}}
$link.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
'pressed'"#
        );
        let mut command = Command::new("powershell");
        command.args(["-NoProfile", "-Command", &script]);
        command
    }
}
