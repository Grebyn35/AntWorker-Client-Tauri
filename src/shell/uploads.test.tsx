import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, useRef } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { type Drawn, draw, settled, undraw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { deferred } from '../../tests/window/page';
import { type Reply, type StandInShell, shellTakingLines } from '../../tests/window/shell';
import { USER } from '../../tests/window/start';
import { expectStoppedWithNoLine } from '../../tests/window/told';
import { BUDGET, goes, SETUP, uploadsOf } from '../../tests/window/uploads';
import type { AnswerTo } from '../contract';
import {
  type ChosenFile,
  HeldTransfers,
  RefusedUploads,
  Toasts,
  UploadName,
  useLostFocus,
  useUploads,
} from './index';

const UPLOAD = 'POST /v1/users/me/files';

/** The answer of 201 to an upload, as the copy of the contract documents it. */
const UPLOADED: Reply = {
  kind: 'success',
  status: 201,
  body: {
    id: '3f2e1d0c-9b8a-4765-8432-1f0e9d8c7b6a',
    user_id: USER,
    name: 'budget.xlsx',
    media_type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    size_bytes: 640_000,
    visibility: 'private',
    content_url: '/v1/users/me/files/f/content?expires=1',
    content_url_expires_at: '2026-12-25T11:00:00Z',
    created_at: '2026-12-25T10:00:00Z',
  },
};

/** What the uploads of a test ended with, in the order in which each came. */
let ended: AnswerTo<typeof UPLOAD>[] = [];

/** The file that the person of a test chooses only once the test has them do so. */
let chosenLater = deferred<ChosenFile>();

/**
 * A page of the files of the place `place`, as an area draws one: a search field, a button that uploads
 * each file that a test picks, one that uploads a file once it is chosen, the notices of those that were refused, and those that are under way.
 */
function Files({ place }: { readonly place: string }) {
  const { underWay, refused, begin, dismiss } = useUploads(place);
  const field = useRef<HTMLInputElement>(null);
  const focus = useLostFocus(() => field.current?.focus());
  const uploads = (chosen: ChosenFile) => () =>
    begin({ operation: UPLOAD, query: { visibility: 'private' } }, chosen, (answer) => ended.push(answer));
  return (
    <main>
      <h1>{place}</h1>
      <input ref={field} type="search" aria-label="Search" />
      {[BUDGET, SETUP].map((chosen) => (
        <button key={chosen.name} type="button" onClick={uploads(chosen)}>
          Upload {chosen.name}
        </button>
      ))}
      <button type="button" onClick={() => void chosenLater.promise.then((chosen) => uploads(chosen)())}>
        Upload later
      </button>
      <RefusedUploads refused={refused} onDismiss={dismiss} focus={focus} />
      <ul aria-label="Under way">
        {underWay.map((upload) => (
          <li key={upload.transfer}>
            <UploadName upload={upload} />
          </li>
        ))}
      </ul>
    </main>
  );
}

/** What the window draws while the page of `place` shows, or another page of no files. */
function drawing(place: string | null) {
  return (
    <>
      <HeldTransfers>
        {place === null ? (
          <main>
            <h1>Another page</h1>
          </main>
        ) : (
          <Files key={place} place={place} />
        )}
      </HeldTransfers>
      <Toasts />
    </>
  );
}

/** Draws the page of the files of `Acme`, on a stand-in for the shell that answers the uploads with `replies`, in turn. */
function drawnFor(...replies: Reply[]): { readonly shell: StandInShell; readonly redraw: Drawn['redraw'] } {
  ended = [];
  chosenLater = deferred();
  const shell = shellTakingLines();
  shell.answer('stop_transfer', () => null);
  shell.replies(UPLOAD, ...replies);
  return { shell, redraw: draw(drawing('Acme')).redraw };
}

/** Uploads `chosen` on the page that shows. */
async function uploads({ name }: ChosenFile): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: `Upload ${name}` }));
}

/** The words of each upload that shows as under way, in their order. */
function underWay(): (string | null)[] {
  return within(screen.getByRole('list', { name: 'Under way' }))
    .queryAllByRole('listitem')
    .map((item) => item.textContent);
}

/** The words of the notices that show, in their order, each its title and its line. */
function notices(): (string | null)[][] {
  return screen
    .queryAllByRole('alert')
    .map((notice) => [...notice.children].map((words) => words.textContent));
}

