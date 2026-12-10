// The key of a keyboard: HeroUI's part, whose symbols of keys carry the area's names of the keys
// (UI-03, ADR-0029).

import {
  Kbd as HeroKbd,
  type KbdAbbrProps as HeroKbdAbbrProps,
  type KbdProps as HeroKbdProps,
} from '@heroui/react';
import type { ComponentProps } from 'react';
import { say } from './words';

/** What the symbol of a key takes: HeroUI's properties of its part, and those of the `abbr`. */
type KbdAbbrProps = HeroKbdAbbrProps & Omit<ComponentProps<'abbr'>, keyof HeroKbdAbbrProps>;

/**
 * The symbol of the key `keyValue`, such as ⌘, as keys bear it, whose title is the key's name in
 * the area's words, such as `Command`, where a screen gives it no `title` (COMPONENTS-025).
 */
function KbdAbbr(props: KbdAbbrProps) {
  return <HeroKbd.Abbr title={say.keyName(props.keyValue)} {...props} />;
}

/** What a key takes: HeroUI's properties of its part, and those of the `kbd` that it is. */
export type KbdProps = HeroKbdProps & Omit<ComponentProps<'kbd'>, keyof HeroKbdProps>;

/** A key of a keyboard, or several, as HeroUI's part draws them, with `KbdAbbr` for a symbol. */
export function Kbd(props: KbdProps) {
  return <HeroKbd {...props} />;
}
Kbd.Root = Kbd;
Kbd.Abbr = KbdAbbr;
Kbd.Content = HeroKbd.Content;
