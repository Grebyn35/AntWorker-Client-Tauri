// The `components` area's words (UI-03): how far off a time is and how large a file is (UI-12), the names that the sidebar
// and the QR code give themselves where a screen gives them none, and the words that the
// components give HeroUI's parts in the place of HeroUI's own English (ADR-0029).

import type { KbdKey } from '@heroui/react';
import { words } from './language';

/** The name of each key whose symbol a key cap shows, in English. */
const keyNames: Readonly<Record<KbdKey, string>> = {
  command: 'Command',
  shift: 'Shift',
  ctrl: 'Control',
  option: 'Option',
  enter: 'Enter',
  delete: 'Delete',
  escape: 'Escape',
  tab: 'Tab',
  capslock: 'Caps Lock',
  up: 'Up',
  right: 'Right',
  down: 'Down',
  left: 'Left',
  pageup: 'Page Up',
  pagedown: 'Page Down',
  home: 'Home',
  end: 'End',
  help: 'Help',
  space: 'Space',
  fn: 'Fn',
  win: 'Win',
  alt: 'Alt',
};

/**
 * The area's words. A phrase that holds a number takes the number, which decides its form, and
 * the number as the device's region writes it.
 */
export const say = words({
  en: {
    inMinutes: (count: number, written: string) => `in ${written} ${count === 1 ? 'minute' : 'minutes'}`,
    inHours: (count: number, written: string) => `in ${written} ${count === 1 ? 'hour' : 'hours'}`,
    inDays: (count: number, written: string) => `in ${written} ${count === 1 ? 'day' : 'days'}`,
    inBytes: (written: string) => `${written} B`,
    inKilobytes: (written: string) => `${written} KB`,
    inMegabytes: (written: string) => `${written} MB`,
    inGigabytes: (written: string) => `${written} GB`,
    sidebar: 'Sidebar',
    collapseSidebar: 'Collapse sidebar',
    expandSidebar: 'Expand sidebar',
    qrCode: 'QR code',
    loading: 'Loading',
    close: 'Close',
    noResults: 'No results found',
    keyName: (key: KbdKey) => keyNames[key],
    scrollTabsLeft: 'Scroll tabs left',
    scrollTabsRight: 'Scroll tabs right',
    scrollTabsUp: 'Scroll tabs up',
    scrollTabsDown: 'Scroll tabs down',
  },
});
