import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { failuresOfEachKind, TOO_MANY } from '../../tests/window/answers';
import { expectDisabled, expectWaiting, expectWorking, waitLine } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { deferred, expectInOrder, expectRightUnder, toastOf } from '../../tests/window/page';
import { picturePath, pictureShownIn, WORKSPACE_PICTURE_PATH } from '../../tests/window/pictures';
import {
  answersEnded,
  BY_ID,
  button,
  control,
  leavesThePage,
  OUTDATED,
  opensAnother,
  presses,
  REMOVE_PICTURE,
  SET_PICTURE,
  section,
  settingsShown,
  versionOf,
} from '../../tests/window/settings';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { refusal } from '../../tests/window/sign_in';
import { expectToastOf } from '../../tests/window/toasts';
import { picks, uploadsOf } from '../../tests/window/uploads';
import { workspaceUpdated } from '../../tests/window/window_frame_reads';
import { ACME } from '../../tests/window/workspaces';

const COULDNT_UPLOAD = "Couldn't upload the picture";
const COULDNT_REMOVE = "Couldn't remove the picture";

/** The file that the person chooses. */
const LOGO = { file: 6, name: 'logo.png', size: 90_000 };

/** Acme of the version 1 with a picture, as a read of it gives it. */
const WITH_PICTURE = versionOf(1, 'owner', { picture_url: WORKSPACE_PICTURE_PATH });

/** The buttons of the section, by their words. */
const buttons = (): (string | null)[] =>
  within(section('Picture'))
    .getAllByRole('button')
    .map(({ textContent }) => textContent);

/** The line of a file at fault, or `null` where none shows. */
const fault = (): string | null => within(section('Picture')).queryByRole('alert')?.textContent ?? null;

/** Shows the page, whose reads of Acme give `reads`, in turn, of a workspace with a picture where none are given, and has the person choose {@link LOGO}, whose upload is answered with `replies`. */
async function uploads(replies: Reply[], reads: Reply[] = [WITH_PICTURE]): Promise<StandInShell> {
  const shell = await settingsShown({ reads });
  picks(shell, LOGO);
  shell.replies(SET_PICTURE, ...replies);
  await presses('Upload picture');
  await waitFor(() => expect(uploadsOf(shell)).toHaveLength(1));
  return shell;
}

test('workspaces_033_the_section_shows_the_picture_or_the_first_letter_with_its_line_and_its_buttons', async () => {
  for (const [read, shown] of [
    [WITH_PICTURE, ['Upload picture', 'Remove']],
    [versionOf(1), ['Upload picture']],
  ] as const) {
    await settingsShown({ reads: [read] });

    expect(buttons()).toEqual(shown);

    const lines = [
      "Shown in the workspace switcher. Without one, the name's first letter stands in.",
      'One image, up to 1 MiB.',
    ].map((words) => screen.getByText(words));
    expectInOrder(lines[0] as HTMLElement, button('Upload picture'), lines[1] as HTMLElement);
    const tile = section('Picture').querySelector('.sidebar__tile');
    if (shown.length === 2) {
      await waitFor(() => expect(pictureShownIn(tile)).toMatch(/^blob:/));
    } else {
      expect(tile?.textContent).toBe('A');
    }
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_033_the_file_that_the_person_chose_is_uploaded_against_the_version_and_shows_everywhere', async () => {
  const shell = await uploads([{ kind: 'waits' }], [WITH_PICTURE, { kind: 'waits' }]);

  expect(shell.inputsOf('choose_file')).toEqual([{ wanted: 'picture', words: 'Images' }]);
  expect(uploadsOf(shell)).toMatchObject([
    { request: { operation: SET_PICTURE, path: { workspace_id: ACME.id }, if_match: '"1"' }, file: 6 },
  ]);
  expectWorking(button('Upload picture'), true);
  expectDisabled(button('Remove'), true);
  const before = pictureShownIn(control());
  await act(async () =>
    shell.answerWaiting(SET_PICTURE, versionOf(2, 'owner', { picture_url: picturePath(2) })),
  );

  const toast = toastOf('Picture changed');
  expect(within(toast).getByText('Everyone in it sees the new picture.')).toBeDefined();
  await waitFor(() => expect(pictureShownIn(control())).not.toBe(before));
  expect(pictureShownIn(section('Picture').querySelector('.sidebar__tile'))).toBe(pictureShownIn(control()));
});

test('workspaces_033_the_upload_names_the_version_that_the_area_holds_once_the_file_is_chosen_or_none_was', async () => {
  // The newer version has another name than the one of the press.
  const shell = await settingsShown({ reads: [versionOf(1), versionOf(2, 'owner', { name: 'Acme Ltd' })] });
  const picked = [deferred<typeof LOGO | null>(), deferred<typeof LOGO | null>()] as const;
  let opened = 0;
  shell.answer('choose_file', () => picked[opened++]?.promise);
  shell.replies(SET_PICTURE, { kind: 'waits' });
  await presses('Upload picture');
  await act(async () => picked[0].resolve(null));
  expect(uploadsOf(shell)).toEqual([]);
  expect(fault()).toBeNull();
  expectWorking(button('Upload picture'), false);
  await presses('Upload picture');
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(2));
  await settled();

  await act(async () => picked[1].resolve(LOGO));

  await waitFor(() => expect(uploadsOf(shell)).toHaveLength(1));
  expect(uploadsOf(shell)[0]?.request).toMatchObject({ if_match: '"2"' });
});

