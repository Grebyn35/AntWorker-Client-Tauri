// What the window tests of a screen that throws share (TEST-07): what such a screen throws, a screen
// that throws as it is drawn and one that throws in an effect, and what a file of such tests does
// before each.

import { type ReactNode, useEffect } from 'react';

/** The text of what {@link fault} throws, which holds what a person typed, as an error's may. */
export const FAULT_TEXT = 'ada@example.com';

/** Throws an error of the kind `ScreenFault`, as a screen with a fault throws one. */
export function fault(): never {
  const thrown = new TypeError(FAULT_TEXT);
  thrown.name = 'ScreenFault';
  throw thrown;
}

/** A screen that throws as it is drawn. */
export function ThrowsAsDrawn(): ReactNode {
  return fault();
}

/** A screen that throws in an effect of its first drawing. */
export function ThrowsInAnEffect() {
  useEffect(fault, []);
  return <p>Drawn</p>;
}

/**
 * Has a test throw on purpose, as `beforeEach` runs this before each test of a file: React says on
 * the console what a boundary caught, which this keeps quiet, and the page's event of an error
 * fails a test whose page listens for none, which this listens for. Gives what ends both.
 */
export function throwingOnPurpose(): () => void {
  // biome-ignore lint/suspicious/noConsole: the console is kept quiet of what the test throws.
  const said = console.error;
  const heard = (): void => undefined;
  console.error = () => undefined;
  window.addEventListener('error', heard);
  return () => {
    console.error = said;
    window.removeEventListener('error', heard);
  };
}
