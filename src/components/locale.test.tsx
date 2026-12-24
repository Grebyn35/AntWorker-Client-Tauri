import { screen } from '@testing-library/dom';
import { act } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { draw } from '../../tests/window/draw';
import { dateParts, startDate, webviewInSwedish } from '../../tests/window/locale';
import { followRegion, Toast, toast } from './index';

afterEach(() => {
  vi.restoreAllMocks();
  followRegion(null);
});

test('components_026_react_aria_s_parts_write_in_the_window_s_language_where_the_webview_s_is_another', () => {
  followRegion('SE');
  draw(<Toast.Provider />);

  webviewInSwedish();
  act(() => {
    toast('Workspace renamed');
  });

  expect(screen.getByRole('region', { name: '1 notification.' })).toBeDefined();
});

test('components_026_react_aria_s_parts_write_in_the_window_s_language_with_the_device_s_region', () => {
  followRegion('SE');
  webviewInSwedish();

  draw(startDate());

  // The names of the parts are the window's language's, and their order the region's.
  expect(dateParts()).toEqual(['year, ', 'month, ', 'day, ']);
});
