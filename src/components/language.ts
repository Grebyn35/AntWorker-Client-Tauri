// The language that the window shows, and the one function through which an area's code reads its
// words in it (UI-03, ADR-0024).

/** The languages that the window's words are given in. A product that adds a language adds it here. */
type Language = 'en';

/** The language that the window shows, which the page is in too. A product chooses it here. */
export const language = 'en' satisfies Language;

/** A phrase of an area's words: its text, or, where it holds a value, what writes it with the value. */
type Phrase = string | ((...values: never[]) => string);

/**
 * The phrases of an area's words in the language that the window shows, of `each`, which holds
 * them in each language of `Language`. The phrases of each other language have the names of those
 * of the language that the window shows, each with the same type, so the compiler refuses a
 * language that lacks one, holds one more, or gives one another type. An area's words are the
 * phrases that this gives, which its code reads.
 */
export function words<Phrases extends Readonly<Record<string, Phrase>>>(
  each: { readonly [Shown in typeof language]: Phrases } & {
    readonly [Other in Exclude<Language, typeof language>]: NoInfer<Phrases>;
  },
): Phrases {
  return each[language];
}
