# ADR-0024: The window speaks English, and its words are kept apart from its code

## Context

The design's boards give every word of the screens in English. UI-03 had the words of a screen written in the screen's code, and no document said whether a product could show its screens in another language, or how.

A product that wants a second language, with the words in each screen's code, finds and rewrites every sentence of every screen. With the words kept apart from the code from the first screen, it gives each area's words in the new language and changes no screen. The cost of keeping them apart is a name for each word in the code where the text would stand, and it is smallest before the first screen is written.

Dates and times already follow the device's region (UI-12). The words that say how far off a time is, such as "in 6 days", are words like the rest.

The alternatives were:

- English alone, with each screen's words in its own code, which leaves a second language to a change of every screen;
- several languages from the start, with the app following the system's language, which ships words that the design never gave and that nobody of the template's reads.

## Decision

The repository's owner decided it on 2026-12-08.

- **The template ships one language, English,** in the boards' words.
- **Every word that the window shows is kept apart from the code that shows it:** in its area's words, which the area's code reads through one function, which `components` holds since the components show words of their own too (UI-03).
- **A product adds a language by giving each area's words in it,** and by choosing in that one function which language shows, which the page's language follows. No screen changes for it.

## Consequences

- The fourth step builds the function with the first component that shows a word, and every screen after it reads its words through the function.
- A behavior of a spec states a screen's words in English, as its boards give them (DOC-14), and a test reads those words.
- The template carries no choice of a language and no words but English: a product that adds a language builds that choice, and its own words.
- The plain line that says an update is ready, which the window shows from the third step until the fifth step replaces it, keeps its words in its own code, since it comes before the function (UI-03).

## Status

Accepted.
