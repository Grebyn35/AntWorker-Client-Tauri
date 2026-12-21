import { waitFor } from '@testing-library/dom';
import { afterEach, expect, test } from 'vitest';
import {
  blobAt,
  draw,
  heldBlobs,
  holdDecodes,
  isHeld,
  settled,
  undrawAndRemoveStandInShell,
} from '../../tests/window/draw';
import { deferred } from '../../tests/window/page';
import { AVATAR_PATH, pictureBytes, picturePath, picturesOfPaths } from '../../tests/window/pictures';
import { REFUSED, removeStandInShell, type StandInShell, shellTakingLines } from '../../tests/window/shell';
import {
  drawHeld,
  expectNoPictureWhereTheBytesDrawNoImage,
  pictureOf,
  Shows,
  shownBy,
} from '../../tests/window/shows_picture';
import { HeldPictures } from './pictures';

afterEach(removeStandInShell);

/**
 * Has `shell` hold the answer of each ask for a picture until the test settles it, and gives what
 * settles each, by the path that the ask names.
 */
function answersHeld(shell: StandInShell): Map<string, ReturnType<typeof deferred<ArrayBuffer>>> {
  const answers = new Map<string, ReturnType<typeof deferred<ArrayBuffer>>>();
  shell.answer('picture', (input) => {
    const answer = deferred<ArrayBuffer>();
    answers.set((input as { path: string }).path, answer);
    return answer.promise;
  });
  return answers;
}

/** The parts `part 1` to `part <count>`, each of which shows the picture of the path of its number. */
function partsUpTo(count: number) {
  return Array.from({ length: count }, (_, at) => at + 1).map((number) => (
    <Shows key={number} name={`part ${number}`} path={picturePath(number)} />
  ));
}

test('shell_088_parts_that_show_one_picture_ask_the_shell_once_and_show_it_once_its_bytes_draw_an_image', async () => {
  const shell = shellTakingLines();
  const answer = deferred<ArrayBuffer>();
  shell.answer('picture', () => answer.promise);
  drawHeld(
    <>
      <Shows name="first" path={AVATAR_PATH} />
      <Shows name="second" path={AVATAR_PATH} />
    </>,
  );
  await settled();

  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }]);
  expect([shownBy('first'), shownBy('second')]).toEqual(['none', 'none']);
  answer.resolve(pictureBytes('Olivia'));
  const first = await pictureOf('first');

  expect(shownBy('second')).toBe(first);
  expect(first).toMatch(/^blob:/);
  expect(isHeld(first)).toBe(true);
  expect(blobAt(first)?.type).toBe('');
  expect(new Uint8Array((await blobAt(first)?.arrayBuffer()) ?? [])).toEqual(
    new Uint8Array(pictureBytes('Olivia')),
  );
  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }]);
});

test('shell_088_a_part_shows_no_picture_after_its_bytes_came_until_the_image_has_drawn_them', async () => {
  const shell = shellTakingLines();
  shell.answer('picture', () => pictureBytes('Olivia'));
  const letDecodesGo = holdDecodes();
  drawHeld(<Shows name="first" path={AVATAR_PATH} />);
  await waitFor(() => expect(heldBlobs()).toHaveLength(1));
  await settled();

  expect(shownBy('first')).toBe('none');
  letDecodesGo();

  expect(await pictureOf('first')).toBe(heldBlobs()[0]);
});

test('shell_088_a_part_that_is_given_no_path_asks_for_no_picture_and_shows_none', async () => {
  const shell = shellTakingLines();
  shell.answer('picture', () => pictureBytes('Olivia'));
  drawHeld(<Shows name="first" />);
  await settled();

  expect(shell.inputsOf('picture')).toEqual([]);
  expect(shownBy('first')).toBe('none');
});

test('shell_088_a_part_drawn_in_no_pictures_that_the_window_holds_asks_for_no_picture_and_shows_none', async () => {
  const shell = shellTakingLines();
  shell.answer('picture', () => pictureBytes('Olivia'));
  draw(<Shows name="first" path={AVATAR_PATH} />);
  await settled();

  expect(shell.inputsOf('picture')).toEqual([]);
  expect(shownBy('first')).toBe('none');
});

