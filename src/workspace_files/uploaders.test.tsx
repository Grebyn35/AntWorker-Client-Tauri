import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { settled } from '../../tests/window/draw';
import { fileRead, fileRows, filesShown, searchFor, sends } from '../../tests/window/file_list';
import {
  ACME_WITH_FILES,
  ADAM,
  FILE,
  FILES,
  fileFrame,
  filesDrawn,
  filesDrawnFor,
  filesOf,
  filesOfTwo,
  filesRead,
  filesWithNextPage,
  HANDBOOK,
  LOGO,
  MEMBER,
  MIA,
  memberFrame,
  memberRead,
  NO_SUCH,
  NOTES,
  OLIVIA,
  PLAN,
  REPORT,
  readOfMember,
  uploadersNow,
} from '../../tests/window/files';
import { FAILURES } from '../../tests/window/list';
import { AVATAR_PATH, pictureBytes, pictureShownIn } from '../../tests/window/pictures';
import type { StandInShell } from '../../tests/window/shell';
import { opened } from '../../tests/window/start';
import { reduceMotion } from '../../tests/window/system';
import { workspaceRead, workspaceUpdated } from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { ACME, SIDE_PROJECT } from '../../tests/window/workspaces';

/** The cell of the column `Added by` of the row at `at`. */
function cellAt(at: number): HTMLElement {
  return fileRows()[at]?.querySelectorAll<HTMLElement>('[role="gridcell"]')[1] as HTMLElement;
}

/** Draws the report and the logo, whose uploaders' reads answer Olivia and Adam, and waits until their names show. */
async function bothNamed(): Promise<StandInShell> {
  const shell = await filesDrawn({ kind: 'waits' });
  shell.replies(MEMBER, memberRead(OLIVIA), memberRead(ADAM));
  await act(async () => shell.answerWaiting(FILES, filesRead(REPORT, LOGO)));
  await waitFor(() => expect(uploadersNow()).toEqual(['Olivia Owner', 'Adam Admin']));
  return shell;
}

test('workspace_files_003_each_member_who_added_files_of_the_list_is_read_once_and_shows_with_their_picture', async () => {
  const shell = await filesDrawn({ kind: 'waits' });
  shell.answer('picture', () => pictureBytes('Ada'));
  shell.replies(MEMBER, memberRead(OLIVIA), memberRead(ADAM, { avatar_url: AVATAR_PATH }));

  // The IDs of the plan's and the report's uploader are one, whatever the case of their letters.
  const plan = { ...PLAN, uploader_id: OLIVIA.user_id.toUpperCase() };
  await act(async () => shell.answerWaiting(FILES, filesRead(plan, REPORT, LOGO)));

  await waitFor(() => expect(uploadersNow()).toEqual(['Olivia Owner', 'Olivia Owner', 'Adam Admin']));
  expect(shell.requestsOf(MEMBER)).toEqual([readOfMember(OLIVIA), readOfMember(ADAM)]);
  expect(cellAt(0).textContent).toBe('OOOlivia Owner');
  await waitFor(() => expect(pictureShownIn(cellAt(2))).toMatch(/^blob:/));
});

test('workspace_files_003_the_uploaders_of_a_next_page_are_read_as_it_comes_and_no_other_again', async () => {
  const shell = await filesWithNextPage([REPORT], filesRead(LOGO, NOTES, HANDBOOK));
  await waitFor(() => expect(uploadersNow()).toEqual(['Olivia Owner']));
  shell.replies(MEMBER, memberRead(ADAM), memberRead(MIA));

  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

  await waitFor(() =>
    expect(uploadersNow()).toEqual(['Olivia Owner', 'Adam Admin', 'Mia Member', 'Someone who left']),
  );
  expect(shell.requestsOf(MEMBER)).toEqual([OLIVIA, ADAM, MIA].map(readOfMember));
});

test('workspace_files_003_a_change_of_the_rows_while_an_uploader_is_read_has_them_read_no_second_time', async () => {
  const shell = await filesDrawn({ kind: 'waits' });
  reduceMotion();
  shell.replies(MEMBER, { kind: 'waits' });
  await act(async () => shell.answerWaiting(FILES, filesRead(LOGO, HANDBOOK)));

  await sends(shell, fileFrame('file.deleted', HANDBOOK));
  await filesShown(1);
  await act(async () => shell.answerWaiting(MEMBER, memberRead(ADAM)));

  await waitFor(() => expect(uploadersNow()).toEqual(['Adam Admin']));
  expect(shell.requestsOf(MEMBER)).toEqual([readOfMember(ADAM)]);
});

test('workspace_files_003_an_uploader_is_read_once_while_the_page_shows_also_where_its_list_failed_and_is_read_again', async () => {
  const shell = await filesOf([REPORT], INTERNAL_ERROR, filesRead(REPORT));
  await waitFor(() => expect(uploadersNow()).toEqual(['Olivia Owner']));
  await searchFor('q3');

  await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));

  await waitFor(() => expect(uploadersNow()).toEqual(['Olivia Owner']));
  expect(shell.requestsOf(MEMBER)).toEqual([readOfMember(OLIVIA)]);
});

