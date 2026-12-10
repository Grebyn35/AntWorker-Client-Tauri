# ADR-0029: The words that React Aria writes itself stay its own, in the window's language

## Context

This decision changes one point of ADR-0024, "Every word that the window shows is kept apart from the code that shows it", for one kind of word, and leaves the rest of ADR-0024 standing.

The components stand on HeroUI's parts, whose behavior is React Aria Components' (ADR-0028), and both write words of their own, which no area's words hold. Read in `@heroui/react` 3.2.9 and `react-aria` 3.54.0:

- **HeroUI's** are English, written into its code: the spinner's name, `Loading`, which a toast that waits shows too; the name of the button that closes a dialog or a confirmation, `Close`; the empty state's `No results found`, where it is given nothing to show; the names of the keys whose symbols a key cap shows, such as `Command` as the title of ⌘; and the names of the buttons that scroll a row of tabs, such as `Scroll tabs left`. A screen can give each but the toast's spinner and the buttons of a row of tabs its own words through a property, which HeroUI's part then shows in the place of its own.
- **React Aria's** are those that it writes for the locale that it is given: from the languages that it carries, such as the name of the toasts' region, `1 notification.`, the name of the search field's button that clears it, `Clear search`, and that of a toast's close button, `Close`; and, for the names of a date field's parts, such as `year`, from the webview's own data of the locale, through `Intl.DisplayNames`. For a language that it doesn't carry, it writes the words of its tables in American English. Where nothing gives it a locale, it takes that of the webview's `navigator.language`: in a window test whose webview's language is Swedish, the three words above read `1 meddelande.`, `Rensa sökning` and `Stäng`.

The alternatives were:

- every word of both from the area's words: React Aria's code reads its words from its own tables, so the window would hold a copy of those tables for each language, which each update of React Aria that changes a word would leave behind;
- HeroUI's words left as HeroUI writes them, as React Aria's are: a product that adds a language would show those in English, in a window whose other words are in the new language.

## Decision

The repository's owner decided it on 2026-12-10.

- **HeroUI's English words are the `components` area's own:** each component that stands on a part which writes them gives the part the area's words in their place, through the one function for words (UI-03).
- **The words that React Aria writes itself stay React Aria's,** and UI-03 names them as an exception: React Aria writes them for the locale that the provider below gives it, as the Context says.
- **One provider holds the whole window,** `WindowLocale`, in `src/components/`, which gives React Aria the locale of the one function that writes a date or a time: the window's language, with the device's region (UI-12). The window's composition file draws everything inside it, so that React Aria writes in the window's language, and a date field's parts in the region's order, and not in the webview's language.

## Consequences

- A product that adds a language gives the `components` area's words in it too, as each other area's. The words of React Aria's tables follow the window's language where React Aria carries it, and are American English where it doesn't, and the names of a date field's parts follow the webview's data of the locale.
- A test that reads one of HeroUI's words reads the same English that HeroUI's part writes: that a component gives the part the area's words is UI-03's, which a review checks.
- The row of tabs finds the area's words for its buttons by HeroUI's own words, so an update of HeroUI that changes those makes the row fail as it draws, and the tests that draw it with it.

## Status

Accepted.
