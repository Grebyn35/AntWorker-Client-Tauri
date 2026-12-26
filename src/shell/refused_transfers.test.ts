import { expect, test } from 'vitest';
import { answeredOf, answering, DENIED, GONE, WORKSPACE } from '../../tests/window/answers';
import { checkReply } from '../../tests/window/reply_checks';
import { shellTakingLines } from '../../tests/window/shell';
import { download, upload } from './bridge';

const UPLOAD = 'POST /v1/workspaces/{workspace_id}/files';
const CONTENT = 'GET /v1/workspaces/{workspace_id}/files/{file_id}/content';

/** The ID of a file of the workspace. */
const FILE = '3f2e1d0c-9b8a-4765-8432-1f0e9d8c7b6a';

/** Has an upload to the workspace and a download from it each be refused with `refusal`, and fails unless each ends as `answered`. */
async function expectBothAnswered(refusal: typeof DENIED | typeof GONE): Promise<void> {
  const shell = shellTakingLines();
  shell.replies(UPLOAD, refusal);
  checkReply(CONTENT, refusal);
  shell.answer('download', () => Promise.reject({ ...refusal, errors: [], trace_id: '0'.repeat(32) }));

  await expect(
    upload({ operation: UPLOAD, path: { workspace_id: WORKSPACE }, query: { visibility: 'private' } }, 1, 1),
  ).rejects.toEqual(answeredOf(refusal));
  await expect(
    download({
      request: { operation: CONTENT, path: { workspace_id: WORKSPACE, file_id: FILE } },
      place: 1,
      size: 12,
      transfer: 2,
    }),
  ).rejects.toEqual(answeredOf(refusal));
}

test('shell_082_a_refusal_of_a_permission_of_an_upload_and_of_a_download_asks_the_answer_too', async () => {
  const asked = answering(true);

  await expectBothAnswered(DENIED);

  expect(asked.permissions).toEqual([
    [WORKSPACE, 'files.upload'],
    [WORKSPACE, 'files.read'],
  ]);
});

test('shell_085_a_refusal_of_not_found_of_an_upload_and_of_a_download_asks_the_answer_too', async () => {
  const asked = answering(true);

  await expectBothAnswered(GONE);

  expect(asked.workspaces).toEqual([WORKSPACE, WORKSPACE]);
});
