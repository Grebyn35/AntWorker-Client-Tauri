// The spinner: HeroUI's part, named in the area's words (UI-03, ADR-0029).

import { Spinner as HeroSpinner, type SpinnerProps as HeroSpinnerProps } from '@heroui/react';
import type { ComponentProps } from 'react';
import { say } from './words';

/** What a spinner takes: HeroUI's properties of its part, and those of the `span` that it is. */
export type SpinnerProps = HeroSpinnerProps & Omit<ComponentProps<'span'>, keyof HeroSpinnerProps>;

/**
 * The spinner, which says that something is under way: a status, which a screen reader names by
 * the `aria-label` that a screen gives it, and by the area's `Loading` where it gives none
 * (COMPONENTS-025).
 */
export function Spinner(props: SpinnerProps) {
  return <HeroSpinner aria-label={say.loading} {...props} />;
}
Spinner.Root = Spinner;
