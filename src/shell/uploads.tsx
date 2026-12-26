// The uploads that the window holds for each area that has one, while the window's frame is drawn,
// so that one goes on while the person looks at another page: each while it is under way, and one
// that the API refused for its file until the person dismisses it (`App-06-Files-states.dc.html`,
// SHELL-117, SHELL-119, SHELL-120, SHELL-123).

import { createContext, type ReactNode, use, useCallback, useLayoutEffect, useMemo, useState } from 'react';
import type { AnswerTo, UploadRequest } from '../contract';
import { type ChosenFile, onTransfer, stopTransfer, type UploadFailure, upload } from './bridge';
import { write } from './logger';
import { toastFailure } from './toasts';
import { listened } from './told';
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
  readonly name: string;
  readonly why: string;
}

/** The uploads to one place, such as a workspace's files. */
interface Uploads {
  /** Those that are under way, the one that began last first. */
  readonly underWay: readonly Upload[];
  /** Those that were refused, the one that was refused last first. */
  readonly refused: readonly RefusedUpload[];
}

/** No upload. */
const NONE: Uploads = { underWay: [], refused: [] };

/** The lines of the refusals that the person can mend by another file, by their codes (`App-06-Files-states.dc.html`). */
const FAULTS: Readonly<Record<string, string>> = {
  'files.unsupported_type': say.typeNotAllowed,
  'request.payload_too_large': say.tooLarge,
  'files.empty': say.isEmpty,
  'files.malware_detected': say.holdsMalware,
  'files.invalid_name': say.nameNotAllowed,
};

/** The line that says what is wrong with the file whose upload ended with `failure`, or `null` where nothing is. */
function faultOf(failure: UploadFailure): string | null {
  switch (failure.kind) {
    case 'unreadable':
      return say.cantBeRead;
    case 'refusal':
      return FAULTS[failure.code] ?? null;
    default:
      return null;
  }
}

/** How many transfers the window has begun, which numbers each: the shell tells of a transfer by its number. */
let begun = 0;

/** The uploads of the window while its frame is drawn, by the place that each goes to, which `draw` draws at each change. */
class HeldUploads {
  private places: ReadonlyMap<string, Uploads> = new Map();
  /** Whether the window's frame is drawn, after which an upload that ends says nothing. */
  private drawn = false;

  constructor(private readonly draw: (places: ReadonlyMap<string, Uploads>) => void) {}

  /** Holds uploads until the function that this gives is called, as the window's frame goes, which stops each that is under way. */
  readonly attach = (): (() => void) => {
    this.drawn = true;
    return () => {
      this.drawn = false;
      for (const { transfer } of [...this.places.values()].flatMap(({ underWay }) => underWay)) {
        stopTransfer(transfer).catch(() => write('error', 'transfer.unstopped', {}));
      }
      this.places = new Map();
    };
  };

  /** Takes the shell's word that the transfer `transfer` is at `percent`. */
  readonly told = ({ transfer, percent }: { readonly transfer: number; readonly percent: number }): void => {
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
   * fault, and otherwise the toast of an action that failed says so.
   */
  readonly begin = <R extends UploadRequest>(
    place: string,
    request: R,
    { file, name, size }: ChosenFile,
    done: (answer: AnswerTo<R['operation']>) => void,
  ): number => {
    begun += 1;
    const transfer = begun;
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
        const why = faultOf(failure);
        if (why !== null) {
          this.change(place, ({ underWay, refused }) => ({
            underWay,
            refused: [{ transfer, name, why }, ...refused],
          }));
        } else if (failure.kind !== 'unreadable') {
          toastFailure(say.couldntUpload(name), failure);
        }
      },
    );
    return transfer;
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
    this.places = new Map(this.places).set(place, how(this.places.get(place) ?? NONE));
    this.draw(this.places);
  }
}

/** The uploads that `HeldTransfers` holds, by the place that each goes to, and what begins and dismisses one. */
const Held = createContext<{
  readonly places: ReadonlyMap<string, Uploads>;
  readonly held: HeldUploads;
} | null>(null);

/**
 * Holds the uploads of what it draws, `children`, while it is drawn: the window's composition file
 * draws the window's frame in it, so that an upload goes on as the person opens another page or
 * another workspace, and stops where the session ends (SHELL-117).
 */
export function HeldTransfers({ children }: { readonly children: ReactNode }) {
  const [places, draw] = useState<ReadonlyMap<string, Uploads>>(new Map());
  const [held] = useState(() => new HeldUploads(draw));
  useLayoutEffect(() => held.attach(), [held]);
  useLayoutEffect(() => {
    const { stop } = listened('transfer', onTransfer(held.told));
    return stop;
  }, [held]);
  const given = useMemo(() => ({ places, held }), [places, held]);
  return <Held value={given}>{children}</Held>;
}

/** The uploads to one place, with what begins one there, and gives its number, and what dismisses one that was refused. */
interface UploadsThere extends Uploads {
  readonly begin: <R extends UploadRequest>(
    request: R,
    chosen: ChosenFile,
    done: (answer: AnswerTo<R['operation']>) => void,
  ) => number;
  readonly dismiss: (transfer: number) => void;
}

/** The uploads to `place`, a name that the area gives where its files go, in what `HeldTransfers` draws. Throws in what it doesn't draw. */
export function useUploads(place: string): UploadsThere {
  const given = use(Held);
  if (given === null) {
    throw new Error('the uploads are held by what HeldTransfers draws');
  }
  const { places, held } = given;
  const begin = useCallback<UploadsThere['begin']>(
    (request, chosen, done) => held.begin(place, request, chosen, done),
    [held, place],
  );
  const dismiss = useCallback((transfer: number) => held.dismiss(place, transfer), [held, place]);
  return { ...(places.get(place) ?? NONE), begin, dismiss };
}