test('shell_088_at_most_six_reads_of_pictures_are_under_way_at_once', async () => {
  const shell = shellTakingLines();
  const answers = answersHeld(shell);
  drawHeld(partsUpTo(8));
  await settled();

  expect(shell.inputsOf('picture')).toEqual(
    [1, 2, 3, 4, 5, 6].map((number) => ({ path: picturePath(number) })),
  );
  answers.get(picturePath(2))?.resolve(pictureBytes('2'));
  await waitFor(() => expect(shell.inputsOf('picture')).toHaveLength(7));
  expect(shell.inputsOf('picture')[6]).toEqual({ path: picturePath(7) });
  answers.get(picturePath(3))?.reject({ kind: 'no_answer' });
  await waitFor(() => expect(shell.inputsOf('picture')).toHaveLength(8));
  expect(shell.inputsOf('picture')[7]).toEqual({ path: picturePath(8) });
  await settled();
  expect(shell.inputsOf('picture')).toHaveLength(8);
});

test('shell_088_an_ask_that_ended_while_none_waited_leaves_its_place_to_the_next', async () => {
  const shell = shellTakingLines();
  picturesOfPaths(shell);
  const { redraw } = drawHeld(<p>Nothing</p>);
  const numbers = [1, 2, 3, 4, 5, 6, 7];

  for (const number of numbers) {
    redraw(<Shows name="part" path={picturePath(number)} />);
    await waitFor(() => expect(shell.inputsOf('picture')).toHaveLength(number));
    await pictureOf('part');
  }

  expect(shell.inputsOf('picture')).toEqual(numbers.map((number) => ({ path: picturePath(number) })));
});

test('shell_088_an_ask_that_waited_takes_the_place_of_the_one_that_ended_and_six_stay_under_way', async () => {
  const shell = shellTakingLines();
  const answers = answersHeld(shell);
  const { redraw } = drawHeld(partsUpTo(8));
  await settled();
  answers.get(picturePath(1))?.resolve(pictureBytes('1'));
  answers.get(picturePath(2))?.resolve(pictureBytes('2'));
  await waitFor(() => expect(shell.inputsOf('picture')).toHaveLength(8));

  redraw(partsUpTo(9));
  await settled();

  expect(shell.inputsOf('picture')).toHaveLength(8);
  answers.get(picturePath(3))?.resolve(pictureBytes('3'));
  await waitFor(() => expect(shell.inputsOf('picture')).toHaveLength(9));
  expect(shell.inputsOf('picture')[8]).toEqual({ path: picturePath(9) });
});

test('shell_091_an_ask_that_waited_for_its_place_as_what_holds_the_pictures_went_is_never_sent', async () => {
  const shell = shellTakingLines();
  const answers = answersHeld(shell);
  const { redraw } = draw(<HeldPictures>{partsUpTo(7)}</HeldPictures>);
  await settled();
  expect(shell.inputsOf('picture')).toHaveLength(6);

  redraw(<p>Nothing</p>);
  answers.get(picturePath(1))?.resolve(pictureBytes('1'));
  await settled();

  expect(shell.inputsOf('picture')).toHaveLength(6);
});

test('shell_088_a_part_shows_no_picture_where_the_shell_gives_a_failure_and_the_log_gets_no_line_of_it', async () => {
  for (const failure of [REFUSED, { kind: 'no_answer' }, { kind: 'undocumented' }]) {
    const shell = shellTakingLines();
    shell.answer('picture', () => Promise.reject(failure));
    drawHeld(<Shows name="first" path={AVATAR_PATH} />);
    await settled();
    await settled();

    expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }]);
    expect(shownBy('first')).toBe('none');
    expect(shell.inputsOf('log')).toEqual([]);
    undrawAndRemoveStandInShell();
  }
});

test('shell_088_a_part_shows_no_picture_where_the_shell_refuses_the_path_and_the_log_says_so', async () => {
  const shell = shellTakingLines();
  shell.answer('picture', () => Promise.reject('invalid args `path` for command `picture`'));
  drawHeld(<Shows name="first" path="/v1/users/me" />);

  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'error', event: 'picture.unsent', values: {} },
    }),
  );
  expect(shownBy('first')).toBe('none');
});

test('shell_088_a_part_shows_no_picture_where_its_bytes_draw_no_image_and_the_log_says_so', async () => {
  await expectNoPictureWhereTheBytesDrawNoImage(shellTakingLines());
});

test('shell_088_bytes_that_draw_no_image_leave_no_address_held', async () => {
  await expectNoPictureWhereTheBytesDrawNoImage(shellTakingLines());

  expect(heldBlobs()).toEqual([]);
});