test('workspaces_033_an_upload_goes_on_while_the_person_looks_at_another_page', async () => {
  const shell = await uploads([{ kind: 'waits' }]);

  await leavesThePage(true);

  expectWorking(button('Upload picture'), true);
  await act(async () => shell.answerWaiting(SET_PICTURE, versionOf(2)));
  expectWorking(button('Upload picture'), false);
});

test('workspaces_033_the_choice_of_a_file_and_a_removal_go_on_while_the_person_looks_at_another_page', async () => {
  const shell = await settingsShown({ reads: [WITH_PICTURE] });
  const picked = deferred<typeof LOGO | null>();
  shell.answer('choose_file', () => picked.promise);
  shell.replies(REMOVE_PICTURE, { kind: 'waits' });
  for (const [name, other, ends] of [
    ['Upload picture', 'Remove', async () => act(async () => picked.resolve(null))],
    ['Remove', 'Upload picture', () => answersEnded(shell, REMOVE_PICTURE)],
  ] as const) {
    await presses(name);

    await leavesThePage(true);

    expectWorking(button(name), true);
    expectDisabled(button(other), true);
    await ends();
    expectWorking(button('Upload picture'), false);
    expectDisabled(button('Upload picture'), false);
  }
});

test('workspaces_027_a_new_picture_and_a_removal_show_where_the_person_looks_at_another_page_by_then', async () => {
  const shell = await uploads([{ kind: 'waits' }], [versionOf(1), { kind: 'waits' }]);
  shell.replies(REMOVE_PICTURE, { kind: 'waits' });
  await leavesThePage();

  await act(async () =>
    shell.answerWaiting(SET_PICTURE, versionOf(2, 'owner', { picture_url: picturePath(2) })),
  );

  await waitFor(() => expect(pictureShownIn(control())).toMatch(/^blob:/));
  expect(shell.requestsOf(BY_ID)).toHaveLength(2);
  await userEvent.click(screen.getByText('Back to Settings'));
  await presses('Remove');
  await leavesThePage();
  await answersEnded(shell, REMOVE_PICTURE);
  expect(control().querySelector('img')).toBeNull();
});

