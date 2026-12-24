// What the window tests of the pictures that the window holds share (TEST-07): parts that show a
// picture, one or numbered ones, drawn in the pictures that the window holds, also while the picture's
// decode is held, or on a stand-in whose answers wait, how a test settles those, reads what each part
// shows, and waits until one shows a picture, the bounds of a test that draws a picture of 8 mebibytes
// (MiB) or more, and of its waits, how a test reads that a part whose picture's bytes draw no image
// shows none, and that the log says so, and how it reads that a part whose picture's ask fails shows
// none.

import { screen, waitFor } from '@testing-library/dom';
import type { ReactNode } from 'react';
import { expect } from 'vitest';
import { HeldPictures, usePicture } from '../../src/shell';
import { type Drawn, draw, heldBlobs, holdDecodes, settled } from './draw';
import { deferred } from './page';
import { AVATAR_PATH, BROKEN_PICTURE, pictureBytes, picturePath } from './pictures';
import { type StandInShell, shellTakingLines } from './shell';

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

/** What settles the answer of an ask for a picture that the stand-in holds ({@link answersHeld}). */
type HeldAnswer = Omit<ReturnType<typeof deferred<ArrayBuffer>>, 'promise'>;

/** The answers that the stand-in holds ({@link answersHeld}). */
interface HeldAnswers {
  /**
   * What settles the answer of the last ask for the picture of `path`. Throws where the stand-in
   * doesn't hold that answer: no such ask came, or the test settled it.
   */
  readonly get: (path: string) => HeldAnswer;
}

/**
 * Has `shell` hold the answer of each ask for a picture until the test settles it, and gives what
 * settles each, by the path that the ask names.
 */
export function answersHeld(shell: StandInShell): HeldAnswers {
  const held = new Map<string, HeldAnswer>();
  shell.answer('picture', (input) => {
    const { path } = input as { path: string };
    const { promise, resolve, reject } = deferred<ArrayBuffer>();
    const settles =
      <Given,>(settle: (given: Given) => void) =>
      (given: Given): void => {
        if (held.get(path) === answer) {
          held.delete(path);
        }
        settle(given);
      };
    const answer: HeldAnswer = { resolve: settles(resolve), reject: settles(reject) };
    held.set(path, answer);
    return promise;
  });
  return {
    get: (path) => {
      const answer = held.get(path);
      if (answer === undefined) {
        throw new Error(`the stand-in holds no answer of an ask for the picture of ${path}`);
      }
      return answer;
    },
  };
}

/** The address that the part `name` shows, or `none`. */
export function shownBy(name: string): string {
  const text = screen.getByText(new RegExp(`^${name}: `)).textContent ?? '';
  return text.slice(name.length + 2);
}

/**
 * The bound of a test that draws a picture of 8 MiB or more, and the bound of a wait in such a test
 * for what comes once the picture's bytes are drawn: on a slow machine, their way from the shell to
 * a part can outlast vitest's own 5 seconds of a test, and `waitFor`'s own second. The wait's bound
 * is the lower, so that a wait that fails can print the page before the test's bound ends the test.
 */
export const LARGE_PICTURE_BOUND = { timeout: 30_000 };
export const LARGE_PICTURE_WAIT = { timeout: 20_000 };

/**
 * Waits until the part `name` shows a picture, within `bound`, for which a test gives
 * {@link LARGE_PICTURE_WAIT} where the picture is of 8 MiB or more, and gives its address
 * ({@link shownBy}). Where none is given, the bound is 4 seconds, below vitest's own 5 of a test.
 */
export async function pictureOf(name: string, bound = { timeout: 4_000 }): Promise<string> {
  await waitFor(() => expect(shownBy(name)).not.toBe('none'), bound);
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
 * Draws `node` in the pictures that the window holds, as {@link drawHeld} does, on a stand-in for
 * the shell that takes each line of the log and holds the answer of each ask for a picture, and
 * waits a turn of the event loop, so that the window's first asks have come. Gives the stand-in, the
 * answers that it holds ({@link answersHeld}), and what {@link drawHeld} gives.
 */
export async function drawWithAnswersHeld(
  node: ReactNode,
): Promise<Drawn & { readonly shell: StandInShell; readonly answers: HeldAnswers }> {
  const shell = shellTakingLines();
  const answers = answersHeld(shell);
  const drawn = drawHeld(node);
  await settled();
  return { shell, answers, ...drawn };
}

/**
 * Draws, in the pictures that the window holds, the part `first`, which shows the picture of
 * {@link AVATAR_PATH}, whose ask a stand-in for the shell answers with bytes that draw, holds the
 * decode of its image ({@link holdDecodes}), and waits until the page holds the one `Blob` of the
 * bytes. Gives what lets the decode go.
 */
export async function drawWithTheDecodeHeld(): Promise<() => void> {
  const shell = shellTakingLines();
  shell.answer('picture', () => pictureBytes('Olivia'));
  const letDecodesGo = holdDecodes();
  drawHeld(<Shows name="first" path={AVATAR_PATH} />);
  await waitFor(() => expect(heldBlobs()).toHaveLength(1));
  return letDecodesGo;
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

/**
 * Draws, in the pictures that the window holds, the part `first`, which shows the picture of
 * {@link AVATAR_PATH}, whose ask `shell` fails with `failure`, and fails unless the window asked for
 * the picture once, and the part shows none once the failure came. Gives how the test draws another
 * node there.
 */
export async function expectNoPictureWhereTheAskFails(
  shell: StandInShell,
  failure: unknown,
): Promise<Drawn['redraw']> {
  shell.answer('picture', () => Promise.reject(failure));
  const { redraw } = drawHeld(<Shows name="first" path={AVATAR_PATH} />);
  await settled();
  await settled();
  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }]);
  expect(shownBy('first')).toBe('none');
  return redraw;
}
