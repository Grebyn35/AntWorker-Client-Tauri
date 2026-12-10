import { screen } from '@testing-library/dom';
import { expect, test } from 'vitest';
import { draw } from '../../tests/window/draw';
import { QrCode } from './index';

/** The path that draws the dark modules of the QR code on the page. */
function modules(): string {
  return screen.getByRole('img').querySelector('path')?.getAttribute('d') ?? '';
}

test('components_028_a_qr_code_of_a_text_that_no_version_holds_draws_an_empty_tile', () => {
  draw(<QrCode value={'x'.repeat(3000)} size={160} />);

  expect(modules()).toBe('');
  expect(screen.getByRole('img').getAttribute('width')).toBe('160');
});

test('components_028_a_qr_code_of_a_text_that_a_version_holds_draws_its_modules', () => {
  draw(<QrCode value="otpauth://totp/Northwind:ava?secret=JBSWY3DPEHPK3PXP" size={160} />);

  expect(modules()).not.toBe('');
});
