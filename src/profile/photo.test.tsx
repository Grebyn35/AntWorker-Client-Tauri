import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { failuresOfEachKind, TOO_MANY } from '../../tests/window/answers';
import { moveClock, personWithClock } from '../../tests/window/clock';
import {
  expectDisabled,
  expectNoPressTaken,
  expectNoWaitLine,
  expectWaiting,
  expectWorking,
  waitLine,
} from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { deferred, expectInOrder, expectRightUnder, toastOf } from '../../tests/window/page';
import { pictureShownIn } from '../../tests/window/pictures';
import {
  ACCOUNT,
  button,
  FACE,
  frameGoes,
  leaves,
  NEW_AVATAR_PATH,
  nameField,
  OUTDATED,
  profileShown,
  REMOVE_AVATAR,
  SET_AVATAR,
  section,
  versionOf,
  WITH_PHOTO,
} from '../../tests/window/profile';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { NOTHING_CHANGED, refusal } from '../../tests/window/sign_in';
import { expectToastOf } from '../../tests/window/toasts';
import { goes, picks, uploadsOf } from '../../tests/window/uploads';
import { userUpdated } from '../../tests/window/window_frame_reads';

const SHOWN_BESIDE =
  'Shown beside your name to the people you work with. Without one, your initials stand in.';

const TOO_LARGE = refusal(413, 'request.payload_too_large');
const REMOVED = { kind: 'success', status: 204, body: null } as const;

/** The buttons of the photo that show, by their words. */
const buttons = (): (string | null)[] =>
  within(section('Photo'))
    .getAllByRole('button')
    .map((each) => each.textContent);

/** The line of a file at fault, or `null` where none shows. */
const fault = (): string | null => within(section('Photo')).queryByRole('alert')?.textContent ?? null;

/** Shows the page of a person with a photo, who chooses {@link FACE}, whose upload `shell` answers with `replies`, in turn. */
async function uploads(...replies: Reply[]): Promise<StandInShell> {
  const shell = await profileShown([WITH_PHOTO]);
  picks(shell, FACE);
  shell.replies(SET_AVATAR, ...replies);
  await userEvent.click(button('Upload photo'));
  await waitFor(() => expect(uploadsOf(shell)).toHaveLength(1));
  return shell;
}

test('profile_008_the_section_shows_the_photo_with_its_line_its_two_buttons_and_what_it_takes', async () => {
  await profileShown([WITH_PHOTO]);

  await waitFor(() => expect(pictureShownIn(section('Photo'))).toMatch(/^blob:/));
  const picture = section('Photo').querySelector('img') as Element;
  expectInOrder(within(section('Photo')).getByText(SHOWN_BESIDE), picture);
  expect(section('Photo').textContent).toContain('One image, up to 1 MiB.');
  expect(buttons()).toEqual(['Upload photo', 'Remove']);
});

test('profile_008_without_a_photo_the_initials_stand_in_and_there_is_nothing_to_remove', async () => {
  await profileShown();

  const { getByText } = within(section('Photo'));
  expectInOrder(getByText(SHOWN_BESIDE), getByText('OO'));
  expect(pictureShownIn(section('Photo'))).toBeUndefined();
  expect(buttons()).toEqual(['Upload photo']);
});

test('profile_009_upload_photo_opens_the_picker_for_a_picture_and_uploads_the_one_that_the_person_chose', async () => {
  const shell = await uploads({ kind: 'waits' });

  expect(shell.inputsOf('choose_file')).toEqual([{ wanted: 'picture', words: 'Images' }]);
  expect(uploadsOf(shell)).toEqual([
    { request: { operation: SET_AVATAR, if_match: '"1"' }, file: FACE.file, transfer: expect.any(Number) },
  ]);
  await act(async () => shell.answerWaiting(SET_AVATAR, versionOf(2, { avatar_url: NEW_AVATAR_PATH })));
  expect(
    within(toastOf('Photo changed')).getByText('The people you work with see the new photo.'),
  ).toBeDefined();
  await waitFor(() => expect(shell.inputsOf('picture')).toContainEqual({ path: NEW_AVATAR_PATH }));
  await waitFor(() => expect(pictureShownIn(section('Photo'))).toMatch(/^blob:/));
});

