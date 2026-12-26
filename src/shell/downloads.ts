// The downloads that the window holds for each area that has one (`transfers.tsx`): each while it is
// under way, and one whose connection broke until the person resumes it, by the ID that the API gave
// the file (`App-06-Files-states.dc.html`, SHELL-132, SHELL-134).

import { type DownloadRequest, operations } from '../contract';
import { documented } from './answers';
import {
  type ChosenPlace,
  choosePlace,
  type DownloadFailure,
  download,
  showInFolder,
  type TransferProgress,
} from './bridge';
import { write } from './logger';
import type { Says } from './said';
import { toastDone, toastFailed, toastFailure } from './toasts';
import type { Transfers } from './transfers';
import { say } from './words';

/** A download that is under way, or whose connection broke. */
export interface Download {
  /** The number that the window gave it, which no other transfer has. */
  readonly transfer: number;
  /** How many percent of the file came, whole and rounded down. */
  readonly percent: number;
  /** Whether its connection broke, so that it waits for the person to resume it. */
  readonly broke: boolean;
}

/** A file that an area offers to download: what reads its bytes, its name, and its size in bytes. */
export interface DownloadableFile {
  readonly request: DownloadRequest;
  readonly name: string;
  readonly size: number;
}

/**
 * Whether `failure`, which the download `request` ended with, says that the file is gone: a refusal that the
 * copy documents for it (ARCH-07), that is not general, and whose code ends so (UI-06).
 */
function saysGone({ operation }: DownloadRequest, failure: DownloadFailure): boolean {
  return (
    failure.kind === 'refusal' &&
    !failure.code.startsWith('request.') &&
    failure.code.endsWith('not_found') &&
    documented(operations[operation], failure, failure.code)
  );
}

/** The downloads that the window holds, by the ID that the API gave each file. */
export type Downloads = ReadonlyMap<string, Download>;

/** What the window holds of a download: what it shows of it, the file, and where the person has it saved. */
interface Held extends Download {
  readonly file: DownloadableFile;
  readonly chosen: ChosenPlace;
  /** Whether the file is gone, so that the download can't be resumed once its connection broke (SHELL-138). */
  readonly gone: boolean;
}

/** The downloads that the window holds, which `draw` draws at each change. */
export class HeldDownloads implements Transfers {
  private held: ReadonlyMap<string, Held> = new Map();
  /** Whether the system's save panel is open. */
  private asking = false;
  /** Whether the window's frame is drawn, after which a place that is chosen begins nothing. */
  private drawn = false;
  /** What each page that is drawn does with the ID of a file that the API says is gone. */
  private readonly takers = new Set<(id: string) => void>();

  constructor(
    private readonly draw: (downloads: Downloads) => void,
    private readonly nextNumber: () => number,
    private readonly stops: (transfer: number) => void,
    private readonly says: Says,
  ) {}

  readonly comes = (): void => {
    this.drawn = true;
  };

  readonly goes = (): number[] => {
    const held = [...this.held.values()];
    this.drawn = false;
    this.held = new Map();
    return held.map(({ transfer }) => transfer);
  };

  readonly told = ({ transfer, percent }: TransferProgress): void => {
    for (const [id, each] of this.held) {
      if (each.transfer === transfer) {
        this.hold(id, { ...each, percent });
      }
    }
  };

  /** Has `taker` take the ID of each file that the API says is gone, until the function that this gives is called. */
  readonly tellsGone = (taker: (id: string) => void): (() => void) => {
    this.takers.add(taker);
    return () => {
      this.takers.delete(taker);
    };
  };

  /**
   * Downloads `file`, whose ID is `id`, once the person chose where to save it, and nothing where they
   * chose no place, or where the panel in which they choose is open already.
   */
  readonly begin = (id: string, file: DownloadableFile): void => {
    if (this.asking) {
      return;
    }
    this.asking = true;
    choosePlace(file.name)
      .then(
        (chosen) => {
          if (chosen !== null && this.drawn) {
            this.run(
              id,
              { transfer: this.nextNumber(), percent: 0, broke: false, file, chosen, gone: false },
              false,
            );
          }
        },
        () => write('error', 'place.unanswered', {}),
      )
      .finally(() => {
        this.asking = false;
      });
  };

