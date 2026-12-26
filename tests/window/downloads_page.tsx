// The page of files on which the window tests of the downloads download one (TEST-07): two files, each with
// its button, as an area draws them, what the page heard and says of a file that is gone, and what it shows.

import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import type { DownloadRequest } from '../../src/contract';
import {
  DownloadButton,
  FileName,
  HeldTransfers,
  Toasts,
  useDownloads,
  useFileGone,
  useLostFocus,
} from '../../src/shell';
import { comes, type Ends, holdsDownloads, PLACE } from './downloads';
import { type Drawn, draw } from './draw';
import { type StandInShell, shellTakingLines } from './shell';

/** The two files that the page of a test offers, each by its ID, with its name and its size. */
export const REPORT = { id: 'a', name: 'Q3 report.pdf', size: 1_200_000 };
export const NOTES = { id: 'b', name: 'notes.txt', size: 2_000 };

/** The request of the bytes of the file whose ID is `id`. */
export function requestOf(id: string): DownloadRequest {
  return { operation: 'GET /v1/users/me/files/{file_id}/content', path: { file_id: id } };
}

/** The ID of each file of which the API said that it is gone, in turn. */
let gone: string[] = [];
const takesGone = (id: string): void => {
  gone.push(id);
};

/** The ID of each file of which the page heard that the API said that it is gone, in turn. */
export const heardGone = (): readonly string[] => gone;

/** What a test calls as the area does with the ID of a file that a frame says is gone. */
let fileGone: (id: string) => void = () => undefined;

/** Says of the file `file` that it is gone, as an area does that heard a frame (SHELL-138). */
export function saysGone({ id }: { readonly id: string }): void {
  act(() => fileGone(id));
}

/** A page of files, as an area draws one: each file's name with its button. */
function Files() {
  const { downloads, begin, resume, stop } = useDownloads(takesGone);
  const focus = useLostFocus();
  fileGone = useFileGone();
  return (
    <main>
      <ul>
        {[REPORT, NOTES].map(({ id, name, size }) => (
          <li key={id}>
            <FileName name={name} download={downloads.get(id) ?? null} />
            <DownloadButton
              name={name}
              download={downloads.get(id) ?? null}
              focus={focus}
              onDownload={() => begin(id, { request: requestOf(id), name, size })}
              onStop={() => stop(id)}
              onResume={() => resume(id)}
            />
          </li>
        ))}
      </ul>
    </main>
  );
}

/** What the window draws while the page of the files shows, or `another` page. */
export function drawing(another?: 'another') {
  return (
    <>
      <HeldTransfers>{another ? <main>Another page</main> : <Files />}</HeldTransfers>
      <Toasts />
    </>
  );
}

/** The page of the files, drawn on a stand-in for the shell. */
interface Page {
  readonly shell: StandInShell;
  readonly ends: Ends;
  readonly redraw: Drawn['redraw'];
}

/** Draws the page of the files, whose person chooses `places` in the save panels, in turn. */
export function drawnFor(...places: (typeof PLACE | null)[]): Page {
  gone = [];
  const shell = shellTakingLines();
  const ends = holdsDownloads(shell, ...places);
  return { shell, ends, redraw: draw(drawing()).redraw };
}

/** The button named `name`, whichever file it is of. */
export const button = (name: string): HTMLElement => screen.getByRole('button', { name });

/** Draws the page, whose person downloads the report to {@link PLACE}, of which 58% came. */
export async function downloadingTheReport(): Promise<Page> {
  const page = drawnFor(PLACE);
  await userEvent.click(button('Download Q3 report.pdf'));
  await comes(page.shell, 0, 58);
  return page;
}

/** The words that the page shows of the report, without its button's. */
export function theReport(): string | null | undefined {
  return screen.getAllByRole('listitem')[0]?.textContent;
}

/** The words that the page shows of the notes, without their button's. */
export function theNotes(): string | null | undefined {
  return screen.getAllByRole('listitem')[1]?.textContent;
}

/** The page on which the report's download was stopped, and begun again, of which 3% came. */
export async function begunAgainOnceStopped(): Promise<Page> {
  const page = await downloadingTheReport();
  await userEvent.click(button('Stop downloading Q3 report.pdf'));
  await userEvent.click(button('Download Q3 report.pdf'));
  await comes(page.shell, 1, 3);
  return page;
}
