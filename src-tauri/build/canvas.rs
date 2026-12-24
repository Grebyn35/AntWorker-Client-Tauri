//! The color of the window's background in each theme, which `build.rs` makes of the tokens of the
//! page's look, so that the window that shows before the page does has the page's own.

/// The token whose color the window's background has, as it stands in the tokens.
const CANVAS: &str = "--canvas:";

/// What starts the dark theme's tokens, after the light theme's.
const DARK: &str = "[data-theme=\"dark\"] {";

/// The colors of the token `canvas` of `tokens`, the text of `src/components/tokens.css`, in the
/// light theme and in the dark, each as its red, green and blue of sRGB.
///
/// # Errors
///
/// Fails, with why, where `tokens` holds no start of the dark theme's tokens, where a theme's
/// tokens hold no `canvas`, or more than one, and where one is not written as `oklch(L C H)`, each
/// of the three a number, such as `oklch(0.961 0.002 247.84)`.
pub fn canvases(tokens: &str) -> Result<[[u8; 3]; 2], String> {
    let (light, dark) = tokens
        .split_once(DARK)
        .ok_or("the tokens hold no block `[data-theme=\"dark\"] {`")?;
    Ok([canvas(light, "light")?, canvas(dark, "dark")?])
}

/// The color of the one token `canvas` of `tokens`, the tokens of the theme `theme`.
fn canvas(tokens: &str, theme: &str) -> Result<[u8; 3], String> {
    let mut held = tokens
        .split(CANVAS)
        .skip(1)
        .filter_map(|rest| rest.split(';').next());
    let (Some(value), None) = (held.next(), held.next()) else {
        return Err(format!("the {theme} theme holds no one token `{CANVAS}`"));
    };
    let unread = || {
        format!(
            "the {theme} theme's `{CANVAS}{value}` is no `oklch(L C H)` of three numbers, which the window's background is made of"
        )
    };
    let numbers = value
        .trim()
        .strip_prefix("oklch(")
        .and_then(|rest| rest.strip_suffix(')'))
        .ok_or_else(unread)?
        .split_whitespace()
        // `parse` takes `nan` and `inf` too, which are no numbers of a color.
        .map(|number| number.parse::<f64>().ok().filter(|read| read.is_finite()))
        .collect::<Option<Vec<_>>>()
        .ok_or_else(unread)?;
    let [lightness, chroma, hue] = numbers.as_slice() else {
        return Err(unread());
    };
    Ok(srgb(*lightness, *chroma, *hue))
}

/// The red, green and blue of sRGB of the color of Oklch, by the matrices of CSS Color 4, each
/// kept within what sRGB holds.
#[expect(
    clippy::many_single_char_names,
    reason = "the names of the axes of the two color spaces"
)]
fn srgb(lightness: f64, chroma: f64, hue: f64) -> [u8; 3] {
    let (sin, cos) = hue.to_radians().sin_cos();
    let (a, b) = (chroma * cos, chroma * sin);
    let l = (lightness + 0.396_337_777_4 * a + 0.215_803_757_3 * b).powi(3);
    let m = (lightness - 0.105_561_345_8 * a - 0.063_854_172_8 * b).powi(3);
    let s = (lightness - 0.089_484_177_5 * a - 1.291_485_548 * b).powi(3);
    [
        4.076_741_662_1 * l - 3.307_711_591_3 * m + 0.230_969_929_2 * s,
        -1.268_438_004_6 * l + 2.609_757_401_1 * m - 0.341_319_396_5 * s,
        -0.004_196_086_3 * l - 0.703_418_614_7 * m + 1.707_614_701 * s,
    ]
    .map(encoded)
}

/// The value of sRGB, from 0 to 255, of `linear`, the light of a color, from 0 to 1.
fn encoded(linear: f64) -> u8 {
    let light = if linear <= 0.003_130_8 {
        12.92 * linear
    } else {
        1.055 * linear.powf(1.0 / 2.4) - 0.055
    };
    let value = light * f64::from(u8::MAX);
    (0..u8::MAX)
        .find(|whole| value < f64::from(*whole) + 0.5)
        .unwrap_or(u8::MAX)
}
