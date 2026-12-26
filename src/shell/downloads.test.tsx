import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { focusByKeyboard } from '../../tests/window/controls';
import { comes, downloadsOf, type Ends, holdsDownloads, PLACE } from '../../tests/window/downloads';
import { type Drawn, draw, settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { deferred, toastOf, tooltip } from '../../tests/window/page';
import { REFUSED, type StandInShell, shellTakingLines } from '../../tests/window/shell';
import { giveSystemTheme, reduceMotion } from '../../tests/window/system';
import { Icons } from '../components';
import type { DownloadRequest } from '../contract';
import {
  DownloadButton,
  FileName,
  HeldTransfers,
  Toasts,
  useDownloads,
  useFileGone,
  useLostFocus,
} from './index';

/** The two files that the page of a test offers, each by its ID, with its name and its size. */
const REPORT = { id: 'a', name: 'Q3 report.pdf', size: 1_200_000 };
const NOTES = { id: 'b', name: 'notes.txt', size: 2_000 };

/** The request of the bytes of the file whose ID is `id`. */
function requestOf(id: string): DownloadRequest {
  return { operation: 'GET /v1/users/me/files/{file_id}/content', path: { file_id: id } };
}

/** The ID of each file of which the API said that it is gone, in turn. */
let gone: string[] = [];
const takesGone = (id: string): void => {
  gone.push(id);
};

/** What a test calls as the area does with the ID of a file that a frame says is gone. */
let fileGone: (id: string) => void = () => undefined;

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
function drawing(another?: 'another') {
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
function drawnFor(...places: (typeof PLACE | null)[]): Page {
  gone = [];
  const shell = shellTakingLines();
  const ends = holdsDownloads(shell, ...places);
  return { shell, ends, redraw: draw(drawing()).redraw };
}

/** The button named `name`, whichever file it is of. */
const button = (name: string): HTMLElement => screen.getByRole('button', { name });

/** Draws the page, whose person downloads the report to {@link PLACE}, of which 58% came. */
async function downloadingTheReport(): Promise<Page> {
  const page = drawnFor(PLACE);
  await userEvent.click(button('Download Q3 report.pdf'));
  await comes(page.shell, 0, 58);
  return page;
}

/** The words that the page shows of the report, without its button's. */
function theReport(): string | null | undefined {
  return screen.getAllByRole('listitem')[0]?.textContent;
}

/** What stands before the report's name: the path that its icon draws, or `spinner`. */
function beforeTheReport(): string | null | undefined {
  const before = screen.getAllByRole('listitem')[0]?.querySelector('[aria-hidden="true"]');
  return before?.matches('.spinner') || before?.querySelector('.spinner')
    ? 'spinner'
    : before?.querySelector('path')?.getAttribute('d');
}

/** The first path that the kit's icon `name` draws. */
function drawingOf(name: 'Page' | 'WarningCircle'): string | undefined {
  const Icon = Icons[name];
  return / d="([^"]+)"/.exec(renderToStaticMarkup(<Icon />))?.[1];
}

/** The words that the page shows of the notes, without their button's. */
function theNotes(): string | null | undefined {
  return screen.getAllByRole('listitem')[1]?.textContent;
}

test('shell_132_a_download_asks_for_its_place_first_and_sends_nothing_where_none_is_chosen', async () => {
  const { shell } = drawnFor(null, PLACE);
  await userEvent.click(button('Download Q3 report.pdf'));
  expect(shell.inputsOf('choose_place')).toEqual([{ name: 'Q3 report.pdf' }]);
  expect(downloadsOf(shell)).toEqual([]);

  await userEvent.click(button('Download Q3 report.pdf'));

  expect(downloadsOf(shell)).toMatchObject([
    { request: requestOf(REPORT.id), place: PLACE.place, size: REPORT.size },
  ]);
  expect(button('Stop downloading Q3 report.pdf')).toBeDefined();
  expect(button('Download notes.txt')).toBeDefined();
});

test('shell_132_while_a_save_panel_is_open_no_other_is_asked_for', async () => {
  const { shell } = drawnFor(PLACE);
  let choose = (_place: typeof PLACE | null): void => undefined;
  shell.answer('choose_place', () => new Promise((chosen) => (choose = chosen)));

  await userEvent.click(button('Download Q3 report.pdf'));
  await userEvent.click(button('Download notes.txt'));
  expect(shell.inputsOf('choose_place')).toEqual([{ name: REPORT.name }]);
  choose(null);
  await settled();
  await userEvent.click(button('Download notes.txt'));

  expect(shell.inputsOf('choose_place')).toEqual([{ name: REPORT.name }, { name: NOTES.name }]);
});

