//! The page's own spinner beside the one that the window's code draws, read through a driver, on
//! Linux and on Windows (ADR-0068).

use app_support::{App, Driver, api_port, wait_for};
use serde_json::{Value, json};
use test_support::{Reply, StandInApi};

/// The window's page as the repository holds it, whose own spinner the build leaves as it is.
const PAGE: &str = include_str!("../../../../index.html");

/// What a script reads of a spinner: where its middle is, how large it is, which a turn of it
/// doesn't change, and each property that draws it, its border by each side's, with the background
/// that it stands on. While the system's setting reduces motion, as on CI's Windows,
/// the spinner stands still, by whichever of its properties of motion, which it then leaves out.
const LOOK: &str = "const look = (spinner, on) => {
  const { x, y, width, height } = spinner.getBoundingClientRect();
  const middle = [x + width / 2, y + height / 2].map(Math.round);
  const style = getComputedStyle(spinner);
  const moves = ['animationName', 'animationDuration', 'animationTimingFunction', 'animationIterationCount'];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sides = ['Top', 'Right', 'Bottom', 'Left'].flatMap((side) =>
    ['Width', 'Style', 'Color'].map((part) => 'border' + side + part));
  const drawn = ['display', ...sides, 'borderRadius', 'color', 'opacity', ...(still ? [] : moves)];
  return [middle, spinner.offsetWidth, spinner.offsetHeight, getComputedStyle(on).backgroundColor, ...drawn.map((name) => style[name])];
};";

#[test]
fn startup_034_the_pages_own_spinner_is_the_start_up_screens_in_place_and_look_in_each_theme() {
    // An API that doesn't answer the start's first read, so that the start-up screen stays.
    let api = StandInApi::start_on(api_port());
    api.reply("GET /v1/capabilities", Reply::silent());
    for theme in ["light", "dark"] {
        let app = App::built();
        app.keep_device_store(json!({ "theme": theme }).to_string().as_bytes());
        let driver = Driver::start(&app);
        let loaded = wait_for("the start-up screen shows its spinner", || {
            let look = driver.run(&format!(
                "{LOOK} const spinner = document.querySelector('#app [role=status].spinner');
                 return spinner && look(spinner, spinner.parentElement);"
            ));
            (look != Value::Null).then_some(look)
        });

        let own = driver.run(&format!(
            "{LOOK} const page = new DOMParser().parseFromString({}, 'text/html');
             const start = page.querySelector('#app > .page-start');
             document.body.append(start);
             const own = look(start.querySelector('.spinner'), start);
             start.remove();
             return own;",
            json!(PAGE)
        ));

        assert_eq!(own, loaded, "{theme}");
        assert_eq!(own[1], json!(20), "{own}");
        // The width of the first side, so that the border is read and not an empty text.
        assert_eq!(own[5], json!("2px"), "{own}");
    }
}
