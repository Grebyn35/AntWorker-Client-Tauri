// How the rows of a list that changes row by row come and go (`Motion-02-Moments.dc.html`, UI-09),
// for every area that has one: a row that comes while the person watches moves in, and one that
// goes fades, and then its gap closes (SHELL-109).

/** How a row moves: it came while the person watched, it took the place of one that waited for it, or it goes. */
type RowMove = 'in' | 'new' | 'out';

/** How each row that moves does, by the ID that the area gave of it. */
export type Moving = ReadonlyMap<string, RowMove>;

/**
 * How many milliseconds a row that goes stays, while it fades and its gap closes, before it goes,
 * and how long a row that came is drawn as one that comes, as the kit's README of the table says.
 */
const MOVING = 400;

/** The motion class of each way in which a row moves, those of the first and the last as the kit's README of the table says. */
const CLASSES: Readonly<Record<RowMove, string>> = {
  in: 'motion-row-in',
  new: 'motion-fade-in',
  out: 'motion-row-out',
};

/** The class of a row that moves as `move` says, or none where it is `undefined`. */
export function rowMotion(move: RowMove | undefined): string {
  return move === undefined ? '' : CLASSES[move];
}

/** Whether the system's setting that reduces motion is on, while which a row goes at once (UI-09). */
function reducesMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The rows of one list that move, each by its ID, which `draw` draws at each change. */
export class RowMoves {
  private readonly moves = new Map<
    string,
    { readonly move: RowMove; readonly wait: ReturnType<typeof setTimeout> }
  >();

  constructor(private readonly draw: (moving: Moving) => void) {}

  /** Has the row `id`, which the list shows from now on, move in. */
  comes(id: string): void {
    this.move(id, 'in', () => undefined);
  }

  /** Has the row `id`, which the list shows from now on in the place of one that waited for it, fade in. */
  takesOver(id: string): void {
    this.move(id, 'new', () => undefined);
  }

  /**
   * Has the row `id` fade, and calls `gone`, which takes it from the list, once it has, or at once
   * while the system's setting that reduces motion is on. A row that goes already goes on as it did.
   */
  goes(id: string, gone: () => void): void {
    if (reducesMotion()) {
      gone();
    } else if (this.moves.get(id)?.move !== 'out') {
      this.move(id, 'out', gone);
    }
  }

  /** Ends the move of the row `id` where it goes, since it is to stay: one that comes moves on. */
  stays(id: string): void {
    if (this.moves.get(id)?.move === 'out') {
      this.still(id);
    }
  }

  /** Ends the wait of each row that moves, as the list goes. */
  end(): void {
    for (const { wait } of this.moves.values()) {
      clearTimeout(wait);
    }
  }

  /** Has the row `id` move as `move` says for {@link MOVING}, and calls `then` once it has. */
  private move(id: string, move: RowMove, then: () => void): void {
    this.still(id);
    const wait = setTimeout(() => {
      this.moves.delete(id);
      this.drawn();
      then();
    }, MOVING);
    this.moves.set(id, { move, wait });
    this.drawn();
  }

  /** Ends the move of the row `id`, where it moves. */
  private still(id: string): void {
    const moving = this.moves.get(id);
    if (moving !== undefined) {
      clearTimeout(moving.wait);
      this.moves.delete(id);
      this.drawn();
    }
  }

  /** Draws how each row that moves does. */
  private drawn(): void {
    this.draw(new Map([...this.moves].map(([id, { move }]) => [id, move])));
  }
}
