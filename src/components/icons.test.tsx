import { expect, test } from 'vitest';
import { draw } from '../../tests/window/draw';
import { expectAccessible } from '../../tests/window/page';
import { Icons } from './index';

test('components_029_an_icon_is_hidden_from_a_screen_reader_where_a_screen_gives_it_no_aria_label_that_holds_words', async () => {
  const { root, redraw } = draw(<Icons.Bell />);
  expect(root.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  await expectAccessible(root);

  for (const words of ['', ' ']) {
    redraw(<Icons.Bell aria-label={words} />);
    expect(root.querySelector('svg')?.getAttribute('aria-hidden'), JSON.stringify(words)).toBe('true');
    await expectAccessible(root);
  }
});

test('components_029_an_icon_that_a_screen_gives_an_aria_label_that_holds_words_is_named_by_it', async () => {
  const { root } = draw(<Icons.Bell aria-label="Notifications" />);

  const icon = root.querySelector('svg');
  expect(icon?.getAttribute('aria-hidden')).toBeNull();
  expect(icon?.getAttribute('aria-label')).toBe('Notifications');
  await expectAccessible(root);
});