  /** Goes on with the download of the file `id` where it broke. */
  readonly resume = (id: string): void => {
    const held = this.held.get(id);
    if (held !== undefined) {
      this.run(id, { ...held, broke: false }, true);
    }
  };

  /** Stops the download of the file `id`, which the window holds no more: nothing of it stays, but where its file took its place already (SHELL-130). */
  readonly stop = (id: string): void => {
    const held = this.held.get(id);
    if (held !== undefined) {
      this.hold(id, null);
      this.stops(held.transfer);
    }
  };

  /**
   * Holds that the file `id` is gone, as an area heard of a frame (SHELL-138). Its download goes on, since the
   * API may give the rest of it, but one whose connection broke, before this or after, can't be resumed, so
   * it ends.
   */
  readonly fileGone = (id: string): void => {
    const held = this.held.get(id);
    if (held?.broke) {
      this.ends(id, held);
    } else if (held !== undefined) {
      this.hold(id, { ...held, gone: true });
    }
  };

  /** Ends the download `held` of the file `id`, which broke and which nothing can resume, and says so. */
  private ends(id: string, { transfer, file }: Held): void {
    this.hold(id, null);
    this.stops(transfer);
    this.says(() => toastFailed(say.couldntDownload(file.name), say.noLongerAvailable));
  }

  /**
   * Holds `begun` as the download of the file `id`, and asks the shell for it, which goes on from what
   * came of it where `resumed`.
   */
  private run(id: string, begun: Held, resumed: boolean): void {
    const { transfer, file, chosen } = begun;
    /** What the window holds of this download, or `null` once a stop of it, or the frame's end, took it away. */
    const stays = (): Held | null => {
      const held = this.held.get(id);
      return held?.transfer === transfer ? held : null;
    };
    this.hold(id, begun);
    download({ request: file.request, place: chosen.place, size: file.size, transfer }).then(
      () => {
        if (stays() !== null) {
          this.hold(id, null);
        }
        // Also of one that the person stopped once its file took its place, where the stop changes nothing (SHELL-130).
        this.saidSaved(chosen, transfer);
      },
      (failure: DownloadFailure) => {
        const held = stays();
        if (held !== null) {
          const broke = failure.kind === 'broke' || (resumed && failure.kind === 'no_answer');
          if (broke && held.gone) {
            this.ends(id, held);
            return;
          }
          this.hold(id, broke ? { ...held, broke } : null);
          this.saidFailed(file.name, failure);
          if (saysGone(file.request, failure)) {
            for (const taker of this.takers) {
              taker(id);
            }
          }
        }
      },
    );
  }

  /** Holds `held` as the download of the file `id`, or none where it is `null`, and draws that. */
  private hold(id: string, held: Held | null): void {
    const downloads = new Map(this.held);
    if (held === null) {
      downloads.delete(id);
    } else {
      downloads.set(id, held);
    }
    this.held = downloads;
    this.draw(downloads);
  }

  /** Says that the download `transfer` saved its file at the place `chosen`, with the button that shows it in its folder. */
  private saidSaved({ name, folder }: ChosenPlace, transfer: number): void {
    const show = (): void => {
      showInFolder(transfer).catch(() => this.says(() => toastFailed(say.couldntShow(name), say.tryAgain)));
    };
    this.says(() =>
      toastDone(say.saved(name), say.inFolder(folder), { words: say.showInFolder, onPress: show }),
    );
  }

  /** Says how the download of the file named `name` failed, but where its connection broke, which its row says, and where it was stopped. */
  private saidFailed(name: string, failure: DownloadFailure): void {
    switch (failure.kind) {
      case 'broke':
      case 'stopped':
        return;
      case 'unwritable':
        this.says(() => toastFailed(say.couldntSave(name), say.tryAgain));
        return;
      default:
        this.says(() => toastFailure(say.couldntDownload(name), failure));
    }
  }
}
