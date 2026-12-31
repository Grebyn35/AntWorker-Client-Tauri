// A section of a page that is made of sections, as `Acct-01-Profile.dc.html`,
// `Acct-03-Security.dc.html` and `App-09-Settings.dc.html` draw each: its heading under a line.

import { type ReactNode, useId } from 'react';

/** The section whose heading is `title`, which names it, with what it holds under it. */
export function Section({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  const heading = useId();
  return (
    <section aria-labelledby={heading} className="flex flex-col gap-2.5 border-line border-t py-5">
      <h2 id={heading} className="type-label-strong m-0">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** A line of a section that says what the section is for, no wider than the boards have it. */
export function SectionLine({ children }: { readonly children: ReactNode }) {
  return <p className="type-ui m-0 max-w-[520px] text-ink-2">{children}</p>;
}
