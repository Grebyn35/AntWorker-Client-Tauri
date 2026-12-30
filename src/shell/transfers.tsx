// The uploads and the downloads that the window holds while its frame is drawn, so that one goes on
// while the person looks at another page (SHELL-117, SHELL-132): the part of the window that holds
// them, which hears of the shell how far each is, and what an area reads and begins of them.

import { createContext, type ReactNode, use, useLayoutEffect, useMemo, useState } from 'react';
import type { AnswerTo, UploadRequest } from '../contract';
import { type ChosenFile, onTransfer, stopTransfer, type TransferProgress } from './bridge';
import { type DownloadableFile, type Downloads, HeldDownloads } from './downloads';
import { write } from './logger';
import { SaidOfTransfers } from './said';
import { listened } from './told';
import { HeldUploads, NO_UPLOADS, type OwnWords, type Uploads } from './uploads';

/** What holds the uploads, and what holds the downloads. */
export interface Transfers {
  /** Holds transfers from now on, as the window's frame is drawn. */
  readonly comes: () => void;
  /** Holds none any more, as the window's frame goes, and gives the number of each that it held. */
  readonly goes: () => number[];
  /** Takes the shell's word of how far a transfer is, which may be another's. */
  readonly told: (progress: TransferProgress) => void;
}

/** How many transfers the window has begun, which numbers each: the shell tells of a transfer by its number. */
let begun = 0;

/** The number of the next transfer. */
function nextNumber(): number {
  begun += 1;
  return begun;
}

/** Has the shell stop the transfer `transfer`. */
function stops(transfer: number): void {
  stopTransfer(transfer).catch(() => write('error', 'transfer.unstopped', {}));
}

/** What `HeldTransfers` holds, with what begins and ends a transfer. */
const Held = createContext<{
  readonly uploads: ReadonlyMap<string, Uploads>;
  readonly downloads: Downloads;
  readonly heldUploads: HeldUploads;
  readonly heldDownloads: HeldDownloads;
} | null>(null);

/**
 * Holds the uploads and the downloads of what it draws, `children`, while it is drawn: the window's
 * composition file draws the window's frame in it, so that one goes on as the person opens another
 * page or another workspace, and stops where the session ends, with the toasts that name a file
 * (SHELL-117, SHELL-132).
 */
export function HeldTransfers({ children }: { readonly children: ReactNode }) {
  const [uploads, drawUploads] = useState<ReadonlyMap<string, Uploads>>(new Map());
  const [downloads, drawDownloads] = useState<Downloads>(new Map());
  const [said] = useState(() => new SaidOfTransfers());
  const [heldUploads] = useState(() => new HeldUploads(drawUploads, nextNumber, said.says));
  const [heldDownloads] = useState(() => new HeldDownloads(drawDownloads, nextNumber, stops, said.says));
  useLayoutEffect(() => {
    const held: readonly Transfers[] = [heldUploads, heldDownloads];
    const { stop } = listened(
      'transfer',
      onTransfer((progress) => {
        for (const { told } of held) {
          told(progress);
        }
      }),
    );
    said.comes();
    for (const { comes } of held) {
      comes();
    }
    return () => {
      stop();
      said.goes();
      for (const transfer of held.flatMap(({ goes }) => goes())) {
        stops(transfer);
      }
    };
  }, [said, heldUploads, heldDownloads]);
  const given = useMemo(
    () => ({ uploads, downloads, heldUploads, heldDownloads }),
    [uploads, downloads, heldUploads, heldDownloads],
  );
  return <Held value={given}>{children}</Held>;
}

/** What `HeldTransfers` holds. Throws in what it doesn't draw. */
function useHeld() {
  const held = use(Held);
  if (held === null) {
    throw new Error('the uploads and the downloads are held by what HeldTransfers draws');
  }
  return held;
}

/**
 * The uploads to one place, with what begins one there, and gives its number, of whose failure the area
 * says what it gives as `own`, where it gives any, and what dismisses one that was refused.
 */
interface UploadsThere extends Uploads {
  readonly begin: <R extends UploadRequest>(
    request: R,
    chosen: ChosenFile,
    done: (answer: AnswerTo<R['operation']>) => void,
    own?: OwnWords,
  ) => number;
  /** Holds as refused a file that the shell couldn't read as the person chose it, with the line that says so. */
  readonly refuse: (why: string) => void;
  readonly dismiss: (transfer: number) => void;
}

/** The uploads to `place`, a name that the area gives where its files go, in what `HeldTransfers` draws. */
export function useUploads(place: string): UploadsThere {
  const { uploads, heldUploads: held } = useHeld();
  return {
    ...(uploads.get(place) ?? NO_UPLOADS),
    begin: (request, chosen, done, own) => held.begin(place, request, chosen, done, own),
    refuse: (why) => held.refuse(place, why),
    dismiss: (transfer) => held.dismiss(place, transfer),
  };
}

/** The downloads by the ID of each file, with what begins, resumes and stops one. */
interface DownloadsHeld {
  readonly downloads: Downloads;
  readonly begin: (id: string, file: DownloadableFile) => void;
  readonly resume: (id: string) => void;
  readonly stop: (id: string) => void;
}

/**
 * The downloads, by the ID that the API gave each file, in what `HeldTransfers` draws. While the part
 * that calls this is drawn, `onGone` takes the ID of each file whose download is refused since the file
 * is gone, also of one that another part began (UI-06).
 */
export function useDownloads(onGone: (id: string) => void): DownloadsHeld {
  const { downloads, heldDownloads: held } = useHeld();
  useLayoutEffect(() => held.tellsGone(onGone), [held, onGone]);
  return { downloads, begin: held.begin, resume: held.resume, stop: held.stop };
}

/** What an area calls with the ID of each file of its own that a frame says is gone, in what `HeldTransfers` draws (SHELL-138). */
export function useFileGone(): (id: string) => void {
  return useHeld().heldDownloads.fileGone;
}
