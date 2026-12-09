// The status pill: Beautiful UI's, from its commit `44a274e` (its file
// components/atoms/StatusPill.tsx), a rounded label of a status, in the color of its tone, with a
// dot of that color (ADR-0028).

import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { cn } from './cn';

const statusPillVariants = cva(
  'inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium leading-none',
  {
    variants: {
      tone: {
        green: 'bg-green-tint text-green',
        orange: 'bg-orange-tint text-orange',
        red: 'bg-red-tint text-red',
        accent: 'bg-accent-tint text-accent-ink',
        neutral: 'bg-inset text-ink-2',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
);

type Tone = NonNullable<VariantProps<typeof statusPillVariants>['tone']>;

/** The color of the dot of each tone: the dot is an element of its own. */
const dotColor: Record<Tone, string> = {
  green: 'bg-green',
  orange: 'bg-orange',
  red: 'bg-red',
  accent: 'bg-accent',
  neutral: 'bg-ink-3',
};

/** What a status pill takes: its words, its tone, `neutral` where none is given, and its dot. */
export interface StatusPillProps {
  readonly children: ReactNode;
  readonly tone?: Tone;
  /** Whether the dot shows, which it does where this is not given: color is never the only sign. */
  readonly dot?: boolean;
  /** Classes that the pill's own give way to where they set the same property (`cn`). */
  readonly className?: string;
}

/** A status in a pill of its tone's color, such as `Active` in green, after a dot of that color. */
export function StatusPill({ tone = 'neutral', children, dot = true, className }: StatusPillProps) {
  return (
    <span className={cn(statusPillVariants({ tone }), className)}>
      {dot && <span className={cn('size-1.5 rounded-full', dotColor[tone])} />}
      {children}
    </span>
  );
}
