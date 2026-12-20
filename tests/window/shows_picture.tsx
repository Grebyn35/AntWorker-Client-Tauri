// What the window tests of the pictures that the window holds share (TEST-07): parts that show a
// picture, drawn in the pictures that the window holds, how a test reads what each shows, and waits
// until one shows a picture, and a promise that the test settles.

import { screen, waitFor } from '@testing-library/dom';
import type { ReactNode } from 'react';
import { expect } from 'vitest';
import { HeldPictures, usePicture } from '../../src/shell';
import { type Drawn, draw } from './draw';

/** A part that shows the picture of `path`, as `<name>: <address>`, or `<name>: none` while it has none. */
export function Shows({ name, path }: { readonly name: string; readonly path?: string }) {
  const address = usePicture(path);
  return <p>{`${name}: ${address ?? 'none'}`}</p>;
}

/** A part that shows the picture of `path` as {@link Shows} does, which is drawn as a part of another kind. */
export function ShowsElsewhere({ name, path }: { readonly name: string; readonly path?: string }) {
  const address = usePicture(path);
  return <span>{`${name}: ${address ?? 'none'}`}</span>;
}

/** The address that the part `name` shows, or `none`. */
export function shownBy(name: string): string {
  const text = screen.getByText(new RegExp(`^${name}: `)).textContent ?? '';
  return text.slice(name.length + 2);
}

/** Waits until the part `name` shows a picture, and gives its address ({@link shownBy}). */
export async function pictureOf(name: string): Promise<string> {
  await waitFor(() => expect(shownBy(name)).not.toBe('none'));
  return shownBy(name);
}

/**
 * Draws `node` in the pictures that the window holds, as `draw` does, and gives how the test draws
 * another node there, in the same pictures, by `redraw` or `redrawAndRead`.
 */
export function drawHeld(node: ReactNode): Drawn {
  const drawn = draw(<HeldPictures>{node}</HeldPictures>);
  return {
    root: drawn.root,
    redraw: (next) => drawn.redraw(<HeldPictures>{next}</HeldPictures>),
    redrawAndRead: (next, read) => drawn.redrawAndRead(<HeldPictures>{next}</HeldPictures>, read),
  };
}

/** A promise, with what resolves it and what rejects it. */
export function deferred<T>(): {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (why: unknown) => void;
} {
  let resolve: (value: T) => void = () => undefined;
  let reject: (why: unknown) => void = () => undefined;
  const promise = new Promise<T>((resolved, rejected) => {
    resolve = resolved;
    reject = rejected;
  });
  return { promise, resolve, reject };
}
