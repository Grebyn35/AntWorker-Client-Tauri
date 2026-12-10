import { screen } from '@testing-library/dom';
import { expect, test } from 'vitest';
import { draw } from '../../tests/window/draw';
import { expectAccessible } from '../../tests/window/page';
import { QrCode } from './index';

/** The path that draws the dark modules of the QR code on the page. */
function modules(): string {
  return screen.getByRole('img').querySelector('path')?.getAttribute('d') ?? '';
}

test('components_028_a_qr_code_of_a_text_that_no_version_holds_draws_an_empty_tile_at_its_size', async () => {
  const { root } = draw(<QrCode value={'x'.repeat(3000)} size={200} />);

  expect(modules()).toBe('');
  expect(screen.getByRole('img').getAttribute('width')).toBe('200');
  expect(screen.getByRole('img').getAttribute('height')).toBe('200');
  await expectAccessible(root);
});

test('components_028_a_qr_code_of_a_text_that_a_version_holds_draws_the_modules_of_that_text', async () => {
  const { root, redraw } = draw(<QrCode value="otpauth://totp/Northwind:ava?secret=JBSWY3DPEHPK3PXP" />);
  const first = modules();
  await expectAccessible(root);

  redraw(<QrCode value="otpauth://totp/Northwind:omar?secret=KRSXG5CTMVRXEZLU" />);

  expect(first).not.toBe('');
  expect(modules()).not.toBe('');
  expect(modules()).not.toBe(first);
});
