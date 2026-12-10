// The tabs: HeroUI's parts, whose buttons that scroll a row of tabs are named in the area's words
// (UI-03, ADR-0029).

import {
  type TabListContainerProps as HeroTabListContainerProps,
  Tabs as HeroTabs,
  type TabsProps,
} from '@heroui/react';
import { Children, type ComponentProps, cloneElement, isValidElement, type ReactNode } from 'react';
import { say } from './words';

/** The area's words for each button that scrolls a row of tabs, by the words that HeroUI gives it. */
const scrollButtonWords = new Map([
  ['Scroll tabs left', say.scrollTabsLeft],
  ['Scroll tabs right', say.scrollTabsRight],
  ['Scroll tabs up', say.scrollTabsUp],
  ['Scroll tabs down', say.scrollTabsDown],
]);

/**
 * `part` of HeroUI's box of a row of tabs, with the area's words in the place of HeroUI's where it
 * is a button that scrolls the row. A button whose words the area doesn't hold fails as it draws,
 * so that an update of HeroUI that gives those buttons other words fails the tests that draw the
 * box, before HeroUI's English reaches a screen.
 */
function named(part: ReactNode): ReactNode {
  if (!isValidElement<ComponentProps<'button'>>(part) || part.type !== 'button') {
    return part;
  }
  const heroWords = part.props['aria-label'];
  const words = heroWords === undefined ? undefined : scrollButtonWords.get(heroWords);
  if (words === undefined) {
    throw new Error(`a button of HeroUI's row of tabs has words that the area doesn't hold: ${heroWords}`);
  }
  return cloneElement(part, { 'aria-label': words });
}

/** What the box of a row of tabs takes: HeroUI's properties of it, but for `render`, and the `div`'s. */
type TabListContainerProps = Omit<HeroTabListContainerProps, 'render'> &
  Omit<ComponentProps<'div'>, keyof HeroTabListContainerProps>;

/**
 * HeroUI's box of a row of tabs, which fades the row's ends where there is more to scroll, and
 * whose buttons that scroll it are named in the area's words (COMPONENTS-025).
 */
function ListContainer(props: TabListContainerProps) {
  return (
    <HeroTabs.ListContainer
      {...props}
      render={(box) => <div {...box}>{Children.map(box.children, named)}</div>}
    />
  );
}

/** A set of tabs, each of which shows its panel, as HeroUI's parts draw them, with `ListContainer`. */
export function Tabs(props: TabsProps) {
  return <HeroTabs {...props} />;
}
Tabs.Root = Tabs;
Tabs.ListContainer = ListContainer;
Tabs.List = HeroTabs.List;
Tabs.Tab = HeroTabs.Tab;
Tabs.Indicator = HeroTabs.Indicator;
Tabs.Separator = HeroTabs.Separator;
Tabs.Panel = HeroTabs.Panel;