test('workspace_files_003_a_still_bar_stands_there_while_they_are_read_and_nothing_once_that_fails', async () => {
  for (const failure of FAILURES) {
    const shell = await filesDrawn({ kind: 'waits' });
    shell.replies(MEMBER, { kind: 'waits' });
    await act(async () => shell.answerWaiting(FILES, filesRead(LOGO)));
    expect(cellAt(0).querySelector('.skeleton')).not.toBeNull();

    await act(async () => shell.answerWaiting(MEMBER, failure));

    expect(cellAt(0).querySelector('.skeleton')).toBeNull();
    expect(uploadersNow()).toEqual(['']);
  }
});

test('workspace_files_003_where_the_read_of_an_uploader_failed_they_are_read_again_as_the_rows_change', async () => {
  const shell = await filesWithNextPage([REPORT], filesRead(LOGO));
  await waitFor(() => expect(uploadersNow()).toEqual(['Olivia Owner']));
  shell.replies(MEMBER, { kind: 'no_answer' });
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
  await waitFor(() => expect(uploadersNow()).toEqual(['Olivia Owner', '']));
  shell.replies(FILE, fileRead(PLAN));
  shell.replies(MEMBER, { kind: 'waits' });

  await sends(shell, fileFrame('file.uploaded', PLAN));

  await waitFor(() => expect(uploadersNow()).toHaveLength(3));
  expect(cellAt(2).querySelector('.skeleton')).not.toBeNull();
  await act(async () => shell.answerWaiting(MEMBER, memberRead(ADAM)));
  expect(uploadersNow()).toEqual(['Olivia Owner', 'Olivia Owner', 'Adam Admin']);
  expect(shell.requestsOf(MEMBER)).toEqual([OLIVIA, ADAM, ADAM].map(readOfMember));
});

test('workspace_files_019_where_a_frame_comes_during_a_first_read_and_the_one_more_fails_nothing_shows', async () => {
  const shell = await filesDrawn({ kind: 'waits' });
  shell.replies(MEMBER, { kind: 'waits' }, { kind: 'no_answer' });
  await act(async () => shell.answerWaiting(FILES, filesRead(LOGO)));

  await sends(shell, memberFrame('member.updated', ADAM));
  await act(async () => shell.answerWaiting(MEMBER, memberRead(ADAM)));

  await waitFor(() => expect(shell.requestsOf(MEMBER)).toHaveLength(2));
  await waitFor(() => expect(cellAt(0).querySelector('.skeleton')).toBeNull());
  expect(uploadersNow()).toEqual(['']);
});

test('workspace_files_003_someone_who_left_the_workspace_reads_so_and_one_who_may_not_read_the_members_sees_nobody', async () => {
  const shell = await filesDrawn({ kind: 'waits' });
  shell.replies(MEMBER, NO_SUCH);
  await act(async () => shell.answerWaiting(FILES, filesRead(LOGO, HANDBOOK)));
  await waitFor(() => expect(uploadersNow()).toEqual(['Someone who left', 'Someone who left']));

  const workspace = { ...ACME_WITH_FILES, permissions: ['workspace.read', 'files.read'] as const };
  const without = await filesDrawnFor(
    { workspace: { ...workspace, permissions: [...workspace.permissions] } },
    filesRead(LOGO, HANDBOOK),
  );
  await waitFor(() => expect(uploadersNow()).toEqual(['', 'Someone who left']));
  expect(without.requestsOf(MEMBER)).toEqual([]);
});

test('workspace_files_003_once_the_person_may_not_read_the_members_no_name_shows_and_nobody_is_read_until_they_may_again', async () => {
  const shell = await bothNamed();
  const { permissions } = ACME_WITH_FILES;
  const without = permissions.filter((permission) => permission !== 'members.read');
  shell.replies(
    BY_ID,
    workspaceRead({ ...ACME_WITH_FILES, permissions: without }),
    workspaceRead({ ...ACME_WITH_FILES, permissions: without }),
    workspaceRead(ACME_WITH_FILES),
  );
  shell.replies(MEMBER, { kind: 'waits' });
  await sends(shell, memberFrame('member.updated', ADAM));

  await sends(shell, workspaceUpdated(ACME.id));

  await waitFor(() => expect(uploadersNow()).toEqual(['', '']));
  await act(async () => shell.answerWaiting(MEMBER, memberRead(ADAM)));
  await sends(shell, memberFrame('member.updated', ADAM), opened(true));
  await settled();
  expect(shell.requestsOf(MEMBER)).toHaveLength(3);
  shell.replies(MEMBER, memberRead(OLIVIA), memberRead(ADAM, { name: 'Ada King' }));
  await sends(shell, workspaceUpdated(ACME.id));
  await waitFor(() => expect(uploadersNow()).toEqual(['Olivia Owner', 'Ada King']));
});

