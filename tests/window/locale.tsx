// What the window tests of the locale in which React Aria's parts write share (TEST-07): a webview
// whose language is Swedish, and a date field, with how a test reads the names of its parts.

import { screen } from '@testing-library/dom';
import { act } from 'react';
import { useLocale } from 'react-aria-components';
import { createRoot } from 'react-dom/client';
import { onTestFinished, vi } from 'vitest';
import { DateField, Label } from '../../src/components';

/** A part that reads the locale, as React Aria's own do, and shows nothing. */
function ReadsTheLocale(): null {
  useLocale();
  return null;
}

/**
 * Has React Aria read the webview's language again. It does so as the page says that the language
 * changed, while a part that reads the locale is drawn, so this draws one of its own, outside the
 * page, and takes it away.
 */
function readTheLanguageAgain(): void {
  const root = createRoot(document.createElement('div'));
  act(() => root.render(<ReadsTheLocale />));
  act(() => {
    window.dispatchEvent(new Event('languagechange'));
  });
  act(() => root.unmount());
}

/**
 * Gives the page a webview whose language is Swedish, which React Aria then reads, whether or not
 * the test has drawn anything, and gives the page its own language back, which React Aria reads
 * again, as the test ends. React Aria carries Swedish, in which the region of one toast would be
 * named `1 meddelande.`.
 */
export function webviewInSwedish(): void {
  const language = vi.spyOn(navigator, 'language', 'get').mockReturnValue('sv-SE');
  readTheLanguageAgain();
  onTestFinished(() => {
    language.mockRestore();
    readTheLanguageAgain();
  });
}

/** A date field named `From` with no date in it, whose parts are named for a person. */
export function startDate() {
  return (
    <DateField>
      <Label>From</Label>
      <DateField.Group>
        <DateField.Input>{(segment) => <DateField.Segment segment={segment} />}</DateField.Input>
      </DateField.Group>
    </DateField>
  );
}

/** The parts of the date field that the page shows, as a screen reader names them, in their order. */
export function dateParts(): string[] {
  return screen.getAllByRole('spinbutton').map((part) => part.getAttribute('aria-label') ?? '');
}
