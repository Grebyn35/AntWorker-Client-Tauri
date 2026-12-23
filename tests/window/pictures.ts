// The pictures that a window test gives the window in the shell's place (SHELL-086): the first bytes
// of a picture that the page of a test draws, the bytes of such a picture, and of one that it
// doesn't, paths of pictures, and answers
// of the command `picture` that give each path bytes of its own; and the read of the address of the
// picture that a part of the window shows. A test gives the bytes as the answer of the command
// `picture`, of which the stand-in checks the path and a refusal against the copy of the contract,
// as `checkPicture` in `picture_answers.ts` says (TEST-04). The copy describes the body of a
// picture's answer of 200 as any bytes: the shell's tests show which of them the shell gives the
// window (SHELL-087).

import type { StandInShell } from './shell';

/**
 * The first bytes of a picture of the Portable Network Graphics (PNG), with which the bytes of each
 * picture that the page of a test draws start (`draw.ts`).
 */
export const PNG_START: readonly number[] = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/**
 * The bytes of a picture that the page of a test draws: {@link PNG_START}, and the bytes of `name`
 * after them, so that two pictures differ.
 */
export function pictureBytes(name: string): ArrayBuffer {
  return new Uint8Array([...PNG_START, ...new TextEncoder().encode(name)]).buffer;
}

/** The bytes of a picture that the page of a test draws no image of. */
export const BROKEN_PICTURE: ArrayBuffer = new TextEncoder().encode('no picture').buffer as ArrayBuffer;

/** The path of a person's avatar, as an answer gives it in `avatar_url`. */
export const AVATAR_PATH = '/v1/public/avatars/7b8c9d0e-1f2a-4b3c-8d4e-5f6a7b8c9d0e';

/** The path of a workspace's picture, as an answer gives it in `picture_url`. */
export const WORKSPACE_PICTURE_PATH = '/v1/public/workspace-pictures/1d2e3f4a-5b6c-4d7e-8f9a-0b1c2d3e4f5a';

/**
 * The bytes of a picture that the page of a test draws, of `length` bytes: the first bytes of a
 * picture of the Portable Network Graphics (PNG), the bytes of `name`, and zeros after them.
 */
export function pictureOfLength(name: string, length: number): ArrayBuffer {
  const bytes = new Uint8Array(length);
  bytes.set(new Uint8Array(pictureBytes(name)));
  return bytes.buffer;
}

/** The path of the avatar of the person numbered `number`, as an answer gives it in `avatar_url`. */
export function avatarPath(number: number): string {
  return `/v1/public/avatars/0a1b2c3d-4e5f-4a6b-8c7d-${String(number).padStart(12, '0')}`;
}

/** The path of the picture of the workspace numbered `number`, as an answer gives it in `picture_url`. */
export function picturePath(number: number): string {
  return `/v1/public/workspace-pictures/0a1b2c3d-4e5f-4a6b-8c7d-${String(number).padStart(12, '0')}`;
}

/** Has `shell` answer each ask for a picture with bytes of its own path ({@link pictureBytes}). */
export function picturesOfPaths(shell: StandInShell): void {
  shell.answer('picture', (input) => pictureBytes((input as { path: string }).path));
}

/**
 * Has `shell` answer each ask for a picture with bytes of its own path of the length that `length`
 * gives that path ({@link pictureOfLength}).
 */
export function picturesOfLength(shell: StandInShell, length: (path: string) => number): void {
  shell.answer('picture', (input) => {
    const { path } = input as { path: string };
    return pictureOfLength(path, length(path));
  });
}

/**
 * The address of the picture that `part` shows: the `src` of the first `img` that it holds, which is
 * `null` where that `img` has none, and `undefined` where it holds no `img`, or where `part` is
 * `null` or `undefined`.
 */
export function pictureShownIn(part: Element | null | undefined): string | null | undefined {
  const image = part?.querySelector('img');
  return image === null || image === undefined ? undefined : image.getAttribute('src');
}