test('profile_009_the_toast_of_a_new_photo_leaves_by_itself', async () => {
  const person = personWithClock();
  const shell = await profileShown();
  picks(shell, FACE);
  shell.replies(SET_AVATAR, versionOf(2, { avatar_url: NEW_AVATAR_PATH }));
  await person.click(button('Upload photo'));
  await waitFor(() => expect(toastOf('Photo changed')).toBeDefined());

  moveClock(3_999);
  expect(toastOf('Photo changed')).toBeDefined();
  moveClock(1_001);

  expect(screen.queryByText('Photo changed')).toBeNull();
});

/** Shows the page of a person with a photo, whose reads of the account give `accounts`, in turn, on which the system's file picker is open, and gives what closes it. */
async function picking(...accounts: Reply[]) {
  const shell = await profileShown([WITH_PHOTO, ...accounts]);
  const chosen = deferred<typeof FACE | null>();
  shell.answer('choose_file', () => chosen.promise);
  shell.replies(SET_AVATAR, { kind: 'waits' });
  await userEvent.click(button('Upload photo'));
  return { shell, chosen };
}

test('profile_009_the_upload_names_the_version_that_the_area_holds_once_the_file_is_chosen', async () => {
  const { shell, chosen } = await picking({ kind: 'waits' });
  await act(() => shell.frame(userUpdated));

  // The file is chosen before the window shows the newer version.
  await act(async () => {
    shell.answerWaiting(ACCOUNT, versionOf(2));
    await settled();
    chosen.resolve(FACE);
    await settled();
  });

  await waitFor(() => expect(uploadsOf(shell)).toHaveLength(1));
  expect(uploadsOf(shell)[0]?.request).toEqual({ operation: SET_AVATAR, if_match: '"2"' });
});

test('profile_009_the_button_works_while_the_picker_is_open_and_one_that_closes_with_no_file_sends_nothing', async () => {
  const { shell, chosen } = await picking();

  expectWorking(button('Upload photo'), true);
  expectDisabled(button('Remove'), true);
  await act(async () => chosen.resolve(null));
  await waitFor(() => expectWorking(button('Upload photo'), false));
  expectDisabled(button('Remove'), false);
  expect(uploadsOf(shell)).toEqual([]);
});

/** Fails unless `Upload photo`, which had the picker of `shell` open once, works and takes no press, and `Remove` is disabled. */
async function expectUploading(shell: StandInShell): Promise<void> {
  expectWorking(button('Upload photo'), true);
  expectDisabled(button('Remove'), true);
  await expectNoPressTaken(
    userEvent.setup(),
    button('Upload photo'),
    () => shell.inputsOf('choose_file').length,
    1,
  );
}

test('profile_009_the_button_works_while_the_picker_is_open_also_once_the_page_shows_again', async () => {
  const { shell, chosen } = await picking();

  await leaves(true);

  await expectUploading(shell);
  await act(async () => chosen.resolve(FACE));
  expect(uploadsOf(shell)).toHaveLength(1);
  expectWorking(button('Upload photo'), true);
});

test('profile_009_a_photo_that_is_chosen_once_the_window_s_frame_has_gone_is_not_uploaded', async () => {
  const { shell, chosen } = await picking();
  await frameGoes();

  await act(async () => chosen.resolve(FACE));
  await settled();

  expect(uploadsOf(shell)).toEqual([]);
});

test('profile_009_the_button_works_until_the_upload_has_ended_also_once_the_page_shows_again', async () => {
  const shell = await uploads({ kind: 'waits' });
  await goes(shell, 0, 40);

  await leaves(true);

  await expectUploading(shell);
  await act(async () => shell.answerWaiting(SET_AVATAR, versionOf(2, { avatar_url: NEW_AVATAR_PATH })));
  expectWorking(button('Upload photo'), false);
  expectDisabled(button('Remove'), false);
});

