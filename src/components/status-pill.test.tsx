import { screen } from '@testing-library/dom';
import { expect, test } from 'vitest';
import { draw } from '../../tests/window/draw';
import { Chip, StatusPill } from './index';

test('components_039_the_chip_shows_what_a_screen_gives_it_and_the_status_pill_its_words', async () => {
  draw(
    <p>
      The field <Chip>owner_id</Chip> is <StatusPill tone="green">Active</StatusPill>
    </p>,
  );

  expect(screen.getByText('owner_id')).toBeDefined();
  expect(screen.getByText('Active')).toBeDefined();
});
