import { waitFor } from '@testing-library/dom';
import { afterEach, expect, test } from 'vitest';
import { blobAt, draw, heldBlobs, holdDecodes, isHeld, settled, undraw } from '../../tests/window/draw';
import { AVATAR_PATH, BROKEN_PICTURE, pictureBytes, picturePath } from '../../tests/window/pictures';
import { REFUSED, removeStandInShell, shellTakingLines } from '../../tests/window/shell';
import { deferred, drawHeld, Shows, shownBy } from '../../tests/window/shows_picture';

afterEach(removeStandInShell);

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
  await waitFor(() => expect(shownBy('first')).not.toBe('none'));

  expect(shownBy('second')).toBe(shownBy('first'));
  expect(shownBy('first')).toMatch(/^blob:/);
  expect(isHeld(shownBy('first'))).toBe(true);
  expect(blobAt(shownBy('first'))?.type).toBe('');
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

  await waitFor(() => expect(shownBy('first')).not.toBe('none'));
  expect(shownBy('first')).toBe(heldBlobs()[0]);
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
  const answers = new Map<string, ReturnType<typeof deferred<ArrayBuffer>>>();
  shell.answer('picture', (input) => {
    const answer = deferred<ArrayBuffer>();
    answers.set((input as { path: string }).path, answer);
    return answer.promise;
  });
  const numbers = [1, 2, 3, 4, 5, 6, 7, 8];
  drawHeld(
    numbers.map((number) => <Shows key={number} name={`part ${number}`} path={picturePath(number)} />),
  );
  await settled();

  expect(shell.inputsOf('picture')).toEqual(
    numbers.slice(0, 6).map((number) => ({ path: picturePath(number) })),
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
    undraw();
    removeStandInShell();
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
  const shell = shellTakingLines();
  shell.answer('picture', () => BROKEN_PICTURE);
  drawHeld(<Shows name="first" path={AVATAR_PATH} />);

  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'warn', event: 'picture.undrawn', values: {} },
    }),
  );
  expect(shownBy('first')).toBe('none');
});
