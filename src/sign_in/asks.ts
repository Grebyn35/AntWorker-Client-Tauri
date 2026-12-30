// The requests that wait for Confirm it's you, which the bridge asks for where the API refuses a request
// for a fresh proof of who the person is (ADR-0041).

/**
 * The requests that wait for the dialog, each by what it is told at the dialog's end, and how many
 * dialogs are drawn where one can open: while the window holds the session that the API answered.
 */
class Asks {
  private waiting: ((passed: boolean) => void)[] = [];
  private drawn = 0;
  /** How many times the dialog has opened, so that each opening draws a dialog of its own. */
  private opened = 0;
  /** What held the focus as the dialog last opened, to which the dialog gives it back. */
  readonly heldFocus: { current: Element | null } = { current: null };
  private readonly listeners = new Set<() => void>();

  /**
   * Asks for the proof: resolves `true` once it passed, and `false` once it was given up, or at
   * once where no dialog is drawn (SIGN_IN-023, SIGN_IN-031).
   */
  readonly ask = (): Promise<boolean> => {
    if (this.drawn === 0) {
      return Promise.resolve(false);
    }
    return new Promise((tell) => {
      this.waiting.push(tell);
      if (this.waiting.length === 1) {
        this.opened += 1;
        const { activeElement } = document;
        // The dialog before may still fade out with the focus in it, which then goes back to what held it before that one.
        if (!activeElement?.closest('[data-exiting]')) {
          this.heldFocus.current = activeElement;
        }
        this.changed();
      }
    });
  };

  /** Tells each request that waits whether the proof `passed`, which closes the dialog. */
  readonly end = (passed: boolean): void => {
    const told = this.waiting;
    this.waiting = [];
    if (told.length > 0) {
      this.changed();
    }
    for (const tell of told) {
      tell(passed);
    }
  };

  /**
   * Counts a dialog that is drawn, until the function that it gives is called, which gives the
   * proof up where no other dialog is drawn.
   */
  readonly draw = (): (() => void) => {
    this.drawn += 1;
    return () => {
      this.drawn -= 1;
      if (this.drawn === 0) {
        this.end(false);
      }
    };
  };

  /** Calls `listener` at each opening and each end of the dialog. */
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Whether a request waits for the dialog, which is then open. */
  readonly isOpen = (): boolean => this.waiting.length > 0;

  /** How many times the dialog has opened, which is the number of the opening that is the last. */
  readonly opening = (): number => this.opened;

  /**
   * Whether the opening `opening` waits still: what comes of it once it has closed, as where the session
   * ended meanwhile, changes nothing of what the window holds.
   */
  readonly waitsIn = (opening: number): boolean => this.isOpen() && this.opened === opening;

  /** Ends the opening `opening` with a proof that passed, once `hold` holds the session that it gave, where that waits still. */
  readonly passed = (opening: number, hold: () => void): void => {
    if (this.waitsIn(opening)) {
      hold();
      this.end(true);
    }
  };

  private changed(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

/** The requests that wait for the window's one dialog. */
export const asks = new Asks();
