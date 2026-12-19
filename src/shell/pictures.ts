// The pictures that the screens show, such as a person's avatar: the window holds each once, by
// the path that an answer gave it, from the bytes that the shell fetched, while a part that shows
// it is drawn (ARCH-13, ADR-0057).

import { useEffect, useState } from 'react';
import { picture } from './bridge';
import { write } from './logger';

/** A picture that the window holds. */
interface Held {
  /** How many drawn parts show it. */
  shows: number;
  /**
   * The address in the page of its bytes, once they drew an image, or `null` while they are read,
   * and where the read failed or they drew none.
   */
  address: string | null;
  /** What tells each drawn part that shows it of its address, once it has one. */
  readonly told: Set<(address: string) => void>;
}

/** Each picture that the window holds, by its path. */
const held = new Map<string, Held>();

/**
 * Holds the picture of `path` for one more part, and reads it where the window held it for none.
 */
function take(path: string): Held {
  const kept = held.get(path);
  if (kept !== undefined) {
    kept.shows += 1;
    return kept;
  }
  const taken: Held = { shows: 1, address: null, told: new Set() };
  held.set(path, taken);
  void read(path, taken);
  return taken;
}

/**
 * Holds `taken`, the picture of `path`, for one part fewer, and where no part shows it once the
 * drawing under way has ended, drops it, with the address of its bytes. A part that the same
 * drawing draws in the place of one that goes so keeps it, as a workspace's control that shows the
 * workspace's picture which a row of the switcher showed until the switcher closed.
 */
function release(path: string, taken: Held): void {
  taken.shows -= 1;
  queueMicrotask(() => {
    if (taken.shows > 0 || held.get(path) !== taken) {
      return;
    }
    held.delete(path);
    if (taken.address !== null) {
      URL.revokeObjectURL(taken.address);
    }
  });
}

/**
 * Reads the picture of `path` for `taken`: asks the shell for its bytes, draws them into an image
 * of the page, where the window still holds `taken` once they came, and tells each part that shows
 * it of their address, where it still holds `taken` once they are drawn. A failure leaves `taken`
 * with no address. Where the shell refused the path with a text of Tauri's own, as no path of a
 * picture, which no line of the shell's log says, the log gets the line `picture.unsent`, at
 * `error`, and where the bytes drew no image, `picture.undrawn`, at `warn`. The shell's log has a
 * line of every other failure (SHELL-026).
 */
async function read(path: string, taken: Held): Promise<void> {
  let bytes: ArrayBuffer;
  try {
    bytes = await picture(path);
  } catch (failure) {
    if (typeof failure !== 'object' || failure === null) {
      write('error', 'picture.unsent', {});
    }
    return;
  }
  if (held.get(path) !== taken) {
    return;
  }
  const address = URL.createObjectURL(new Blob([bytes]));
  const image = new Image();
  image.src = address;
  try {
    await image.decode();
  } catch {
    URL.revokeObjectURL(address);
    write('warn', 'picture.undrawn', {});
    return;
  }
  if (held.get(path) !== taken) {
    URL.revokeObjectURL(address);
    return;
  }
  taken.address = address;
  for (const tell of taken.told) {
    tell(address);
  }
}

/** A picture's address that a part shows, with the path that it is of. */
interface Shown {
  readonly path: string;
  readonly address: string;
}

/**
 * The address in the page of the picture of `path`, the path that an answer gave an area, such as
 * a person's `avatar_url`, once the window holds its bytes drawn into an image, and `undefined`
 * while it reads them, where it couldn't, and where `path` is `undefined`, as where the answer gave
 * none. The window reads a picture once for all the parts that show it, and holds it while one of
 * them is drawn (SHELL-088, SHELL-089).
 */
export function usePicture(path: string | undefined): string | undefined {
  const [shown, setShown] = useState<Shown | null>(() => {
    const address = path === undefined ? null : (held.get(path)?.address ?? null);
    return path === undefined || address === null ? null : { path, address };
  });
  useEffect(() => {
    if (path === undefined) {
      return;
    }
    const taken = take(path);
    const tell = (address: string): void => setShown({ path, address });
    taken.told.add(tell);
    if (taken.address !== null) {
      tell(taken.address);
    }
    return () => {
      taken.told.delete(tell);
      release(path, taken);
      setShown(null);
    };
  }, [path]);
  return shown !== null && shown.path === path ? shown.address : undefined;
}
