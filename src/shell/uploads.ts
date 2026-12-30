// The uploads that the window holds for each area that has one (`transfers.tsx`): each while it is
// under way, and one whose file is at fault, as the API or the shell says, until the person dismisses it
// (`App-06-Files-states.dc.html`, SHELL-117, SHELL-119, SHELL-120, SHELL-123).

import type { AnswerTo, UploadRequest } from '../contract';
import {
  type ChosenFile,
  type SendFailure,
  type TransferProgress,
  type UploadFailure,
  upload,
} from './bridge';
import type { Says } from './said';
import { toastFailure } from './toasts';
import type { Transfers } from './transfers';
import { say } from './words';

/** An upload that is under way. */
export interface Upload {
  /** The number that the window gave it, which no other upload has. */
  readonly transfer: number;
  readonly name: string;
  readonly size: number;
  /** How many percent of the file went, whole and rounded down: at 100, the API checks the file. */
  readonly percent: number;
}

/** An upload whose file was refused, with the line that says why. */
export interface RefusedUpload {
  readonly transfer: number;
  /** The file's name, empty of one that the shell couldn't read as the person chose it. */
  readonly name: string;
  readonly why: string;
}

/** The uploads to one place, such as a workspace's files. */
export interface Uploads {
  /** Those that are under way, the one that began last first. */
  readonly underWay: readonly Upload[];
  /** Those that were refused, the one that was refused last first. */
  readonly refused: readonly RefusedUpload[];
}

/** No upload. */
export const NO_UPLOADS: Uploads = { underWay: [], refused: [] };

/** The lines that say what is wrong with the file of an upload, of which the person chooses another. */
interface Faults {
  /** That of each refusal that another file mends, by its code. */
  readonly refused: Readonly<Record<string, string>>;
  /** That of a file that the shell can't read. */
  readonly unreadable: string;
}

/** The lines of a file of a list (`App-06-Files-states.dc.html`). */
const FAULTS: Faults = {
  refused: {
    'files.unsupported_type': say.typeNotAllowed,
    'request.payload_too_large': say.tooLarge,
    'files.empty': say.isEmpty,
    'files.malware_detected': say.holdsMalware,
    'files.invalid_name': say.nameNotAllowed,
  },
  unreadable: say.cantBeRead,
};

/** What an area says itself of an upload that is of no list of files, such as the person's photo (SHELL-141). */
export interface OwnWords {
  readonly faults: Faults;
  /** Says a failure that no other file mends, in the place of the toast that names the file. */
  readonly fails: (failure: SendFailure) => void;
}

/** The line of `faults` that says what is wrong with the file whose upload ended with `failure`, or `null` where nothing is. */
function faultOf(failure: UploadFailure, faults: Faults): string | null {
  switch (failure.kind) {
    case 'unreadable':
      return faults.unreadable;
    case 'refusal':
      return faults.refused[failure.code] ?? null;
    default:
      return null;
  }
}

/** The uploads that the window holds, by the place that each goes to, which `draw` draws at each change. */
export class HeldUploads implements Transfers {
  private places: ReadonlyMap<string, Uploads> = new Map();
  /** Whether the window's frame is drawn, after which none begins, and one that ends says nothing. */
  private drawn = false;

  constructor(
    private readonly draw: (places: ReadonlyMap<string, Uploads>) => void,
    private readonly nextNumber: () => number,
    private readonly says: Says,
  ) {}

  readonly comes = (): void => {
    this.drawn = true;
  };

  readonly goes = (): number[] => {
    const underWay = [...this.places.values()].flatMap((uploads) => uploads.underWay);
    this.drawn = false;
    this.places = new Map();
    return underWay.map(({ transfer }) => transfer);
  };

  readonly told = ({ transfer, percent }: TransferProgress): void => {
    for (const [place, { underWay }] of this.places) {
      if (underWay.some((upload) => upload.transfer === transfer)) {
        this.change(place, (uploads) => ({
          ...uploads,
          underWay: uploads.underWay.map((each) =>
            each.transfer === transfer ? { ...each, percent } : each,
          ),
        }));
      }
    }
  };

  /**
   * Sends `request` with the file `chosen` to `place`, gives the upload's number, and calls `done`
   * with the answer, as the upload goes from those under way. Where it fails, it is held as refused where its file is at
   * fault, and otherwise the toast of an action that failed says so, or `own` does, where it is given. Once
   * the window's frame has gone, as while the person chose the file, it sends nothing.
   */
  readonly begin = <R extends UploadRequest>(
    place: string,
    request: R,
    { file, name, size }: ChosenFile,
    done: (answer: AnswerTo<R['operation']>) => void,
    own?: OwnWords,
  ): number => {
    const transfer = this.nextNumber();
    if (!this.drawn) {
      return transfer;
    }
    this.change(place, ({ underWay, refused }) => ({
      underWay: [{ transfer, name, size, percent: 0 }, ...underWay],
      refused,
    }));
    upload(request, file, transfer).then(
      (answer) => {
        if (this.ended(place, transfer)) {
          done(answer);
        }
      },
      (failure: UploadFailure) => {
        if (!this.ended(place, transfer) || failure.kind === 'stopped') {
          return;
        }
        const why = faultOf(failure, own?.faults ?? FAULTS);
        if (why !== null) {
          this.change(place, ({ underWay, refused }) => ({
            underWay,
            refused: [{ transfer, name, why }, ...refused],
          }));
        } else if (failure.kind !== 'unreadable') {
          if (own === undefined) {
            this.says(() => toastFailure(say.couldntUpload(name), failure));
          } else {
            own.fails(failure);
          }
        }
      },
    );
    return transfer;
  };

  /** Holds as refused a file for `place` that the shell couldn't read as the person chose it, with the line `why`. */
  readonly refuse = (place: string, why: string): void => {
    if (this.drawn) {
      const refusal = { transfer: this.nextNumber(), name: '', why };
      this.change(place, ({ underWay, refused }) => ({ underWay, refused: [refusal, ...refused] }));
    }
  };

  /** Holds the refused upload `transfer` to `place` no more. */
  readonly dismiss = (place: string, transfer: number): void =>
    this.change(place, ({ underWay, refused }) => ({
      underWay,
      refused: refused.filter((each) => each.transfer !== transfer),
    }));

  /** Holds the upload `transfer` to `place` as under way no more, and gives whether the window's frame is still drawn. */
  private ended(place: string, transfer: number): boolean {
    if (this.drawn) {
      this.change(place, ({ underWay, refused }) => ({
        underWay: underWay.filter((each) => each.transfer !== transfer),
        refused,
      }));
    }
    return this.drawn;
  }

  private change(place: string, how: (uploads: Uploads) => Uploads): void {
    this.places = new Map(this.places).set(place, how(this.places.get(place) ?? NO_UPLOADS));
    this.draw(this.places);
  }
}
