// The `components` area's words (UI-03): how far off a time is (UI-12), and the names that the
// sidebar and the QR code give themselves where a screen gives them none.

import { words } from './language';

/**
 * The area's words. A phrase that holds a number takes the number, which decides its form, and
 * the number as the device's region writes it.
 */
export const say = words({
  en: {
    inMinutes: (count: number, written: string) => `in ${written} ${count === 1 ? 'minute' : 'minutes'}`,
    inHours: (count: number, written: string) => `in ${written} ${count === 1 ? 'hour' : 'hours'}`,
    inDays: (count: number, written: string) => `in ${written} ${count === 1 ? 'day' : 'days'}`,
    sidebar: 'Sidebar',
    collapseSidebar: 'Collapse sidebar',
    expandSidebar: 'Expand sidebar',
    qrCode: 'QR code',
  },
});
