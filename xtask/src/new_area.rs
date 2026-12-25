//! `new-area`, which starts an area (OPS-09): its directory in the window with a page, its spec, its
//! row in the plan, and its page in the window's composition file.

use std::fs;
use std::path::Path;
use std::process::Command;

use crate::builds::read;
use crate::repo::{is_area_name, plan, specs};

/// The window's composition file, from the root.
const COMPOSITION: &str = "src/main.ts";

/// What stands in [`COMPOSITION`] at the start of the import after which the new one goes. The
/// formatter puts it in its place.
const IMPORTS: &str = "import type { Profile, WorkspaceItem } from './contract';\n";

/// A place of the window's frame for a page (NAVIGATION-003), as [`COMPOSITION`] names it in the pages
/// that it gives the window's frame.
#[derive(Debug, PartialEq, Eq)]
struct Place {
    /// The place's name.
    name: &'static str,
    /// What a page of the place is, in the plan and in the area's spec.
    page: &'static str,
    /// Where the page's entry stands, in the area's spec, with the behavior that says so.
    entry: &'static str,
    /// The name of the navigation that holds the entry, which a screen reader hears.
    navigation: &'static str,
    /// The place in the name of the area's first test.
    of_the_test: &'static str,
}

/// The places that the task takes, of which the first is the one of an area that is given none. The
/// window's frame has one more, `everyWorkspace`, whose pages are a superadmin's.
const PLACES: [Place; 3] = [
    Place {
        name: "own",
        page: "a page of the product's own",
        entry: "The sidebar of an open workspace holds, among the product's own pages (NAVIGATION-003),",
        navigation: "The fork's own pages",
        of_the_test: "the_product_s_own_pages",
    },
    Place {
        name: "workspace",
        page: "a page of the open workspace",
        entry: "The sidebar of an open workspace holds, in its section `Workspace` (NAVIGATION-003),",
        navigation: "This workspace",
        of_the_test: "the_section_workspace",
    },
    Place {
        name: "account",
        page: "a page of the account",
        entry: "The Account sidebar holds (NAVIGATION-009)",
        navigation: "Account",
        of_the_test: "the_account_sidebar",
    },
];

/// An area as the task starts it.
#[derive(Debug, PartialEq, Eq)]
pub struct NewArea {
    /// The area's name, such as `project_notes`.
    pub name: String,
    /// The title of its page, such as `Project notes`.
    pub title: String,
    /// The place of its page.
    place: &'static Place,
}

/// Reads the arguments of the task: the area's name, which is lowercase letters of ASCII, with one
/// `_` between two words ([`is_area_name`]), the title of its page, which is 1 to 40 letters, digits
/// and spaces of ASCII, the first a capital and the last no space, and the name of the page's place,
/// one of [`PLACES`], whose first it is where no place is given.
///
/// # Errors
///
/// Fails, with the form that is asked, on other than two or three arguments, and on one of another
/// form.
pub fn new_area(arguments: &[String]) -> Result<NewArea, String> {
    let (name, title, place) = match arguments {
        [name, title] => (name, title, PLACES[0].name),
        [name, title, place] => (name, title, place.as_str()),
        _ => {
            return Err(
                "just new-area takes the area's name and its page's title, as in `just new-area project_notes \"Project notes\"`, and the page's place after them, where it is another than `own`".to_owned(),
            );
        }
    };
    let Some(place) = PLACES.iter().find(|held| held.name == place) else {
        return Err(format!(
            "`{place}` is no place that the task takes: {}.",
            PLACES.each_ref().map(|held| held.name).join(", ")
        ));
    };
    if !is_area_name(name) {
        return Err(format!(
            "`{name}` is no name of an area: lowercase letters of ASCII, with one `_` between two words, as in project_notes."
        ));
    }
    let of_a_title = |letter: char| letter.is_ascii_alphanumeric() || letter == ' ';
    if title.len() > 40
        || !title.starts_with(|first: char| first.is_ascii_uppercase())
        || !title.chars().all(of_a_title)
        || title.ends_with(' ')
    {
        return Err(format!(
            "`{title}` is no title that the task takes: 1 to 40 letters, digits and spaces of ASCII, the first a capital and the last no space."
        ));
    }
    Ok(NewArea {
        name: name.clone(),
        title: title.clone(),
        place,
    })
}