test('profile_010_a_file_at_fault_has_its_line_under_the_buttons_as_an_alert_and_no_toast', async () => {
  for (const [reply, line] of [
    [TOO_LARGE, 'That image is larger than 1 MiB. Choose a smaller one.'],
    [
      refusal(422, 'accounts.avatar_not_image'),
      'That file is not an image. Choose a PNG, JPEG, GIF or WebP image.',
    ],
    [
      refusal(422, 'accounts.avatar_malware_detected'),
      'That image was found to hold malware. Choose another.',
    ],
  ] as const) {
    await uploads(reply);

    await waitFor(() => expect(fault()).toBe(line));
    expectRightUnder(
      within(section('Photo')).getByRole('alert'),
      screen.getByText('One image, up to 1 MiB.'),
    );
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expectWorking(button('Upload photo'), false);
    undrawAndRemoveStandInShell();
  }
});

/** Presses `Upload photo`, and fails unless the line of the file before is gone while the picker of `shell` is open, which then closes with no file. */
async function expectLineGoneWhilePicking(shell: StandInShell): Promise<void> {
  const chosen = deferred<null>();
  shell.answer('choose_file', () => chosen.promise);
  await userEvent.click(button('Upload photo'));
  expect(fault()).toBeNull();
  await act(async () => chosen.resolve(null));
  await waitFor(() => expectWorking(button('Upload photo'), false));
}

