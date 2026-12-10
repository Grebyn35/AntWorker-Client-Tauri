import { screen } from '@testing-library/dom';
import { act } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { draw } from '../../tests/window/draw';
import { DateField, followRegion, Label, Toast, toast } from './index';

afterEach(() => {
  vi.restoreAllMocks();
  followRegion(null);
});

test('components_026_react_aria_s_parts_write_in_the_window_s_language_where_the_webview_s_is_another', () => {
  followRegion('SE');
  draw(<Toast.Provider />);

  // A webview whose language is Swedish, which React Aria reads again when the page says that the
  // language changed: React Aria carries Swedish, in which the region would be `1 meddelande.`.
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('sv-SE');
  act(() => {
    window.dispatchEvent(new Event('languagechange'));
    toast('Workspace renamed');
  });

  expect(screen.getByRole('region', { name: '1 notification.' })).toBeDefined();
});

test('components_026_react_aria_s_parts_write_in_the_window_s_language_with_the_device_s_region', () => {
  followRegion('SE');
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('sv-SE');
  act(() => {
    window.dispatchEvent(new Event('languagechange'));
  });

  draw(
    <DateField>
      <Label>From</Label>
      <DateField.Group>
        <DateField.Input>{(segment) => <DateField.Segment segment={segment} />}</DateField.Input>
      </DateField.Group>
    </DateField>,
  );

  // The names of the parts are the window's language's, and their order the region's.
  expect(screen.getAllByRole('spinbutton').map((part) => part.getAttribute('aria-label'))).toEqual([
    'year, ',
    'month, ',
    'day, ',
  ]);
});