impl NewArea {
    /// The area's name in the form of a type, such as `ProjectNotes`.
    fn type_name(&self) -> String {
        self.name
            .split('_')
            .map(|word| {
                let (first, rest) = word.split_at(1);
                first.to_ascii_uppercase() + rest
            })
            .collect()
    }

    /// `text` with the area's names in the place of theirs, `{area}`, `{AREA}`, `{Area}` and
    /// `{title}`, and what [`Place`] holds of its page's place in the place of `{place}`, `{a page}`,
    /// `{entry}`, `{navigation}` and `{of the test}`.
    fn filled(&self, text: &str) -> String {
        text.replace("{area}", &self.name)
            .replace("{AREA}", &self.name.to_uppercase())
            .replace("{Area}", &self.type_name())
            .replace("{title}", &self.title)
            .replace("{place}", self.place.name)
            .replace("{a page}", self.place.page)
            .replace("{entry}", self.place.entry)
            .replace("{navigation}", self.place.navigation)
            .replace("{of the test}", self.place.of_the_test)
    }

    /// The files that the task writes, each by its path from the root, with its text: those of the
    /// window, and the spec, with an empty section Contract where the plan gives the area
    /// operations or frames, as `holds_contract` says.
    fn files(&self, holds_contract: bool) -> Vec<(String, String)> {
        let contract = if holds_contract {
            "## Contract\n\nNone.\n\n"
        } else {
            ""
        };
        [
            ("src/{area}/index.ts", INDEX),
            ("src/{area}/words.ts", WORDS),
            ("src/{area}/page.tsx", PAGE),
            ("src/{area}/page.test.ts", TEST),
            ("docs/spec/{area}.md", SPEC),
        ]
        .map(|(path, text)| {
            let (imported, opened) = if self.place.name == "account" {
                ACCOUNT_OPENS
            } else {
                ("", "")
            };
            let text = text
                .replace("{contract}", contract)
                .replace("{imported}", imported)
                .replace("{opened}", opened);
            let text = self.filled(&text);
            (self.filled(path), text)
        })
        .into()
    }
}

/// Where `text`, that of `file`, holds `start` once: the place after it.
///
/// # Errors
///
/// Fails, naming `file`, where `text` holds `start` other than once.
fn after(file: &str, text: &str, start: &str) -> Result<usize, String> {
    let places: Vec<usize> = text.match_indices(start).map(|(at, _)| at).collect();
    let [at] = places.as_slice() else {
        return Err(format!(
            "{file} holds `{}` {} times, and the task writes where it stands once: nothing is changed.",
            start.trim(),
            places.len()
        ));
    };
    Ok(at + start.len())
}

/// How far `text`, which stands after a `(`, goes to the `)` that closes it.
fn to_the_close(text: &str) -> Option<usize> {
    let mut open = 0_usize;
    text.char_indices().find_map(|(at, letter)| {
        match letter {
            '(' => open += 1,
            ')' if open == 0 => return Some(at),
            ')' => open -= 1,
            _ => {}
        }
        None
    })
}

/// [`COMPOSITION`]'s text `text`, with the import of `area`'s hook, and with its call after those of
/// the list of its page's place, such as `own: pagesOf(`, on one line, which the formatter breaks
/// where it is long.
///
/// # Errors
///
/// Fails as [`after`] does, and where no `)` closes the list.
fn composed(text: &str, area: &NewArea) -> Result<String, String> {
    let list = area.filled(" {place}: pagesOf(");
    let from = after(COMPOSITION, text, &list)?;
    let to = to_the_close(&text[from..]).ok_or(format!(
        "{COMPOSITION} holds no `)` that closes `{}`: nothing is changed.",
        list.trim()
    ))?;
    let own = area.filled("use{Area}Page()");
    let calls: Vec<&str> = text[from..from + to]
        .split(',')
        .chain([own.as_str()])
        .map(str::trim)
        .filter(|call| !call.is_empty())
        .collect();
    let text = format!(
        "{}{}{}",
        &text[..from],
        calls.join(", "),
        &text[from + to..]
    );
    let imports = after(COMPOSITION, &text, IMPORTS)?;
    let import = area.filled("import { use{Area}Page } from './{area}';\n");
    Ok(format!("{}{import}{}", &text[..imports], &text[imports..]))
}