test('profile_010_a_file_that_the_shell_cant_read_has_its_line_as_it_is_chosen_and_as_its_upload_begins', async () => {
  const line = "That file can't be read. Choose another.";
  const shell = await profileShown();
  shell.answer('choose_file', () => Promise.reject('unreadable'));

  await userEvent.click(button('Upload photo'));
  await waitFor(() => expect(fault()).toBe(line));
  expect(uploadsOf(shell)).toEqual([]);

  await expectLineGoneWhilePicking(shell);

  picks(shell, FACE);
  shell.answer('upload', () => Promise.reject({ kind: 'unreadable' }));
  await userEvent.click(button('Upload photo'));
  await waitFor(() => expect(fault()).toBe(line));
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('profile_010_the_line_of_a_file_that_cant_be_read_shows_also_once_the_page_shows_again', async () => {
  for (const back of [true, false]) {
    const { shell, chosen } = await picking();
    await leaves(back);

    await act(async () => chosen.reject('unreadable'));
    if (!back) {
      await userEvent.click(screen.getByRole('button', { name: 'Back to Profile' }));
    }

    await waitFor(() => expect(fault()).toBe("That file can't be read. Choose another."));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await leaves(true);
    expect(fault()).toBe("That file can't be read. Choose another.");
    shell.replies(REMOVE_AVATAR, { kind: 'waits' });
    await userEvent.click(button('Remove'));
    expect(fault()).toBe("That file can't be read. Choose another.");
    undrawAndRemoveStandInShell();
  }
});

test('profile_010_the_line_of_an_upload_stays_while_another_page_shows_until_the_next_press_of_upload_photo', async () => {
  const shell = await uploads(TOO_LARGE);
  await waitFor(() => expect(fault()).toContain('larger than 1 MiB'));

  await leaves(true);

  expect(fault()).toContain('larger than 1 MiB');
  shell.replies(REMOVE_AVATAR, { kind: 'no_answer' });
  await userEvent.click(button('Remove'));
  expect(fault()).toContain('larger than 1 MiB');
  await expectLineGoneWhilePicking(shell);
});

test('profile_010_the_line_of_a_file_that_the_api_refuses_while_another_page_shows_stands_there_afterwards', async () => {
  const shell = await uploads({ kind: 'waits' });
  await leaves();

  await act(async () => shell.answerWaiting(SET_AVATAR, TOO_LARGE));
  await userEvent.click(screen.getByRole('button', { name: 'Back to Profile' }));

  expect(fault()).toBe('That image is larger than 1 MiB. Choose a smaller one.');
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('profile_010_the_line_is_that_of_the_last_file_alone', async () => {
  const shell = await uploads(TOO_LARGE, refusal(422, 'accounts.avatar_not_image'));
  await waitFor(() => expect(fault()).toContain('larger than 1 MiB'));

  await userEvent.click(button('Upload photo'));

  await waitFor(() => expect(uploadsOf(shell)).toHaveLength(2));
  await waitFor(() => expect(fault()).toContain('is not an image'));
});

/** Shows the page of a person with a photo, whose removal waits for its reply, and presses `Remove`. */
async function removing(): Promise<StandInShell> {
  const shell = await profileShown([WITH_PHOTO]);
  shell.replies(REMOVE_AVATAR, { kind: 'waits' });
  await userEvent.click(button('Remove'));
  return shell;
}

test('profile_011_remove_sends_the_removal_and_the_initials_then_stand_in_with_the_focus_on_upload_photo', async () => {
  const shell = await removing();

  expect(shell.requestsOf(REMOVE_AVATAR)).toEqual([{ operation: REMOVE_AVATAR, if_match: '"1"' }]);
  expectWorking(button('Remove'), true);
  expectDisabled(button('Upload photo'), true);
  shell.replies(ACCOUNT, versionOf(2));
  await act(async () => shell.answerWaiting(REMOVE_AVATAR, REMOVED));

  expect(within(section('Photo')).getByText('OO')).toBeDefined();
  expect(buttons()).toEqual(['Upload photo']);
  expect(within(toastOf('Photo removed')).getByText('Your initials stand in.')).toBeDefined();
  expect(document.activeElement).toBe(button('Upload photo'));
  expectDisabled(button('Upload photo'), false);
});

test('profile_011_the_removal_names_the_version_that_the_area_holds_as_remove_is_pressed', async () => {
  const shell = await profileShown([WITH_PHOTO, { kind: 'waits' }]);
  shell.replies(REMOVE_AVATAR, { kind: 'waits' });
  await act(() => shell.frame(userUpdated));

  // The press comes before the window shows the newer version.
  await act(async () => {
    shell.answerWaiting(ACCOUNT, { ...WITH_PHOTO, etag: '"2"' });
    await settled();
    button('Remove').click();
  });

  expect(shell.requestsOf(REMOVE_AVATAR)).toEqual([{ operation: REMOVE_AVATAR, if_match: '"2"' }]);
});

test('profile_011_the_toast_of_a_photo_that_was_removed_leaves_by_itself', async () => {
  const person = personWithClock();
  const shell = await profileShown([WITH_PHOTO, versionOf(2)]);
  shell.replies(REMOVE_AVATAR, REMOVED);
  await person.click(button('Remove'));
  await waitFor(() => expect(toastOf('Photo removed')).toBeDefined());

  moveClock(5_000);

  expect(screen.queryByText('Photo removed')).toBeNull();
});

test('profile_011_remove_works_on_once_the_page_shows_again_and_takes_no_press', async () => {
  const shell = await removing();

  await leaves(true);

  expectWorking(button('Remove'), true);
  expectDisabled(button('Upload photo'), true);
  await expectNoPressTaken(
    userEvent.setup(),
    button('Remove'),
    () => shell.requestsOf(REMOVE_AVATAR).length,
    1,
  );
});

test('profile_011_where_the_photo_was_removed_on_another_device_the_focus_of_remove_alone_goes_to_upload_photo', async () => {
  for (const [held, goesTo] of [
    [() => button('Remove'), () => button('Upload photo')],
    [nameField, nameField],
  ] as const) {
    const shell = await profileShown([WITH_PHOTO, versionOf(2)]);
    held().focus();

    await act(() => shell.frame(userUpdated));

    await waitFor(() => expect(buttons()).toEqual(['Upload photo']));
    expect(document.activeElement).toBe(goesTo());
    undrawAndRemoveStandInShell();
  }
});

/** The two buttons, each with its operation and the title of the toast of a failure. */
const BOTH = [
  ['Upload photo', SET_AVATAR, "Couldn't upload the photo"],
  ['Remove', REMOVE_AVATAR, "Couldn't remove the photo"],
] as const;

test('profile_012_any_other_failure_shows_the_toast_that_names_what_was_tried_and_the_button_takes_a_press_again', async () => {
  for (const [name, operation, title] of BOTH) {
    for (const failure of failuresOfEachKind('request.email_unverified')) {
      const shell = await profileShown([WITH_PHOTO]);
      picks(shell, FACE);
      shell.replies(operation, failure);

      await userEvent.click(button(name));

      await expectToastOf(failure, title);
      expect(shell.requestsOf(ACCOUNT)).toHaveLength(1);
      expect(fault()).toBeNull();
      expectWorking(button(name), false);
      undrawAndRemoveStandInShell();
    }
  }
});

test('profile_012_after_a_change_elsewhere_the_area_reads_the_account_again_and_the_page_shows_it', async () => {
  for (const [name, operation, title] of BOTH) {
    const shell = await profileShown([WITH_PHOTO, versionOf(2, { avatar_url: NEW_AVATAR_PATH })]);
    picks(shell, FACE);
    shell.replies(operation, OUTDATED);

    await userEvent.click(button(name));

    await waitFor(() => expect(shell.inputsOf('picture')).toContainEqual({ path: NEW_AVATAR_PATH }));
    expect(shell.requestsOf(ACCOUNT)).toHaveLength(2);
    expect(within(toastOf(title)).getByText(NOTHING_CHANGED)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('profile_012_after_too_many_requests_a_line_says_when_and_the_button_that_sent_it_waits_until_then', async () => {
  const person = personWithClock();
  for (const [name, operation] of BOTH) {
    const shell = await profileShown([WITH_PHOTO]);
    picks(shell, FACE);
    shell.replies(operation, TOO_MANY);
    const other = name === 'Remove' ? 'Upload photo' : 'Remove';

    await person.click(button(name));

    await waitFor(() => expect(waitLine().textContent).toBe('Too many tries. Try again in 12 minutes.'));
    expectRightUnder(waitLine(), screen.getByText('One image, up to 1 MiB.'));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expectWaiting(button(name), true);
    expectWaiting(button(other), false);
    moveClock(719_000);
    expectWaiting(button(name), true);
    moveClock(1_000);
    expectWaiting(button(name), false);
    expectNoWaitLine();
    undrawAndRemoveStandInShell();
  }
});

test('profile_012_the_wait_goes_with_the_page', async () => {
  for (const [name, operation] of BOTH) {
    const shell = await profileShown([WITH_PHOTO]);
    picks(shell, FACE);
    shell.replies(operation, TOO_MANY);
    await userEvent.click(button(name));
    await waitFor(() => expectWaiting(button(name), true));

    await leaves(true);

    expectWaiting(button(name), false);
    expectNoWaitLine();
    undrawAndRemoveStandInShell();
  }
});

test('profile_012_where_the_page_has_gone_the_toast_says_when_the_person_can_try_again', async () => {
  for (const [name, operation, title] of BOTH) {
    const shell = await profileShown([WITH_PHOTO]);
    picks(shell, FACE);
    shell.replies(operation, { kind: 'waits' });
    await userEvent.click(button(name));
    await waitFor(() => expect(shell.sent.at(-1)?.command).toMatch(/upload|send/));
    await leaves(true);

    await act(async () => shell.answerWaiting(operation, TOO_MANY));

    expect(
      within(toastOf(title)).getByText('Too many tries. You can try again in 12 minutes.'),
    ).toBeDefined();
    expect(within(section('Photo')).queryByRole('status')).toBeNull();
    expectWaiting(button(name), false);
    undrawAndRemoveStandInShell();
  }
});