test('shell_117_an_upload_goes_on_while_another_page_shows_and_the_page_of_its_place_shows_it_again', async () => {
  const { shell, redraw } = drawnFor({ kind: 'waits' });
  await uploads(BUDGET);

  redraw(drawing(null));
  await goes(shell, 0, 34);
  redraw(drawing('Hooli'));
  const elsewhere = underWay();
  redraw(drawing('Acme'));

  expect(elsewhere).toEqual([]);
  expect(underWay()).toEqual(['budget.xlsx34%']);
  expect(shell.inputsOf('stop_transfer')).toEqual([]);
});

test('shell_117_each_upload_sends_the_file_that_was_chosen_under_a_number_of_its_own_and_the_one_that_began_last_stands_first', async () => {
  const { shell } = drawnFor({ kind: 'waits' });

  await uploads(BUDGET);
  await uploads(SETUP);

  const [first, second] = uploadsOf(shell);
  const request = { operation: UPLOAD, query: { visibility: 'private' } };
  expect([first, second]).toMatchObject([
    { request, file: BUDGET.file },
    { request, file: SETUP.file },
  ]);
  expect(first?.transfer).not.toBe(second?.transfer);
  expect(underWay()).toEqual(['setup.exe0%', 'budget.xlsx0%']);
});

test('shell_117_the_area_gets_the_answer_of_an_upload_and_the_upload_is_under_way_no_more', async () => {
  const { shell } = drawnFor({ kind: 'waits' }, UPLOADED);
  await uploads(BUDGET);
  await uploads(SETUP);

  await waitFor(() => expect(ended).toHaveLength(1));
  expect(ended[0]).toMatchObject({ status: 201, body: { name: 'budget.xlsx' } });
  expect(underWay()).toEqual(['budget.xlsx0%']);
  expect(shell.inputsOf('stop_transfer')).toEqual([]);
});

test('shell_117_once_the_windows_frame_goes_each_upload_is_stopped_and_nothing_is_said_of_its_end', async () => {
  const { shell, redraw } = drawnFor({ kind: 'waits' });
  await uploads(BUDGET);
  await uploads(SETUP);
  redraw(drawing('Hooli'));
  await uploads(BUDGET);

  redraw(<Toasts />);
  shell.answerWaiting(UPLOAD, UPLOADED);
  shell.answerWaiting(UPLOAD, INTERNAL_ERROR);
  shell.answerWaiting(UPLOAD, { kind: 'refusal', status: 400, code: 'files.empty' });
  await settled();

  const numbers = uploadsOf(shell).map(({ transfer }) => transfer);
  const stopped = shell.inputsOf('stop_transfer').map((input) => (input as { transfer: number }).transfer);
  expect(stopped).toHaveLength(3);
  expect(new Set(stopped)).toEqual(new Set(numbers));
  expect(ended).toEqual([]);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('shell_117_an_upload_that_an_area_begins_once_the_windows_frame_has_gone_sends_nothing', async () => {
  const { shell } = drawnFor({ kind: 'waits' });
  const upload = screen.getByRole('button', { name: 'Upload later' });
  await userEvent.click(upload);
  undraw();

  await act(async () => chosenLater.resolve(BUDGET));
  await settled();

  expect(uploadsOf(shell)).toEqual([]);
  expect(shell.inputsOf('stop_transfer')).toEqual([]);
});

test('shell_117_an_upload_that_the_shell_can_t_stop_is_a_line_of_the_log', async () => {
  const { shell } = drawnFor({ kind: 'waits' });
  await uploads(BUDGET);
  shell.refuse('plugin:shell|stop_transfer');

  undraw();

  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'error', event: 'transfer.unstopped', values: {} },
    }),
  );
});

test('shell_118_an_upload_shows_how_many_percent_of_its_file_went_and_checking_once_all_of_it_did', async () => {
  const { shell } = drawnFor({ kind: 'waits' });
  await uploads(BUDGET);
  await uploads(SETUP);
  const shown = [underWay()];

  await goes(shell, 0, 34);
  shown.push(underWay());
  await goes(shell, 0, 99);
  await goes(shell, 1, 100);
  shown.push(underWay());

  expect(shown).toEqual([
    ['setup.exe0%', 'budget.xlsx0%'],
    ['setup.exe0%', 'budget.xlsx34%'],
    ['setup.exeChecking', 'budget.xlsx99%'],
  ]);
  const [checked, going] = screen.getAllByRole('listitem') as [HTMLElement, HTMLElement];
  expect(checked.querySelector('.spinner')?.getAttribute('aria-hidden')).toBe('true');
  expect(within(checked).getByRole('status').textContent).toBe('Checking');
  expect(within(checked).queryByRole('progressbar')).toBeNull();
  const progress = within(going).getByRole('progressbar', { name: 'budget.xlsx' });
  expect([progress.ariaValueNow, progress.ariaValueText]).toEqual(['99', '99%']);
  expect(within(going).getByRole('status').textContent).toBe('');
});

