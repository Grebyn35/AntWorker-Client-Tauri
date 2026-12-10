// The locale in which React Aria's parts write, which is that of `formatDate` (UI-03, UI-12,
// ADR-0029).

import type { ReactNode } from 'react';
import { I18nProvider } from 'react-aria-components';
import { dateLocale } from './dates';

/**
 * Holds the whole window, in which the window's composition file draws everything: each part of
 * React Aria's within it writes in the locale of `formatDate`, as it reads it when it draws, the
 * window's language with the device's region, where without it the part would write in the locale
 * of the webview's `navigator.language` (COMPONENTS-026). React Aria writes its own words for that
 * locale, such as the name of the toasts' region, and a date field's parts in its order.
 */
export function WindowLocale({ children }: { readonly children: ReactNode }) {
  return <I18nProvider locale={dateLocale()}>{children}</I18nProvider>;
}
