// The pictures that the screens show, such as a person's avatar: `HeldPictures` holds each once,
// by the path that an answer gave it, from the bytes that the shell fetched, and keeps each that it
// drew after the last part that showed it goes, within a bound, until it goes itself, or until the
// `PicturesWithin` goes whose parts showed it (ARCH-13, ADR-0057, SHELL-099).

import {
  createContext,
  createElement,
  type ReactNode,
  use,
  useEffect,
  useLayoutEffect,
  useState,
} from 'react';
import { picture } from './bridge';
import { write } from './logger';

/**
 * The most bytes of the pictures that no part shows, which the window keeps for a part that shows
 * one again: 20 MiB.
 */
const KEPT_BYTES = 20 * 1024 * 1024;

/** The most reads of pictures that the window asks the shell for at once. */
const READS_AT_ONCE = 6;

/** A picture that the window holds. */
interface Held {
  /** How many drawn parts show it. */
  shows: number;
  /**
   * The address in the page of its bytes, once they drew an image, or `null` while they are read,
   * and where the read failed or they drew none.
   */
  address: string | null;
  /** The length of its bytes, once they drew an image. */
  bytes: number;
  /** Whether its read failed, or its bytes drew no image. */
  failed: boolean;
  /** What tells each drawn part that shows it of its address, once it has one. */
  readonly told: Set<(address: string) => void>;
}

/** The pictures that one `HeldPictures` holds, and its reads. */
class Pictures {
  /** Each picture, by its path, in the order in which a part last took each, the one taken the longest ago first. */
  private readonly held = new Map<string, Held>();
  /** How many reads are under way. */
  private underWay = 0;
  /** What lets each read that waits for its turn go, in the order in which they came. */
  private readonly waiting: (() => void)[] = [];

  /**
   * Holds the picture of `path` for one more part, and reads it where the window holds no picture
   * of `path`.
   */
  take(path: string): Held {
    const kept = this.held.get(path);
    if (kept !== undefined) {
      kept.shows += 1;
      // The picture that a part took last is the last that the bound drops.
      this.held.delete(path);
      this.held.set(path, kept);
      return kept;
    }
    const taken: Held = { shows: 1, address: null, bytes: 0, failed: false, told: new Set() };
    this.held.set(path, taken);
    void this.read(path, taken);
    return taken;
  }

  /**
   * Holds `taken`, the picture of `path`, for one part fewer, and settles it once the drawing under
   * way has ended, so that a part that the same drawing draws in the place of one that goes shows it
   * at once.
   */
  release(path: string, taken: Held): void {
    taken.shows -= 1;
    queueMicrotask(() => this.settle(path, taken));
  }

  /** Drops each picture of `paths` that the window holds and no part shows, with its address. */
  dropUnshown(paths: Iterable<string>): void {
    for (const path of paths) {
      const taken = this.held.get(path);
      if (taken?.shows === 0) {
        this.drop(path, taken);
      }
    }
  }

  /** Drops every picture that the window holds, with its address. */
  end(): void {
    for (const [path, taken] of this.held) {
      this.drop(path, taken);
    }
  }

  /**
   * Drops `taken`, the picture of `path`, where no part shows it and it failed, so that a part that
   * shows it again reads it again, and then the pictures that no part shows, the one that a part
   * last took the longest ago first, until those that the window keeps hold no more than {@link KEPT_BYTES}.
   */
  private settle(path: string, taken: Held): void {
    if (taken.shows === 0 && taken.failed) {
      this.drop(path, taken);
    }
    let kept = 0;
    for (const each of this.held.values()) {
      kept += each.shows === 0 ? each.bytes : 0;
    }
    for (const [each, held] of this.held) {
      if (kept <= KEPT_BYTES) {
        return;
      }
      if (held.shows === 0 && held.address !== null) {
        kept -= held.bytes;
        this.drop(each, held);
      }
    }
  }

  /** Drops `taken`, the picture of `path`, with its address, where the window holds it. */
  private drop(path: string, taken: Held): void {
    if (this.held.get(path) !== taken) {
      return;
    }
    this.held.delete(path);
    if (taken.address !== null) {
      URL.revokeObjectURL(taken.address);
    }
  }

