// The link: HeroUI's part, which waits after its own press as the button does (ADR-0066).

import { Link as HeroLink, type LinkProps as HeroLinkProps } from '@heroui/react';
import { keepFocus } from './keep-focus';

/** What a press of React Aria's link calls beside `onPress`. */
type OtherHandlers = 'onClick' | 'onPressStart' | 'onPressEnd' | 'onPressChange' | 'onPressUp';

/**
 * What a link takes: HeroUI's properties, but for `render`, which the link gives itself, for
 * `href`, since a link of the window does what its press asks for and leads to no address, and for
 * the handlers of a press other than `onPress`.
 */
export interface LinkProps extends Omit<HeroLinkProps, 'render' | 'href' | OtherHandlers> {
  /** Whether the link waits, as while the request that its press sent is under way: until then, it takes no press. */
  readonly isWaiting?: boolean;
}

/**
 * A link in a line of words. While `isWaiting` holds, it takes no press, with the look of a link
 * that is disabled, but keeps the focus that it has, also where it is clicked, and a screen reader
 * hears it as a link that takes no press (COMPONENTS-043).
 */
export function Link({ isWaiting = false, onPress, ...props }: LinkProps) {
  if (isWaiting) {
    return (
      <HeroLink
        {...props}
        onMouseDown={keepFocus}
        render={(link) => <span {...link} aria-disabled={true} data-waiting={true} />}
      />
    );
  }
  return <HeroLink {...props} {...(onPress === undefined ? {} : { onPress })} />;
}
Link.Root = Link;
Link.Icon = HeroLink.Icon;