test('workspaces_034_a_file_at_fault_has_its_line_until_the_next_press_also_past_another_page', async () => {
  for (const [refused, says] of [
    [refusal(413, 'request.payload_too_large'), 'That image is larger than 1 MiB. Choose a smaller one.'],
    [
      refusal(422, 'workspaces.picture_not_image'),
      'That file is not an image. Choose a PNG, JPEG, GIF or WebP image.',
    ],
    [
      refusal(422, 'workspaces.picture_malware_detected'),
      'That image was found to hold malware. Choose another.',
    ],
  ] as const) {
    const shell = await uploads([refused]);
    await waitFor(() => expect(fault()).toBe(says));
    expect(screen.queryByRole('alertdialog')).toBeNull();

    await leavesThePage(true);

    expect(fault()).toBe(says);
    shell.answer('choose_file', () => new Promise(() => undefined));
    await presses('Upload picture');
    expect(fault()).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_034_a_file_that_the_shell_cant_read_as_it_is_chosen_has_its_line', async () => {
  const shell = await settingsShown();
  shell.refuse('plugin:shell|choose_file');

  await presses('Upload picture');

  await waitFor(() => expect(fault()).toBe("That file can't be read. Choose another."));
  expect(uploadsOf(shell)).toEqual([]);
});

test('workspaces_035_remove_asks_against_the_version_and_the_first_letter_shows_with_the_focus_on_the_upload', async () => {
  const shell = await settingsShown({ reads: [WITH_PICTURE, { kind: 'waits' }] });
  shell.replies(REMOVE_PICTURE, { kind: 'waits' });

  await presses('Remove');

  expect(shell.requestsOf(REMOVE_PICTURE)).toEqual([
    { operation: REMOVE_PICTURE, path: { workspace_id: ACME.id }, if_match: '"1"' },
  ]);
  expectWorking(button('Remove'), true);
  expectDisabled(button('Upload picture'), true);
  await answersEnded(shell, REMOVE_PICTURE);
  expect(buttons()).toEqual(['Upload picture']);
  expect(section('Picture').querySelector('.sidebar__tile')?.textContent).toBe('A');
  expect(document.activeElement).toBe(button('Upload picture'));
  const toast = toastOf('Picture removed');
  expect(within(toast).getByText("The name's first letter stands in.")).toBeDefined();
});

test('workspaces_027_a_removal_names_the_version_that_the_uploads_answer_gave', async () => {
  const uploaded = versionOf(2, 'owner', { picture_url: picturePath(2) });
  const shell = await uploads([uploaded], [WITH_PICTURE, { kind: 'waits' }]);
  shell.replies(REMOVE_PICTURE, { kind: 'waits' });
  await waitFor(() => expectDisabled(button('Remove'), false));

  await presses('Remove');

  expect(shell.requestsOf(REMOVE_PICTURE)).toEqual([
    { operation: REMOVE_PICTURE, path: { workspace_id: ACME.id }, if_match: '"2"' },
  ]);
});

test('workspaces_035_a_picture_that_was_removed_elsewhere_gives_the_focus_of_remove_on', async () => {
  const shell = await settingsShown({ reads: [WITH_PICTURE, versionOf(2)] });
  button('Remove').focus();

  await act(() => shell.frame(workspaceUpdated(ACME.id)));

  await waitFor(() => expect(buttons()).toEqual(['Upload picture']));
  expect(document.activeElement).toBe(button('Upload picture'));
});

test('workspaces_036_any_other_failure_of_the_two_shows_a_toast_of_what_was_tried', async () => {
  const unavailable = refusal(503, 'workspaces.picture_unavailable');
  for (const failure of [...failuresOfEachKind('request.permission_denied'), unavailable]) {
    await uploads([failure]);
    await expectToastOf(failure, COULDNT_UPLOAD);
    expectWorking(button('Upload picture'), false);
    undrawAndRemoveStandInShell();
  }
  for (const failure of failuresOfEachKind('request.permission_denied')) {
    const shell = await settingsShown({ reads: [WITH_PICTURE] });
    shell.replies(REMOVE_PICTURE, failure);
    await presses('Remove');
    await expectToastOf(failure, COULDNT_REMOVE);
    expect(buttons()).toEqual(['Upload picture', 'Remove']);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_036_a_change_of_an_older_version_has_the_workspace_read_again', async () => {
  const newer = versionOf(3, 'owner', { picture_url: picturePath(3) });
  const shell = await uploads([OUTDATED, { kind: 'waits' }], [WITH_PICTURE, newer]);

  await expectToastOf(OUTDATED, COULDNT_UPLOAD);

  expect(shell.requestsOf(BY_ID)).toHaveLength(2);
  picks(shell, LOGO);
  await presses('Upload picture');
  await waitFor(() => expect(uploadsOf(shell).at(-1)?.request).toMatchObject({ if_match: '"3"' }));
});

test('workspaces_036_too_many_tries_have_the_button_wait_with_a_line_and_say_so_in_a_toast_once_the_page_has_gone', async () => {
  const shell = await uploads([TOO_MANY]);
  await waitFor(() => expect(waitLine().textContent).toBe('Too many tries. Try again in 12 minutes.'));
  expectWaiting(button('Upload picture'), true);
  expectRightUnder(waitLine(), screen.getByText('One image, up to 1 MiB.'));
  shell.replies(REMOVE_PICTURE, { kind: 'waits' });
  await presses('Remove');
  await leavesThePage();

  await act(async () => shell.answerWaiting(REMOVE_PICTURE, TOO_MANY));

  const says = 'Too many tries. You can try again in 12 minutes.';
  expect(within(toastOf(COULDNT_REMOVE)).getByText(says)).toBeDefined();
});

test('workspaces_033_an_upload_that_ends_once_another_workspace_is_open_changes_nothing_of_that_one', async () => {
  const shell = await uploads([{ kind: 'waits' }]);
  await opensAnother();

  await act(async () =>
    shell.answerWaiting(SET_PICTURE, versionOf(2, 'owner', { picture_url: picturePath(2) })),
  );

  await settled();
  expect(control().textContent).toContain('Side Project');
  expect(control().querySelector('img')).toBeNull();
  expect(toastOf('Picture changed')).toBeDefined();
});
