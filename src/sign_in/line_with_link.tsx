// A line of words that holds a link, as the lines under the forms of the screens before the app do.

import type { ReactNode } from 'react';

/** The character that stands in Unicode for an object among the letters of a text, which no words of the area hold. */
const PLACE = '￼';

/**
 * The words of `line`, which takes what stands for the link and gives the whole line, with `link` in that
 * place, so that each language puts the link where its own order has it (UI-03).
 */
export function LineWithLink({
  line,
  link,
}: {
  readonly line: (link: string) => string;
  readonly link: ReactNode;
}) {
  const [before, after] = line(PLACE).split(PLACE);
  return (
    <>
      {before}
      {link}
      {after}
    </>
  );
}
