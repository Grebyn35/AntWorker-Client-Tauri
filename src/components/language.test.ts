import { expect, test } from 'vitest';
import { language, words } from './index';

test('components_006_an_areas_words_are_those_of_the_language_that_the_window_shows', () => {
  const say = words({ en: { title: 'Members', count: (count: number) => `${count} members` } });

  expect(language).toBe('en');
  expect([say.title, say.count(2)]).toEqual(['Members', '2 members']);
});