test('shell_132_a_download_goes_on_while_another_page_shows_and_the_page_of_the_files_shows_it_again', async () => {
  const { shell, redraw } = await downloadingTheReport();

  redraw(drawing('another'));
  await comes(shell, 0, 70);
  redraw(drawing());

  expect(theReport()).toBe('Q3 report.pdf70%');
  expect(shell.inputsOf('stop_transfer')).toEqual([]);
});

test('shell_132_once_the_windows_frame_goes_each_download_is_stopped_one_that_broke_too_and_nothing_is_said', async () => {
  const { shell, ends, redraw } = await downloadingTheReport();
  await userEvent.click(button('Download notes.txt'));
  await ends.failed(1, { kind: 'broke' });

  redraw(<Toasts />);
  await ends.saved(0);
  await settled();

  const numbers = downloadsOf(shell).map(({ transfer }) => ({ transfer }));
  expect(shell.inputsOf('stop_transfer')).toEqual(numbers);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('shell_132_a_folder_that_isn_t_shown_once_the_windows_frame_has_gone_says_nothing', async () => {
  giveSystemTheme(window, false);
  reduceMotion();
  const { shell, ends, redraw } = await downloadingTheReport();
  const shows = deferred<null>();
  shell.answer('show_in_folder', () => shows.promise);
  await ends.saved(0);
  await userEvent.click(button('Show in folder'));
  redraw(<Toasts />);

  await act(async () => shows.reject('not_shown'));
  await settled();

  expect(screen.queryByRole('alertdialog', { name: /^Couldn't/ })).toBeNull();
});

test('shell_132_a_download_of_a_frame_that_went_says_nothing_under_the_next_one', async () => {
  const { ends, redraw } = await downloadingTheReport();
  redraw(<Toasts />);
  redraw(drawing());

  await ends.saved(0);
  await settled();

  expect(theReport()).toBe('Q3 report.pdf');
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('shell_132_once_the_windows_frame_has_gone_a_download_that_is_refused_says_nothing', async () => {
  const { ends, redraw } = await downloadingTheReport();

  redraw(<Toasts />);
  await ends.failed(0, REFUSED);
  await settled();

  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('shell_132_a_place_that_is_chosen_once_the_windows_frame_has_gone_begins_nothing', async () => {
  const { shell, redraw } = drawnFor(PLACE);
  let choose = (_place: typeof PLACE | null): void => undefined;
  shell.answer('choose_place', () => new Promise((chosen) => (choose = chosen)));
  await userEvent.click(button('Download Q3 report.pdf'));

  redraw(<Toasts />);
  choose(PLACE);
  await settled();

  expect(downloadsOf(shell)).toEqual([]);
});

test('shell_132_a_panel_that_the_shell_can_t_open_is_a_line_of_the_log', async () => {
  const { shell } = drawnFor(PLACE);
  shell.refuse('plugin:shell|choose_place');

  await userEvent.click(button('Download Q3 report.pdf'));

  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'error', event: 'place.unanswered', values: {} },
    }),
  );
});

test('shell_133_a_file_shows_how_far_its_download_is_and_its_button_stops_it_with_the_focus_that_it_held', async () => {
  const { shell } = drawnFor(PLACE);
  const pressed = button('Download Q3 report.pdf');
  expect(beforeTheReport()).toBe(drawingOf('Page'));
  await focusByKeyboard(pressed);
  expect(tooltip()).toBe('Download');

  await userEvent.keyboard('{Enter}');
  await comes(shell, 0, 58);

  expect(theReport()).toBe('Q3 report.pdf58%');
  expect(beforeTheReport()).toBe('spinner');
  const progress = screen.getByRole('progressbar', { name: 'Q3 report.pdf' });
  expect([progress.ariaValueNow, progress.ariaValueText]).toEqual(['58', '58%']);
  expect(document.activeElement).toBe(button('Stop downloading Q3 report.pdf'));
  await focusByKeyboard(button('Stop downloading Q3 report.pdf'));
  expect(tooltip()).toBe('Stop');
  await userEvent.keyboard('{Enter}');
  expect(theReport()).toBe('Q3 report.pdf');
  expect(document.activeElement).toBe(button('Download Q3 report.pdf'));
  expect(shell.inputsOf('stop_transfer')).toEqual([{ transfer: downloadsOf(shell)[0]?.transfer }]);
});

test('shell_133_of_two_downloads_each_shows_how_far_it_is', async () => {
  const { shell } = await downloadingTheReport();
  await userEvent.click(button('Download notes.txt'));

  await comes(shell, 1, 12);

  expect([theReport(), theNotes()]).toEqual(['Q3 report.pdf58%', 'notes.txt12%']);
});

test('shell_133_a_download_that_was_stopped_ends_nothing_of_the_files_next_one', async () => {
  const { shell, ends } = await downloadingTheReport();
  await userEvent.click(button('Stop downloading Q3 report.pdf'));
  await userEvent.click(button('Download Q3 report.pdf'));
  await comes(shell, 1, 3);

  await ends.failed(0, REFUSED);
  await settled();

  expect(theReport()).toBe('Q3 report.pdf3%');
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('shell_133_a_download_that_broke_says_where_and_its_button_resumes_it', async () => {
  const { shell, ends } = await downloadingTheReport();

  await ends.failed(0, { kind: 'broke' });

  expect(screen.getByRole('alert').textContent).toBe('Stopped at 58%');
  expect(theReport()).toBe('Q3 report.pdfStopped at 58%');
  expect(beforeTheReport()).toBe(drawingOf('WarningCircle'));
  await focusByKeyboard(button('Resume downloading Q3 report.pdf'));
  expect(tooltip()).toBe('Resume');
  await userEvent.keyboard('{Enter}');
  const [first, second] = downloadsOf(shell);
  expect(second).toEqual(first);
  expect(theReport()).toBe('Q3 report.pdf58%');
  expect(shell.inputsOf('choose_place')).toHaveLength(1);
});

test('shell_134_a_file_that_is_saved_has_a_toast_that_names_it_and_its_folder_whose_button_shows_it_there', async () => {
  const { shell, ends } = await downloadingTheReport();
  shell.answer('show_in_folder', () => null);

  await ends.saved(0);

  const said = toastOf('Q3.pdf saved');
  expect(within(said).getByText('In Downloads.')).toBeDefined();
  expect(theReport()).toBe('Q3 report.pdf');
  expect(button('Download Q3 report.pdf')).toBeDefined();
  await userEvent.click(within(said).getByRole('button', { name: 'Show in folder' }));
  expect(shell.inputsOf('show_in_folder')).toEqual([{ transfer: downloadsOf(shell)[0]?.transfer }]);
  expect(screen.queryByRole('alertdialog', { name: /^Couldn't/ })).toBeNull();
});

test('shell_134_a_file_that_took_its_place_before_the_stop_has_the_toast_of_a_saved_file_too', async () => {
  const { ends } = await downloadingTheReport();
  await userEvent.click(button('Stop downloading Q3 report.pdf'));

  await ends.saved(0);

  expect(within(toastOf('Q3.pdf saved')).getByRole('button', { name: 'Show in folder' })).toBeDefined();
  expect(theReport()).toBe('Q3 report.pdf');
});

test('shell_134_where_the_system_doesn_t_show_the_folder_a_toast_says_so', async () => {
  const { shell, ends } = await downloadingTheReport();
  shell.answer('show_in_folder', () => Promise.reject('not_shown'));
  await ends.saved(0);

  await userEvent.click(button('Show in folder'));

  const said = await waitFor(() => toastOf("Couldn't show Q3.pdf in its folder"));
  expect(within(said).getByText('Nothing was changed. Try again.')).toBeDefined();
});

test('shell_134_a_download_that_is_refused_ends_with_a_toast_and_nothing_to_resume', async () => {
  const { ends } = await downloadingTheReport();

  // A refusal of the area's own that says nothing of the file.
  await ends.failed(0, { ...REFUSED, status: 503, code: 'files.storage_unavailable' });

  expect(toastOf("Couldn't download Q3 report.pdf")).toBeDefined();
  expect(button('Download Q3 report.pdf')).toBeDefined();
  expect(gone).toEqual([]);
});

test('shell_134_of_a_file_that_is_gone_the_area_hears_beside_the_toast', async () => {
  const { ends } = await downloadingTheReport();

  await ends.failed(0, { ...REFUSED, status: 404, code: 'files.not_found' });

  expect(toastOf("Couldn't download Q3 report.pdf")).toBeDefined();
  expect(gone).toEqual([REPORT.id]);
});

test('shell_134_of_a_refusal_that_the_copy_documents_for_no_download_the_area_hears_nothing', async () => {
  const { shell } = drawnFor(PLACE);
  // TEST-04's exception: the copy lists the code for no operation (ARCH-07).
  const refused = { ...REFUSED, status: 404, code: 'quotas.plan_not_found' };
  shell.answer('download', () => Promise.reject(refused));

  await userEvent.click(button('Download Q3 report.pdf'));

  await waitFor(() => expect(toastOf("Couldn't download Q3 report.pdf")).toBeDefined());
  expect(gone).toEqual([]);
});

test('shell_134_of_a_file_that_is_gone_the_page_hears_that_is_drawn_then_and_none_that_has_gone', async () => {
  for (const [back, heard] of [
    [true, [REPORT.id]],
    [false, []],
  ] as const) {
    const { ends, redraw } = await downloadingTheReport();
    redraw(drawing('another'));
    if (back) {
      redraw(drawing());
    }

    await ends.failed(0, { ...REFUSED, status: 404, code: 'files.not_found' });

    expect(gone).toEqual(heard);
    undrawAndRemoveStandInShell();
  }
});

test('shell_133_the_button_keeps_the_focus_as_the_connection_breaks_and_as_it_resumes', async () => {
  const { ends } = await downloadingTheReport();
  button('Stop downloading Q3 report.pdf').focus();

  await ends.failed(0, { kind: 'broke' });
  expect(document.activeElement).toBe(button('Resume downloading Q3 report.pdf'));
  await userEvent.keyboard('{Enter}');

  expect(document.activeElement).toBe(button('Stop downloading Q3 report.pdf'));
});

test('shell_134_a_download_that_is_refused_as_it_is_resumed_has_nothing_left_to_resume', async () => {
  const { ends } = await downloadingTheReport();
  await ends.failed(0, { kind: 'broke' });
  await userEvent.click(button('Resume downloading Q3 report.pdf'));

  await ends.failed(1, REFUSED);

  expect(toastOf("Couldn't download Q3 report.pdf")).toBeDefined();
  expect(button('Download Q3 report.pdf')).toBeDefined();
});

test('shell_134_a_file_that_the_device_doesn_t_take_ends_with_a_toast_that_says_so', async () => {
  const { ends } = await downloadingTheReport();

  await ends.failed(0, { kind: 'unwritable' });

  const said = toastOf("Couldn't save Q3 report.pdf");
  expect(within(said).getByText('Nothing was changed. Try again.')).toBeDefined();
  expect(button('Download Q3 report.pdf')).toBeDefined();
});

test('shell_134_with_no_connection_the_toast_says_so_and_a_download_that_broke_before_can_be_resumed_again', async () => {
  const { ends } = await downloadingTheReport();
  await ends.failed(0, { kind: 'broke' });
  expect(screen.queryByRole('alertdialog')).toBeNull();
  await userEvent.click(button('Resume downloading Q3 report.pdf'));

  await ends.failed(1, { kind: 'no_answer' });

  expect(toastOf('No connection')).toBeDefined();
  expect(button('Resume downloading Q3 report.pdf')).toBeDefined();
  await userEvent.click(button('Download notes.txt'));
  await ends.failed(2, { kind: 'no_answer' });
  expect(button('Download notes.txt')).toBeDefined();
});

/** The words of the toast of a download that can't be resumed, since its file is gone. */
const CANT_GO_ON = 'Nothing was changed. This is no longer available.';

test('shell_138_a_download_whose_file_is_gone_goes_on_and_ends_with_a_toast_once_its_connection_breaks', async () => {
  const { shell, ends } = await downloadingTheReport();

  act(() => fileGone(REPORT.id));
  await comes(shell, 0, 70);
  expect(theReport()).toBe('Q3 report.pdf70%');
  expect(shell.inputsOf('stop_transfer')).toEqual([]);
  await ends.failed(0, { kind: 'broke' });

  expect(within(toastOf("Couldn't download Q3 report.pdf")).getByText(CANT_GO_ON)).toBeDefined();
  expect(theReport()).toBe('Q3 report.pdf');
  expect(shell.inputsOf('stop_transfer')).toEqual([{ transfer: downloadsOf(shell)[0]?.transfer }]);
});

test('shell_138_a_download_that_broke_ends_with_the_toast_as_its_file_goes', async () => {
  const { shell, ends } = await downloadingTheReport();
  await ends.failed(0, { kind: 'broke' });

  act(() => fileGone(REPORT.id));

  expect(within(toastOf("Couldn't download Q3 report.pdf")).getByText(CANT_GO_ON)).toBeDefined();
  expect(theReport()).toBe('Q3 report.pdf');
  expect(shell.inputsOf('stop_transfer')).toEqual([{ transfer: downloadsOf(shell)[0]?.transfer }]);
});

test('shell_138_one_that_got_no_answer_as_it_was_resumed_ends_so_too', async () => {
  const { shell, ends } = await downloadingTheReport();
  await ends.failed(0, { kind: 'broke' });
  await userEvent.click(button('Resume downloading Q3 report.pdf'));

  act(() => fileGone(REPORT.id));
  await ends.failed(1, { kind: 'no_answer' });

  expect(within(toastOf("Couldn't download Q3 report.pdf")).getByText(CANT_GO_ON)).toBeDefined();
  expect(shell.inputsOf('stop_transfer')).toHaveLength(1);
});

test('shell_138_the_file_is_saved_where_the_api_gives_it_whole_and_a_file_with_no_download_changes_nothing', async () => {
  const { shell, ends } = await downloadingTheReport();

  act(() => fileGone(NOTES.id));
  act(() => fileGone(REPORT.id));
  await ends.saved(0);

  expect(toastOf('Q3.pdf saved')).toBeDefined();
  expect(theNotes()).toBe('notes.txt');
  expect(shell.inputsOf('stop_transfer')).toEqual([]);
});