/// The plan's text `text`, with `area`'s row at the end of the table of the areas that hold nothing of
/// the contract.
///
/// # Errors
///
/// Fails as [`after`] does.
fn planned(text: &str, area: &NewArea) -> Result<String, String> {
    let header = format!("| {} |\n", plan::OTHER_HEADER.join(" | "));
    let from = after(plan::PLAN, text, &header)?;
    let rows: usize = text[from..]
        .split_inclusive('\n')
        .take_while(|line| line.starts_with('|'))
        .map(str::len)
        .sum();
    let end = from + rows;
    let row = area.filled("| `{area}` | {title}, {a page} |\n");
    Ok(format!("{}{row}{}", &text[..end], &text[end..]))
}

/// The spec README's text `text` with the link of `area` among its links to the specs, in their order,
/// where it holds none yet.
fn linked(text: &str, area: &NewArea) -> String {
    let link = area.filled("- [{area}]({area}.md)\n");
    if text.contains(&link) {
        return text.to_owned();
    }
    let after = text
        .match_indices("- [")
        .find(|(at, _)| {
            text[at + 3..]
                .split_once("](")
                .is_some_and(|(name, _)| is_area_name(name) && *name > *area.name)
        })
        .map_or(text.len(), |(at, _)| at);
    format!("{}{link}{}", &text[..after], &text[after..])
}

/// Starts the area that the arguments name at `root`, as [`started`] says, and has the window's
/// formatter put [`COMPOSITION`] and the area's directory in form.
///
/// # Errors
///
/// Fails as [`started`] does, and where the formatter fails.
pub fn run(root: &Path, arguments: &[String]) -> Result<(), String> {
    let area = started(root, arguments)?;
    formatted(root, &area)?;
    crate::output::print(&[
        area.filled("The area `{area}` has {a page}, {title}, last of `{place}` in src/main.ts, a test of it, and its spec, docs/spec/{area}.md."),
        "docs/guides/adding-an-area.md says where each next piece goes. `just checks` holds what is there.".to_owned(),
    ]);
    Ok(())
}

/// Writes what an area starts with, the one that the arguments name ([`new_area`]), at `root`: the
/// files of [`NewArea::files`], the area's link into the spec README, and its page into [`COMPOSITION`],
/// after those of its place, and where the plan is there and doesn't name the area, its
/// row at the end of the plan's table of the areas that hold nothing of the contract.
///
/// # Errors
///
/// Fails, and changes no file, where [`new_area`] does, where the area's directory in the window or
/// in the shell, its spec, or a file of the window of its name, such as `src/main.ts`, is there, and where the plan, the spec README or [`COMPOSITION`] can't
/// be read, or [`COMPOSITION`] or the plan is in a form that [`composed`] or [`planned`] can't write into. Fails,
/// too, where a file can't be written.
fn started(root: &Path, arguments: &[String]) -> Result<NewArea, String> {
    let area = new_area(arguments)?;
    // A file beside the directory, such as src/main.ts, is what `./main` leads to.
    for there in [
        "src/{area}",
        "src/{area}.ts",
        "src-tauri/src/{area}",
        "docs/spec/{area}.md",
    ] {
        let there = area.filled(there);
        if root.join(&there).exists() {
            return Err(format!(
                "{there} is there, so the name is taken, as by an area that is started already: nothing is changed."
            ));
        }
    }
    let named = match plan::read(root) {
        Some((_, failures)) if !failures.is_empty() => return Err(failures[0].to_string()),
        Some((plan, _)) => Some(plan.areas.into_iter().find(|held| held.name == area.name)),
        None => None,
    };
    let mut changed = area.files(
        named
            .as_ref()
            .is_some_and(|held| held.as_ref().is_some_and(|held| held.holds_contract)),
    );
    if matches!(named, Some(None)) {
        let text = read(&root.join(plan::PLAN))?;
        changed.push((plan::PLAN.to_owned(), planned(&text, &area)?));
    }
    let readme = read(&root.join(specs::README))?;
    changed.push((specs::README.to_owned(), linked(&readme, &area)));
    let composition = read(&root.join(COMPOSITION))?;
    changed.push((COMPOSITION.to_owned(), composed(&composition, &area)?));
    fs::create_dir_all(root.join(area.filled("src/{area}"))).map_err(|error| error.to_string())?;
    for (path, text) in changed {
        fs::write(root.join(&path), text).map_err(|error| format!("{path}: {error}"))?;
    }
    Ok(area)
}

