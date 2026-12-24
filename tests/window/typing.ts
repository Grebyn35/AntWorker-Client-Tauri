// What the window tests of the screens that a person types into share: how a person types into six
// code boxes and into a field and then presses a button, the code boxes and what holds them, the
// fields of the email address and of the password, the row of the password, the input that a label
// names, and the button `Verify`. `sign_in.tsx` gives them too, but the code boxes (`codeBoxesOf`).

import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect } from 'vitest';
import { holderOf } from './page';

/**
 * Types seven characters into the input of six code boxes that `boxes` gives, and fails unless the
 * input holds the first six, and the boxes show them in their order.
 */
export async function expectSixBoxes(boxes: () => HTMLInputElement): Promise<void> {
  await userEvent.type(boxes(), '1234567');

  expect(boxes().value).toBe('123456');
  expect(codeBoxesOf(boxes()).map((box) => box.textContent)).toEqual(['1', '2', '3', '4', '5', '6']);
}

/**
 * The code boxes whose code `input` takes, in their order, each with the character that it shows, or
 * no text. A box has no role, so a test finds it by the class that the component gives it (TEST-06).
 */
export function codeBoxesOf(input: HTMLInputElement): Element[] {
  return Array.from(boxesOf(input).querySelectorAll('.input-otp__slot'));
}

/**
 * Types `typed` into `field`, and presses the button that `button` gives, which takes focus from
 * the field: a test that then reads where focus goes reads a move of it.
 */
export async function typeAndPress(
  field: HTMLInputElement,
  typed: string,
  button: () => HTMLElement,
): Promise<void> {
  await userEvent.type(field, typed);
  await userEvent.click(button());
}

/**
 * What draws the code boxes whose characters `input` takes: the boxes, which no screen reader hears,
 * and the input after them. A test finds it by the class that the components' `InputOTP` gives it,
 * `input-otp` (TEST-06).
 */
export function boxesOf(input: HTMLInputElement): Element {
  const boxes = input.closest('.input-otp');
  if (boxes === null) {
    throw new Error('no code boxes hold the input');
  }
  return boxes;
}

/** The button `Verify` of the two-step code and of Verify your email. */
export const verifyButton = () => screen.getByRole('button', { name: 'Verify' });

/** The field of the email address. */
export function emailField(): HTMLInputElement {
  return labeledInput('Email');
}

/** The field of the password, which is no textbox while it hides the password. */
export function passwordField(): HTMLInputElement {
  return labeledInput('Password');
}

/**
 * The row of the field `Password` in `scope`: what holds its input and the `Show password` beside
 * it, under which the field's line stands.
 */
export function passwordRow(scope: HTMLElement = document.body): Element {
  return holderOf(
    within(scope).getByLabelText('Password', { selector: 'input' }),
    within(scope).getByRole('button', { name: 'Show password' }),
  );
}

/** The input that the label `name` names in `scope`. */
export function labeledInput(name: string, scope: HTMLElement = document.body): HTMLInputElement {
  const input = within(scope).getByLabelText(name, { selector: 'input' });
  if (!(input instanceof HTMLInputElement)) {
    throw new Error(`${name} names no input`);
  }
  return input;
}
