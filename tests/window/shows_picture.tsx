// What the window tests of the pictures that the window holds share (TEST-07): parts that show a
// picture, one or numbered ones, drawn in the pictures that the window holds, answers that wait, how a test reads what each shows, and waits
// until one shows a picture, the bound of a wait for a picture of several MiB, and how a test reads
// that a part whose picture's bytes draw no image shows none, and that the log says so.

import { screen, waitFor } from '@testing-library/dom';
import type { ReactNode } from 'react';
import { expect } from 'vitest';
import { HeldPictures, usePicture } from '../../src/shell';
import { type Drawn, draw } from './draw';
import { deferred } from './page';
import { AVATAR_PATH, BROKEN_PICTURE, picturePath } from './pictures';
import type { StandInShell } from './shell';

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

/**
 * `count` parts from the one numbered `from` on, `part <number>`, each of which shows the picture of
 * the path of its number ({@link picturePath}).
 */
export function partsOf(from: number, count: number): ReactNode {
  return Array.from({ length: count }, (_, at) => from + at).map((number) => (
    <Shows key={number} name={`part ${number}`} path={picturePath(number)} />
  ));
}

/**
 * Has `shell` hold the answer of each ask for a picture until the test settles it, and gives what
 * settles each, by the path that the ask names.
 */
export function answersHeld(shell: StandInShell): Map<string, ReturnType<typeof deferred<ArrayBuffer>>> {
  const answers = new Map<string, ReturnType<typeof deferred<ArrayBuffer>>>();
  shell.answer('picture', (input) => {
    const answer = deferred<ArrayBuffer>();
    answers.set((input as { path: string }).path, answer);
    return answer.promise;
  });
  return answers;
}

/** The address that the part `name` shows, or `none`. */
export function shownBy(name: string): string {
  const text = screen.getByText(new RegExp(`^${name}: `)).textContent ?? '';
  return text.slice(name.length + 2);
}

/**
 * The bound of a wait for the way of a picture of several MiB from the shell's bytes to a part, as
 * past the 20 MiB that the window keeps: on CI's macOS on Intel's chips, the way of one of 20 MiB and
 * 1 byte took longer than `waitFor`'s 1 second. It stays below vitest's 5 seconds of a test, so that
 * a wait that fails prints the page.
 */
export const LARGE_PICTURE_BOUND = { timeout: 4_000 };

/**
 * Waits until the part `name` shows a picture, within {@link LARGE_PICTURE_BOUND}, since its picture
 * may be of several MiB, and gives its address ({@link shownBy}).
 */
export async function pictureOf(name: string): Promise<string> {
  await waitFor(() => expect(shownBy(name)).not.toBe('none'), LARGE_PICTURE_BOUND);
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

/**
 * Draws, in the pictures that the window holds, the part `first`, which shows the picture of
 * {@link AVATAR_PATH}, whose ask `shell` answers with bytes that draw no image, and fails unless the
 * log says so, with the warning `picture.undrawn`, and the part shows none. Gives how the test draws
 * another node there.
 */
export async function expectNoPictureWhereTheBytesDrawNoImage(shell: StandInShell): Promise<Drawn['redraw']> {
  shell.answer('picture', () => BROKEN_PICTURE);
  const { redraw } = drawHeld(<Shows name="first" path={AVATAR_PATH} />);
  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'warn', event: 'picture.undrawn', values: {} },
    }),
  );
  expect(shownBy('first')).toBe('none');
  return redraw;
}