  /**
   * Reads the picture of `path` for `taken`, once fewer than {@link READS_AT_ONCE} reads are under
   * way, where the window still holds `taken` then: asks the shell for its bytes, draws them into
   * an image of the page, where the window still holds `taken` once they came, and tells each part
   * that shows it of their address, where it still holds `taken` once they are drawn. A failure
   * marks `taken` as failed, with no address. Where the shell refused the path with a text of
   * Tauri's own, as no path of a picture, which no line of the shell's log says, the log gets the
   * line `picture.unsent`, at `error`, and where the bytes drew no image, `picture.undrawn`, at
   * `warn`. The shell's log has a line of every other failure (SHELL-026).
   */
  private async read(path: string, taken: Held): Promise<void> {
    await this.turn();
    let bytes: ArrayBuffer | null = null;
    try {
      if (this.held.get(path) === taken) {
        bytes = await picture(path);
      }
    } catch (failure) {
      if (typeof failure !== 'object' || failure === null) {
        write('error', 'picture.unsent', {});
      }
    } finally {
      this.next();
    }
    if (this.held.get(path) !== taken) {
      return;
    }
    const address = bytes === null ? null : await this.drawn(bytes);
    if (this.held.get(path) !== taken) {
      if (address !== null) {
        URL.revokeObjectURL(address);
      }
      return;
    }
    if (address === null) {
      taken.failed = true;
    } else {
      taken.address = address;
      taken.bytes = bytes?.byteLength ?? 0;
      for (const tell of taken.told) {
        tell(address);
      }
    }
    this.settle(path, taken);
  }

  /**
   * The address in the page of `bytes`, of a `Blob` that names no media type, once an image of the
   * page has drawn them, or `null` where they drew none, which the log then says, and the page then
   * holds no address of them.
   */
  private async drawn(bytes: ArrayBuffer): Promise<string | null> {
    const address = URL.createObjectURL(new Blob([bytes]));
    const image = new Image();
    image.src = address;
    try {
      await image.decode();
      return address;
    } catch {
      URL.revokeObjectURL(address);
      write('warn', 'picture.undrawn', {});
      return null;
    }
  }

  /** Waits until fewer than {@link READS_AT_ONCE} reads are under way, and counts one more. */
  private async turn(): Promise<void> {
    if (this.underWay < READS_AT_ONCE) {
      this.underWay += 1;
      return;
    }
    await new Promise<void>((given) => this.waiting.push(given));
  }

  /** Lets the read that waited longest go in the place of one that ended, or counts one fewer. */
  private next(): void {
    const given = this.waiting.shift();
    if (given === undefined) {
      this.underWay -= 1;
    } else {
      given();
    }
  }
}

const Holder = createContext<Pictures | null>(null);

/**
 * Holds, for what it draws, the pictures that its parts show (SHELL-088, SHELL-089), and drops
 * them, with their addresses, as it goes. The window's composition file draws it around the
 * window's frame, so that the pictures go with it, as at a sign-out (SHELL-091).
 */
export function HeldPictures({ children }: { readonly children: ReactNode }) {
  const [pictures] = useState(() => new Pictures());
  useEffect(() => () => pictures.end(), [pictures]);
  return createElement(Holder, { value: pictures }, children);
}

/** The paths of the pictures that the parts in a `PicturesWithin` showed. */
const Within = createContext<Set<string> | null>(null);

/**
 * Drops, as it goes, each picture that a part in what it draws showed and that no part shows any
 * more, of those that the `HeldPictures` around it holds, as the pictures of a workspace's members
 * go where another workspace opens (SHELL-099, ARCH-13).
 */
export function PicturesWithin({ children }: { readonly children: ReactNode }) {
  const pictures = use(Holder);
  const [paths] = useState(() => new Set<string>());
  useEffect(() => () => pictures?.dropUnshown(paths), [pictures, paths]);
  return createElement(Within, { value: paths }, children);
}

/** A picture's address that a part shows, with the path that it is of. */
interface Shown {
  readonly path: string;
  readonly address: string;
}

/**
 * The address in the page of the picture of `path`, the path that an answer gave an area, such as
 * a person's `avatar_url`, once the `HeldPictures` that the part is drawn in holds its bytes drawn
 * into an image, and `undefined` while it reads them, where it couldn't, where `path` is
 * `undefined`, as where the answer gave none, and where the part is drawn in no `HeldPictures`
 * (SHELL-088). A picture that the window keeps shows as the part is first drawn on the screen,
 * since the part learns of it before the page is painted.
 */
export function usePicture(path: string | undefined): string | undefined {
  const pictures = use(Holder);
  const within = use(Within);
  const [shown, setShown] = useState<Shown | null>(null);
  useLayoutEffect(() => {
    if (path === undefined || pictures === null) {
      return;
    }
    const taken = pictures.take(path);
    within?.add(path);
    const tell = (address: string): void => setShown({ path, address });
    taken.told.add(tell);
    if (taken.address !== null) {
      tell(taken.address);
    }
    return () => {
      taken.told.delete(tell);
      pictures.release(path, taken);
      setShown(null);
    };
  }, [path, pictures, within]);
  return shown !== null && shown.path === path ? shown.address : undefined;
}
