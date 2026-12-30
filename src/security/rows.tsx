// The card of rows that each section of the page Security draws, and what stands in the place of a
// section that is read, or that couldn't be (`Acct-03-Security.dc.html`, `Dlg-11-Pages-that-load.dc.html`).

import type { ReactNode, RefObject } from 'react';
import { Button, type ButtonProps, Link, Skeleton } from '../components';
import { type LostFocus, Section, useLosesFocus } from '../shell';
import { say } from './words';

/** The card that holds the rows `children`, a list, no wider than the board has it. */
export function Rows({ children }: { readonly children: ReactNode }) {
  return <ul className="flex max-w-[560px] flex-col rounded-card bg-surface shadow-card">{children}</ul>;
}

/** What a row takes: its icon, what it is of, what holds of that, and its buttons. */
interface RowProps {
  readonly icon: ReactNode;
  readonly name: string;
  readonly line: string;
  readonly children: ReactNode;
}

/** A row of the card: its name over its line, beside its icon, and its buttons at the end. */
export function Row({ icon, name, line, children }: RowProps) {
  return (
    <li className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1.5 border-line py-2.5 pr-3 pl-3.5 not-first:border-t">
      <span aria-hidden="true" className="flex text-ink-2">
        {icon}
      </span>
      <span className="flex min-w-[160px] flex-1 flex-col [overflow-wrap:anywhere]">
        <span className="type-body text-ink">{name}</span>
        <span className="type-table text-ink-2">{line}</span>
      </span>
      <span className="flex items-center gap-1">{children}</span>
    </li>
  );
}

/** What a button of a row takes: a small button's properties, and what holds its focus as it goes. */
interface RowButtonProps extends Omit<ButtonProps, 'size' | 'ref'> {
  readonly focus: LostFocus;
  /** Takes the button as it is drawn, and `null` as it goes, where the section gives it focus. */
  readonly drawn?: (button: HTMLButtonElement | null) => void;
}

/** A button of a row, which tells `focus` where it goes while it holds focus. */
export function RowButton({ focus, drawn, ...button }: RowButtonProps) {
  const own = useLosesFocus(focus);
  return (
    <Button
      ref={(shown: HTMLButtonElement | null) => {
        own.current = shown;
        drawn?.(shown);
      }}
      size="sm"
      {...button}
    />
  );
}

/** Still bars in the shape of a section of `rows` rows, while it is read, of which a screen reader hears nothing (UI-08). */
export function SectionBars({ rows }: { readonly rows: number }) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3 border-line border-t py-5">
      <Skeleton animationType="none" className="h-3 w-[140px] rounded-pill" />
      {Array.from({ length: rows }, (_, row) => (
        <div key={String(row)} className="flex h-9 max-w-[560px] items-center justify-between gap-3">
          <Skeleton animationType="none" className="h-2.5 w-[180px] rounded-pill" />
          <Skeleton animationType="none" className="h-6 w-20 rounded-pill" />
        </div>
      ))}
    </div>
  );
}

/** What stands in the place of a section that couldn't be read. */
interface UnreadSectionProps {
  /** The section's heading. */
  readonly title: string;
  /** The line that says what couldn't be read. */
  readonly line: string;
  readonly onTryAgain: () => void;
  /** What holds the focus that the link takes with it at its press. */
  readonly focus: LostFocus;
  /** Takes the link, to which the page gives focus as the section's first control. */
  readonly first: RefObject<HTMLElement | null>;
}

/** The section of what couldn't be read: its line, as an alert, with the link that reads it again (SECURITY-004). */
export function UnreadSection({ title, line, onTryAgain, focus, first }: UnreadSectionProps) {
  const own = useLosesFocus<HTMLAnchorElement>(focus);
  return (
    <Section title={title}>
      <p className="type-ui m-0 text-ink-2">
        <span role="alert">{line}</span>{' '}
        <Link
          ref={(shown: HTMLAnchorElement | null) => {
            own.current = shown;
            first.current = shown;
          }}
          onPress={onTryAgain}
        >
          {say.tryAgain}
        </Link>
      </p>
    </Section>
  );
}
