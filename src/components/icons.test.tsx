import { expect, test } from 'vitest';
import { draw } from '../../tests/window/draw';
import { Icons } from './index';

test('components_029_an_icon_is_hidden_from_a_screen_reader_where_a_screen_gives_it_no_aria_label', () => {
  const { root } = draw(<Icons.Bell />);

  expect(root.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
});

test('components_029_an_icon_that_a_screen_gives_an_aria_label_is_named_by_it', () => {
  const { root } = draw(<Icons.Bell aria-label="Notifications" />);

  const icon = root.querySelector('svg');
  expect(icon?.getAttribute('aria-hidden')).toBeNull();
  expect(icon?.getAttribute('aria-label')).toBe('Notifications');
});