test('workspace_files_019_a_frame_that_names_an_uploader_has_them_read_again_and_one_that_names_another_doesnt', async () => {
  const shell = await bothNamed();
  shell.replies(MEMBER, memberRead(ADAM, { name: 'Ada King' }), NO_SUCH, memberRead(ADAM), NO_SUCH);
  const adamReads = async (event: Parameters<typeof memberFrame>[0], name: string): Promise<void> => {
    await sends(shell, memberFrame(event, ADAM));
    await waitFor(() => expect(uploadersNow()).toEqual(['Olivia Owner', name]));
  };

  const inCapitals = { ...ADAM, user_id: ADAM.user_id.toUpperCase() };
  await sends(shell, memberFrame('member.updated', inCapitals, ACME.id.toUpperCase()));
  await waitFor(() => expect(uploadersNow()).toEqual(['Olivia Owner', 'Ada King']));
  await adamReads('member.left', 'Someone who left');
  await adamReads('member.joined', 'Adam Admin');
  await adamReads('member.removed', 'Someone who left');
  await sends(
    shell,
    memberFrame('member.updated', MIA),
    memberFrame('member.updated', ADAM, SIDE_PROJECT.id),
  );
  await settled();

  expect(shell.requestsOf(MEMBER)).toHaveLength(6);
});

test('workspace_files_018_the_frames_of_the_open_workspace_are_its_own_where_the_api_gave_its_id_in_capitals', async () => {
  const workspace = { ...ACME_WITH_FILES, id: ACME.id.toUpperCase() };
  const shell = await filesDrawnFor({ workspace }, filesRead(REPORT, LOGO));
  reduceMotion();
  await waitFor(() => expect(uploadersNow()).toEqual(['Olivia Owner', 'Olivia Owner']));
  shell.replies(MEMBER, memberRead(ADAM, { name: 'Ada King' }));

  await sends(shell, memberFrame('member.updated', ADAM));
  await waitFor(() => expect(uploadersNow()).toEqual(['Olivia Owner', 'Ada King']));
  await sends(shell, fileFrame('file.deleted', REPORT));

  expect(uploadersNow()).toEqual(['Ada King']);
});

test('workspace_files_019_a_read_again_that_fails_leaves_the_name_and_a_frame_during_it_has_one_more_sent', async () => {
  const shell = await bothNamed();
  shell.replies(MEMBER, { kind: 'waits' }, { kind: 'no_answer' }, memberRead(ADAM, { name: 'Ada King' }));
  await sends(
    shell,
    memberFrame('member.updated', ADAM),
    memberFrame('member.updated', ADAM),
    memberFrame('member.updated', ADAM),
  );
  expect(shell.requestsOf(MEMBER)).toHaveLength(3);

  await act(async () => shell.answerWaiting(MEMBER, memberRead(ADAM, { name: 'Dropped' })));

  await waitFor(() => expect(shell.requestsOf(MEMBER)).toHaveLength(4));
  await settled();
  expect(uploadersNow()).toEqual(['Olivia Owner', 'Adam Admin']);
});

test('workspace_files_019_after_a_failure_of_any_kind_of_a_read_again_the_name_stays', async () => {
  const shell = await bothNamed();
  for (const [index, failure] of FAILURES.entries()) {
    shell.replies(MEMBER, failure);
    await sends(shell, memberFrame('member.updated', ADAM));
    await waitFor(() => expect(shell.requestsOf(MEMBER)).toHaveLength(index + 3));
    await settled();

    expect(uploadersNow()).toEqual(['Olivia Owner', 'Adam Admin']);
  }
});

test('workspace_files_019_where_the_replay_was_cut_short_each_uploader_is_read_again', async () => {
  const shell = await filesOfTwo(filesRead(REPORT, LOGO));
  await waitFor(() => expect(shell.requestsOf(MEMBER)).toHaveLength(2));
  await settled();

  await sends(shell, opened(false));
  expect(shell.requestsOf(MEMBER)).toHaveLength(2);
  await sends(shell, opened(true));

  await waitFor(() => expect(shell.requestsOf(MEMBER).slice(2)).toEqual([OLIVIA, ADAM].map(readOfMember)));
});

test('workspace_files_019_after_a_failure_of_any_kind_of_a_read_again_someone_who_left_stays_so', async () => {
  const shell = await filesDrawn({ kind: 'waits' });
  shell.replies(MEMBER, NO_SUCH);
  await act(async () => shell.answerWaiting(FILES, filesRead(LOGO)));
  await waitFor(() => expect(uploadersNow()).toEqual(['Someone who left']));
  for (const [index, failure] of FAILURES.entries()) {
    shell.replies(MEMBER, failure);
    await sends(shell, memberFrame('member.joined', ADAM));
    await waitFor(() => expect(shell.requestsOf(MEMBER)).toHaveLength(index + 2));
    await settled();

    expect(uploadersNow()).toEqual(['Someone who left']);
  }
});