test('shell_118_where_the_window_can_t_listen_for_the_shells_word_the_log_says_so_and_an_upload_goes_all_the_same', async () => {
  const shell = shellTakingLines();
  shell.refuse('plugin:event|listen');
  shell.replies(UPLOAD, UPLOADED);
  ended = [];
  draw(drawing('Acme'));

  await uploads(BUDGET);

  await waitFor(() => expect(ended).toHaveLength(1));
  expect(shell.inputsOf('log')).toContainEqual({
    line: { level: 'error', event: 'message.unheard', values: { message: 'transfer' } },
  });
});

test('shell_118_once_the_windows_frame_goes_the_window_stops_listening', async () => {
  const { shell } = drawnFor(UPLOADED);
  await settled();

  undraw();

  await expectStoppedWithNoLine(shell, 'transfer');
});

test('shell_123_a_file_that_the_api_refused_for_a_fault_of_its_own_has_a_notice_with_the_line_of_the_fault_and_no_toast', async () => {
  for (const [status, code, why] of [
    [422, 'files.unsupported_type', 'This type of file is not allowed here.'],
    [413, 'request.payload_too_large', 'It is larger than this deployment allows.'],
    [400, 'files.empty', 'It is empty.'],
    [422, 'files.malware_detected', 'It was found to hold malware.'],
    [400, 'files.invalid_name', 'Its name is not allowed here.'],
  ] as const) {
    drawnFor({ kind: 'refusal', status, code });

    await uploads(SETUP);

    await waitFor(() => expect(notices()).toEqual([['setup.exe was not added', why]]));
    expect(underWay()).toEqual([]);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('shell_123_a_file_that_the_shell_can_t_read_any_more_has_a_notice_too', async () => {
  const { shell } = drawnFor(UPLOADED);
  shell.answer('upload', () => Promise.reject({ kind: 'unreadable' }));

  await uploads(BUDGET);

  await waitFor(() => expect(notices()).toEqual([['budget.xlsx was not added', "It can't be read."]]));
});

test('shell_119_a_notice_stays_while_the_person_looks_away_until_they_dismiss_it_and_focus_goes_on', async () => {
  const { shell, redraw } = drawnFor({ kind: 'waits' });
  await uploads(BUDGET);
  await uploads(SETUP);
  // The one that began last is refused first.
  await act(async () =>
    shell.answerNewestWaiting(UPLOAD, {
      kind: 'refusal',
      status: 422,
      code: 'files.unsupported_type',
    }),
  );
  await act(async () => shell.answerWaiting(UPLOAD, { kind: 'refusal', status: 400, code: 'files.empty' }));
  await waitFor(() => expect(notices()).toHaveLength(2));
  redraw(drawing(null));
  redraw(drawing('Acme'));
  expect(notices().map(([title]) => title)).toEqual(['budget.xlsx was not added', 'setup.exe was not added']);

  await userEvent.click(screen.getAllByRole('button', { name: 'Dismiss' })[0] as HTMLElement);

  expect(notices()).toEqual([['setup.exe was not added', 'This type of file is not allowed here.']]);
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('searchbox')));
});

test('shell_120_an_upload_that_the_api_refused_for_another_reason_says_so_in_a_toast_and_shows_no_notice', async () => {
  drawnFor(INTERNAL_ERROR);

  await uploads(BUDGET);

  await screen.findByRole('alertdialog', { name: "Couldn't upload budget.xlsx" });
  expect(notices()).toEqual([]);
  expect(underWay()).toEqual([]);
});

test('shell_120_an_upload_that_got_no_answer_says_so_in_the_toast_of_no_connection', async () => {
  drawnFor({ kind: 'no_answer' });

  await uploads(BUDGET);

  await screen.findByRole('alertdialog', { name: 'No connection' });
  expect(notices()).toEqual([]);
  expect(underWay()).toEqual([]);
});

test('shell_120_an_upload_that_ends_as_stopped_says_nothing', async () => {
  const { shell } = drawnFor(UPLOADED);
  shell.answer('upload', () => Promise.reject({ kind: 'stopped' }));

  await uploads(BUDGET);
  await settled();

  expect(underWay()).toEqual([]);
  expect(notices()).toEqual([]);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});
