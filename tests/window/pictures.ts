// The pictures that a window test gives the window in the shell's place (SHELL-086): the bytes of
// a picture that the page of a test draws, and of one that it doesn't. A test gives them as the
// answer of the command `picture`, which the stand-in checks against no answer of the copy of the
// contract (TEST-04): the shell's tests show which answers of the API the shell gives the window as
// a picture's bytes (SHELL-087).

/**
 * The bytes of a picture that the page of a test draws: the first bytes of a picture of the
 * Portable Network Graphics (PNG), and the bytes of `name` after them, so that two pictures differ.
 */
export function pictureBytes(name: string): ArrayBuffer {
  const start = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  return new Uint8Array([...start, ...new TextEncoder().encode(name)]).buffer;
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

/** The path of the picture of the workspace numbered `number`, as an answer gives it in `picture_url`. */
export function picturePath(number: number): string {
  return `/v1/public/workspace-pictures/0a1b2c3d-4e5f-4a6b-8c7d-${String(number).padStart(12, '0')}`;
}
