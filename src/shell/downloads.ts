// The downloads that the window holds for each area that has one (`transfers.tsx`): each while it is
// under way, and one whose connection broke until the person resumes it, by the place that the area
// names and the ID that the area gives the file (`App-06-Files-states.dc.html`, SHELL-132, SHELL-134).

import type { DownloadRequest } from '../contract';
import {
  type ChosenPlace,
  choosePlace,
  type DownloadFailure,
  download,
  showInFolder,
  type TransferProgress,
} from './bridge';
import { write } from './logger';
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

/** The downloads from one place, such as a workspace's files, by the ID that the area gives each file. */
export type Downloads = ReadonlyMap<string, Download>;

/** No download. */
export const NO_DOWNLOADS: Downloads = new Map();

/** What the window holds of a download: what it shows of it, the file, and where the person has it saved. */
interface Held extends Download {
  readonly file: DownloadableFile;
  readonly chosen: ChosenPlace;
}

/** The downloads that the window holds, by the place that each comes from, which `draw` draws at each change. */
export class HeldDownloads implements Transfers {
  private places: ReadonlyMap<string, ReadonlyMap<string, Held>> = new Map();
  /** The files for which the system's save panel is open. */
  private readonly asked = new Set<string>();
  /** Whether the window's frame is drawn, after which a download that ends says nothing. */
  private drawn = false;

  constructor(
    private readonly draw: (places: ReadonlyMap<string, Downloads>) => void,
    private readonly nextNumber: () => number,
    private readonly stops: (transfer: number) => void,
  ) {}

  readonly comes = (): void => {
    this.drawn = true;
  };

  readonly goes = (): number[] => {
    const held = [...this.places.values()].flatMap((downloads) => [...downloads.values()]);
    this.drawn = false;
    this.places = new Map();
    return held.map(({ transfer }) => transfer);
  };

  readonly told = ({ transfer, percent }: TransferProgress): void => {
    for (const [place, downloads] of this.places) {
      for (const [id, each] of downloads) {
        if (each.transfer === transfer) {
          this.hold(place, id, { ...each, percent });
        }
      }
    }
  };

  /**
   * Downloads `file`, whose ID is `id`, from `place`, once the person chose where to save it, and
   * nothing where they chose no place, or where it is asked for already.
   */
  readonly begin = (place: string, id: string, file: DownloadableFile): void => {
    const asked = `${place} ${id}`;
    if (this.asked.has(asked) || this.of(place, id) !== undefined) {
      return;
    }
    this.asked.add(asked);
    choosePlace(file.name)
      .then(
        (chosen) => {
          if (chosen !== null && this.drawn) {
            const begun = { transfer: this.nextNumber(), percent: 0, broke: false, file, chosen };
            this.hold(place, id, begun);
            this.run(place, id, begun, false);
          }
        },
        () => write('error', 'place.unanswered', {}),
      )
      .finally(() => this.asked.delete(asked));
  };

  /** Goes on with the download of the file `id` from `place` where it broke. */
  readonly resume = (place: string, id: string): void => {
    const held = this.of(place, id);
    if (held?.broke === true) {
      const resumed = { ...held, broke: false };
      this.hold(place, id, resumed);
      this.run(place, id, resumed, true);
    }
  };

  /** Stops the download of the file `id` from `place`, of which nothing stays. */
  readonly stop = (place: string, id: string): void => {
    const held = this.of(place, id);
    if (held !== undefined) {
      this.hold(place, id, null);
      this.stops(held.transfer);
    }
  };

  /** Asks the shell for `held`, the download of the file `id` from `place`, which goes on from what came of it where `resumed`. */
  private run(place: string, id: string, held: Held, resumed: boolean): void {
    const { transfer, file, chosen } = held;
    /** Whether the window still holds this download, which a stop of it, and the frame's end, take away. */
    const isHeld = (): boolean => this.of(place, id)?.transfer === transfer;
    download({ request: file.request, place: chosen.place, size: file.size, transfer }).then(
      () => {
        if (isHeld()) {
          this.hold(place, id, null);
          saidSaved(chosen, transfer);
        }
      },
      (failure: DownloadFailure) => {
        const stays = this.of(place, id);
        if (!isHeld() || stays === undefined) {
          return;
        }
        const broke = failure.kind === 'broke' || (resumed && failure.kind === 'no_answer');
        this.hold(place, id, broke ? { ...stays, broke } : null);
        saidFailed(file.name, failure);
      },
    );
  }

  /** What the window holds of the download of the file `id` from `place`. */
  private of(place: string, id: string): Held | undefined {
    return this.places.get(place)?.get(id);
  }

  /** Holds `held` as the download of the file `id` from `place`, or none where it is `null`, and draws that. */
  private hold(place: string, id: string, held: Held | null): void {
    const downloads = new Map(this.places.get(place) ?? []);
    if (held === null) {
      downloads.delete(id);
    } else {
      downloads.set(id, held);
    }
    this.places = new Map(this.places).set(place, downloads);
    this.draw(this.places);
  }
}

/** Says that the download `transfer` saved its file at the place `chosen`, with the button that shows it in its folder. */
function saidSaved({ name, folder }: ChosenPlace, transfer: number): void {
  toastDone(say.saved(name), say.inFolder(folder), {
    words: say.showInFolder,
    onPress: () => {
      showInFolder(transfer).catch(() => toastFailed(say.couldntShow(name), say.tryAgain));
    },
  });
}

/** Says how the download of the file named `name` failed, but where its connection broke, which its row says, and where it was stopped. */
function saidFailed(name: string, failure: DownloadFailure): void {
  switch (failure.kind) {
    case 'broke':
    case 'stopped':
      return;
    case 'unwritable':
      toastFailed(say.couldntSave(name), say.tryAgain);
      return;
    default:
      toastFailure(say.couldntDownload(name), failure);
  }
}
