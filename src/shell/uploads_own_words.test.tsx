import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { draw } from '../../tests/window/draw';
import { type Reply, type StandInShell, shellTakingLines } from '../../tests/window/shell';
import { BUDGET } from '../../tests/window/uploads';
import { HeldTransfers, type SendFailure, Toasts, useUploads } from './index';

const UPLOAD = 'PUT /v1/users/me/avatar';
const UPLOAD_FILE = 'POST /v1/users/me/files';

/** The failures that the area of the test was given to say, in the order in which they came. */
let failures: SendFailure[] = [];

/** What an area draws of the uploads to a place that is no list of files, of whose failures it says its own words. */
function Photo() {
  const { refused, begin } = useUploads('photo');
  const own = {
    faults: { refused: { 'request.payload_too_large': 'Too large a photo.' }, unreadable: 'No such photo.' },
    fails: (failure: SendFailure) => failures.push(failure),
  };
  const uploadsFile = () =>
    begin({ operation: UPLOAD_FILE, query: { visibility: 'private' } }, BUDGET, () => undefined, own);
  return (
    <main>
      <button type="button" onClick={() => begin({ operation: UPLOAD }, BUDGET, () => undefined, own)}>
        Upload
      </button>
      <button type="button" onClick={uploadsFile}>
        Upload a file
      </button>
      <ul aria-label="Refused">
        {refused.map(({ transfer, why }) => (
          <li key={transfer}>{why}</li>
        ))}
      </ul>
    </main>
  );
}

/** Uploads a photo, whose uploads the stand-in answers with `replies`, in turn, once for each. */
async function uploads(...replies: Reply[]): Promise<StandInShell> {
  failures = [];
  const shell = shellTakingLines();
  shell.replies(UPLOAD, ...replies);
  draw(
    <>
      <HeldTransfers>
        <Photo />
      </HeldTransfers>
      <Toasts />
    </>,
  );
  for (const _ of replies) {
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));
  }
  return shell;
}

/** The lines of the uploads that were refused. */
const lines = (): (string | null)[] =>
  screen.queryAllByRole('listitem').map(({ textContent }) => textContent);

test('shell_141_the_line_of_a_file_at_fault_is_the_area_s_own', async () => {
  const shell = await uploads({ kind: 'refusal', status: 413, code: 'request.payload_too_large' });
  await waitFor(() => expect(lines()).toEqual(['Too large a photo.']));

  shell.answer('upload', () => Promise.reject({ kind: 'unreadable' }));
  await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

  await waitFor(() => expect(lines()).toEqual(['No such photo.', 'Too large a photo.']));
  expect(failures).toEqual([]);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('shell_141_the_area_is_given_each_other_failure_and_no_toast_shows', async () => {
  await uploads(INTERNAL_ERROR, { kind: 'no_answer' }, { kind: 'undocumented' });

  await waitFor(() => expect(failures).toHaveLength(3));
  expect(failures.map(({ kind }) => kind)).toEqual(['refusal', 'no_answer', 'undocumented']);
  expect(lines()).toEqual([]);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('shell_141_a_refusal_that_shell_has_a_line_for_and_the_area_doesnt_is_given_to_the_area_too', async () => {
  const shell = await uploads();
  shell.replies(UPLOAD_FILE, { kind: 'refusal', status: 400, code: 'files.empty' });

  await userEvent.click(screen.getByRole('button', { name: 'Upload a file' }));

  await waitFor(() => expect(failures).toMatchObject([{ kind: 'refusal', code: 'files.empty' }]));
  expect(lines()).toEqual([]);
});

test('shell_141_an_upload_that_was_stopped_gives_the_area_nothing', async () => {
  const shell = await uploads();
  shell.answer('upload', () => Promise.reject({ kind: 'stopped' }));

  await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

  expect(shell.inputsOf('upload')).toHaveLength(1);
  expect(failures).toEqual([]);
  expect(lines()).toEqual([]);
});
