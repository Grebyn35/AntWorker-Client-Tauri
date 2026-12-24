//! The colors of the window's background, which `src-tauri/build.rs` makes of the page's tokens
//! (SHELL-107).

#[path = "../../build/canvas.rs"]
mod made;

/// The tokens of a light theme and of a dark one, whose tokens `canvas` are `light` and `dark`.
fn tokens(light: &str, dark: &str) -> String {
    format!(
        ":root,\n[data-theme=\"light\"] {{\n  --page: oklch(1 0 0);\n  {light}\n}}\n[data-theme=\"dark\"] {{\n  {dark}\n  --surface: oklch(0 0 0);\n}}\n"
    )
}

#[test]
fn shell_107_the_background_is_the_color_of_the_pages_canvas_in_each_theme() {
    for (light, dark, colors) in [
        // Each as Chromium drew it on a canvas of sRGB, the first two of the kit's own tokens.
        (
            "--canvas: oklch(0.961 0.002 247.84);",
            "--canvas: oklch(0.231 0.004 264.487);",
            [[241, 242, 243], [28, 29, 31]],
        ),
        (
            "--canvas: oklch(1 0 0);",
            "--canvas: oklch(0 0 0);",
            [[255, 255, 255], [0, 0, 0]],
        ),
        (
            "--canvas: oklch(0.628 0.2577 29.23);",
            "--canvas:oklch( 0.65 0.12 330 );",
            [[255, 0, 0], [184, 115, 178]],
        ),
        (
            "--canvas: oklch(0.1 0 0);",
            "--canvas: oklch(0.09 0.02 200);",
            [[3, 3, 3], [0, 3, 4]],
        ),
    ] {
        assert_eq!(made::canvases(&tokens(light, dark)), Ok(colors), "{light}");
    }
}

#[test]
fn shell_107_tokens_with_no_one_canvas_of_three_numbers_in_each_theme_make_no_build() {
    let canvas = "--canvas: oklch(0.9 0 0);";
    for (light, dark, why) in [
        ("", canvas, "the light theme"),
        (canvas, "", "the dark theme"),
        (canvas, "--canvas: #1c1d1f;", "the dark theme"),
        (canvas, "--canvas: oklch(23% 0.004 264);", "the dark theme"),
        (canvas, "--canvas: oklch(0.2 0.004);", "the dark theme"),
        (canvas, "--canvas: oklch(0.2 0.1 100 5);", "the dark theme"),
        (canvas, "--canvas: oklch(nan 0 0);", "the dark theme"),
        (canvas, "--canvas: oklch(0.2 inf 0);", "the dark theme"),
        (canvas, "--canvas: var(--page);", "the dark theme"),
        (
            canvas,
            "--canvas: oklch(0 0 0); --canvas: oklch(1 0 0);",
            "the dark theme",
        ),
    ] {
        let refused = made::canvases(&tokens(light, dark)).expect_err(dark);
        assert!(refused.contains(why), "{light} {dark}: {refused}");
    }
    assert!(made::canvases(canvas).is_err());
}