/// Has the window's formatter, Biome of the window's packages, put [`COMPOSITION`] and `area`'s
/// directory in form, with the imports in their order.
///
/// # Errors
///
/// Fails where the formatter doesn't start or fails.
fn formatted(root: &Path, area: &NewArea) -> Result<(), String> {
    let biome = root
        .join("node_modules")
        .join("@biomejs")
        .join("biome")
        .join("bin")
        .join("biome");
    let status = Command::new("node")
        .arg(biome)
        .args(["check", "--write", COMPOSITION])
        .arg(area.filled("src/{area}"))
        .current_dir(root)
        .status()
        .map_err(|error| format!("node: {error}"))?;
    if status.success() {
        Ok(())
    } else {
        Err(format!("the formatter failed on the new files: {status}"))
    }
}

/// The area's index file.
const INDEX: &str = "// The `{area}` area's part of the window: the page {title}, {a page},
// which the window's composition file gives the window's frame.
//
// This is the area's index file (ARCH-10).

export { use{Area}Page } from './page';
";

/// The area's words.
const WORDS: &str = "// The `{area}` area's words (UI-03).

import { words } from '../components';

/** The area's words. */
export const say = words({
  en: {
    title: '{title}',
  },
});
";

/// The area's page.
const PAGE: &str = "// The page {title}, {a page} ({AREA}-001).

import type { Page } from '../navigation';
import { say } from './words';

/** The page {title}: its title. */
function {Area}() {
  return (
    <header className=\"flex min-h-9 items-center\">
      <h1 className=\"type-title m-0\">{say.title}</h1>
    </header>
  );
}

/** The page {title}, with its entry, for the window's frame's place `{place}` ({AREA}-001). */
export function use{Area}Page(): Page {
  return { key: '{area}', icon: 'AppWindow', words: say.title, page: <{Area} /> };
}
";

/// What the test of a page of the account has beside [`TEST`]: what it imports, and how it opens the
/// Account sidebar.
const ACCOUNT_OPENS: (&str, &str) = (
    "import { toAccount } from '../../tests/window/window_frame';\n",
    "  await toAccount();\n",
);

/// The area's first test, of the window as its composition file starts it, which has what
/// [`ACCOUNT_OPENS`] holds, for a page of the account, in the place of `{imported}` and `{opened}`.
const TEST: &str = "import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { read, signedIn } from '../../tests/window/start';
import { shellOfTheWindow, startTheWindow } from '../../tests/window/window';
{imported}
test('{area}_001_the_entry_of_{of the test}_opens_the_page_which_shows_its_title', async () => {
  shellOfTheWindow(read(), signedIn);
  await startTheWindow();
{opened}
  await userEvent.click(
    within(await screen.findByRole('navigation', { name: \"{navigation}\" })).getByRole('button', { name: '{title}' }),
  );

  expect(screen.getByRole('heading', { level: 1, name: '{title}' })).toBeDefined();
});
";

/// The area's spec.
const SPEC: &str = "# {title}

## Purpose

{title}: {a page}. This spec covers what is built of the area, its entry and its title.

{contract}## Boards

None.

## Behaviors

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| {AREA}-001 | {entry} the entry `{title}`, whose press opens the page, which shows its title, `{title}` | UI-02, UI-03, ARCH-12 | `{area}_001_` |

## Design

None.

## Open design questions

None.
";

#[cfg(test)]
mod tests;
