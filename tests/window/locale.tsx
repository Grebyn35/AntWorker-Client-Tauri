// What the window tests of the locale in which React Aria's parts write share (TEST-07): a webview
// whose language is Swedish, and a date field, with how a test reads the names of its parts.

import { screen } from '@testing-library/dom';
import { act } from 'react';
import { vi } from 'vitest';
import { DateField, Label } from '../../src/components';

/**
 * Gives the page a webview whose language is Swedish, which React Aria reads again as the page says
 * that the language changed. React Aria carries Swedish, in which the region of one toast would be
 * named `1 meddelande.`. The test gives the page its own language back by `vi.restoreAllMocks()`.
 */
export function webviewInSwedish(): void {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('sv-SE');
  act(() => {
    window.dispatchEvent(new Event('languagechange'));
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
