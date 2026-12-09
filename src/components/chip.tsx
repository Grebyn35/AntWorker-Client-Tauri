// The chip: Beautiful UI's, from its commit `44a274e` (ADR-0028).

import type { ReactNode } from 'react';
import { cn } from './cn';

const tones = {
  neutral: 'bg-inset text-ink-2',
  accent: 'bg-accent-tint text-accent-ink',
  orange: 'bg-orange-tint text-orange',
} as const;

/** What a chip takes: what it holds, its tone, `neutral` where none is given, and its classes. */
export interface ChipProps {
  readonly children: ReactNode;
  readonly tone?: keyof typeof tones;
  /** Classes that the chip's own give way to where they set the same property (`cn`). */
  readonly className?: string;
}

/** A token of code in a sentence, such as the name of a field or a value, in the mono typeface. */
export function Chip({ children, tone = 'neutral', className }: ChipProps) {
  return (
    <code
      className={cn(
        'inline rounded-md px-1.5 py-0.5 font-mono text-[12px] leading-none align-[-1px]',
        tones[tone],
        className,
      )}
    >
      {children}
    </code>
  );
}
