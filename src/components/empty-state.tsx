// The empty state: HeroUI's part, which writes the area's words where a screen gives it none
// (UI-03, ADR-0029).

import { EmptyState as HeroEmptyState, type EmptyStateProps as HeroEmptyStateProps } from '@heroui/react';
import type { ComponentProps } from 'react';
import { say } from './words';

/** What an empty state takes: HeroUI's properties of its part, and those of the `div` that it is. */
export type EmptyStateProps = HeroEmptyStateProps & Omit<ComponentProps<'div'>, keyof HeroEmptyStateProps>;

/**
 * What a list shows while it holds nothing: what a screen gives it, and the area's
 * `No results found` where that is nothing, as HeroUI's part reads nothing (COMPONENTS-025).
 */
export function EmptyState({ children, ...props }: EmptyStateProps) {
  return <HeroEmptyState {...props}>{children || say.noResults}</HeroEmptyState>;
}
EmptyState.Root = EmptyState;
