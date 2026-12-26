// The toasts of the transfers of the window's frame (`transfers.tsx`): each that names a file goes with the
// frame, so that nobody who signs in next reads one (ARCH-13, SHELL-117, SHELL-132).

/** Shows the toast that `show` shows, which gives what closes it, where it names a file, and otherwise what changes nothing. */
export type Says = (show: () => () => void) => void;

/** What the window says of the transfers that it holds, while its frame is drawn. */
export class SaidOfTransfers {
  /** What each toast that was shown gave, or `null` where the window's frame isn't drawn. */
  private closers: (() => void)[] | null = null;

  /** Shows toasts from now on, as the window's frame is drawn. */
  readonly comes = (): void => {
    this.closers = [];
  };

  /** Closes each toast that names a file, and shows none any more, as the window's frame goes. */
  readonly goes = (): void => {
    for (const close of this.closers ?? []) {
      close();
    }
    this.closers = null;
  };

  readonly says: Says = (show) => {
    this.closers?.push(show());
  };
}
