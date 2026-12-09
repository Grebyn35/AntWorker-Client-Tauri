import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * The class names of `names` in one text, where a later class of Tailwind's takes the place of an
 * earlier one that sets the same property, so that the classes that a screen gives a component
 * win over the component's own.
 */
export function cn(...names: ClassValue[]): string {
  return twMerge(clsx(names));
}
