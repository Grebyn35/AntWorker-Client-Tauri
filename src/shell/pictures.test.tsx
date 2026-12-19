import { screen, waitFor } from '@testing-library/dom';
import { afterEach, expect, test } from 'vitest';
import { draw, heldBlobs, isHeld, settled, undraw } from '../../tests/window/draw';
import {
  AVATAR_PATH,
  BROKEN_PICTURE,
  pictureBytes,
  WORKSPACE_PICTURE_PATH,
} from '../../tests/window/pictures';
import { REFUSED, removeStandInShell, shellTakingLines } from '../../tests/window/shell';
import { usePicture } from './pictures';

afterEach(removeStandInShell);

/** A part that shows the picture of `path`, as `<name>: <address>`, or `<name>: none` while it has none. */
function Shows({ name, path }: { readonly name: string; readonly path?: string }) {
  const address = usePicture(path);
  return <p>{`${name}: ${address ?? 'none'}`}</p>;
}

/** A part that shows the picture of `path` as {@link Shows} does, which is drawn as a part of another kind. */
function ShowsElsewhere({ name, path }: { readonly name: string; readonly path?: string }) {
  const address = usePicture(path);
  return <span>{`${name}: ${address ?? 'none'}`}</span>;
}

/** The address that the part `name` shows, or `none`. */
function shownBy(name: string): string {
  const text = screen.getByText(new RegExp(`^${name}: `)).textContent ?? '';
  return text.slice(name.length + 2);
}

/** A promise, with what resolves it and what rejects it. */
function deferred<T>(): {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (why: unknown) => void;
} {
  let resolve: (value: T) => void = () => undefined;
  let reject: (why: unknown) => void = () => undefined;
  const promise = new Promise<T>((resolved, rejected) => {
    resolve = resolved;
    reject = rejected;
  });
  return { promise, resolve, reject };
}

test('shell_088_parts_that_show_one_picture_ask_the_shell_once_and_show_it_once_its_bytes_draw_an_image', async () => {
  const shell = shellTakingLines();
  const answer = deferred<ArrayBuffer>();
  shell.answer('picture', () => answer.promise);
  draw(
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
  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }]);
});

test('shell_088_a_part_that_is_given_no_path_asks_for_no_picture_and_shows_none', async () => {
  const shell = shellTakingLines();
  shell.answer('picture', () => pictureBytes('Olivia'));
  draw(<Shows name="first" />);
  await settled();

  expect(shell.inputsOf('picture')).toEqual([]);
  expect(shownBy('first')).toBe('none');
});

test('shell_088_a_part_shows_no_picture_where_the_shell_gives_a_failure_and_the_log_gets_no_line_of_it', async () => {
  for (const failure of [REFUSED, { kind: 'no_answer' }, { kind: 'undocumented' }]) {
    const shell = shellTakingLines();
    shell.answer('picture', () => Promise.reject(failure));
    draw(<Shows name="first" path={AVATAR_PATH} />);
    await settled();
    await settled();

    expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }]);
    expect(shownBy('first')).toBe('none');
    expect(shell.inputsOf('log')).toEqual([]);
    // The window drops the picture once no part shows it, after the drawing under way.
    undraw();
    await settled();
    removeStandInShell();
  }
});

test('shell_088_a_part_shows_no_picture_where_the_shell_refuses_the_path_and_the_log_says_so', async () => {
  const shell = shellTakingLines();
  shell.answer('picture', () => Promise.reject('invalid args `path` for command `picture`'));
  draw(<Shows name="first" path="/v1/users/me" />);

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
  draw(<Shows name="first" path={AVATAR_PATH} />);

  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'warn', event: 'picture.undrawn', values: {} },
    }),
  );
  expect(shownBy('first')).toBe('none');
});

test('shell_089_a_picture_that_no_drawn_part_shows_is_dropped_and_read_again_where_a_part_shows_it_again', async () => {
  const shell = shellTakingLines();
  shell.answer('picture', () => pictureBytes('Olivia'));
  const { redraw } = draw(<Shows name="first" path={AVATAR_PATH} />);
  await waitFor(() => expect(shownBy('first')).not.toBe('none'));
  const first = shownBy('first');

  redraw(<p>Nothing</p>);
  await settled();

  expect(isHeld(first)).toBe(false);
  redraw(<Shows name="again" path={AVATAR_PATH} />);
  await waitFor(() => expect(shownBy('again')).not.toBe('none'));
  expect(shownBy('again')).not.toBe(first);
  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }, { path: AVATAR_PATH }]);
});

test('shell_089_a_part_drawn_in_the_place_of_the_last_that_showed_a_picture_keeps_it', async () => {
  const shell = shellTakingLines();
  shell.answer('picture', () => pictureBytes('Acme'));
  const { redraw } = draw(<Shows name="first" path={WORKSPACE_PICTURE_PATH} />);
  await waitFor(() => expect(shownBy('first')).not.toBe('none'));
  const first = shownBy('first');

  redraw(<ShowsElsewhere name="second" path={WORKSPACE_PICTURE_PATH} />);
  await settled();

  expect(shownBy('second')).toBe(first);
  expect(isHeld(first)).toBe(true);
  expect(shell.inputsOf('picture')).toEqual([{ path: WORKSPACE_PICTURE_PATH }]);
});

test('shell_089_a_part_whose_path_changes_shows_the_new_picture_and_the_old_one_is_dropped', async () => {
  const shell = shellTakingLines();
  shell.answer('picture', (input) =>
    pictureBytes((input as { path: string }).path === AVATAR_PATH ? 'Olivia' : 'Acme'),
  );
  const { redraw } = draw(<Shows name="first" path={AVATAR_PATH} />);
  await waitFor(() => expect(shownBy('first')).not.toBe('none'));
  const old = shownBy('first');

  redraw(<Shows name="first" path={WORKSPACE_PICTURE_PATH} />);

  expect(shownBy('first')).toBe('none');
  await waitFor(() => expect(shownBy('first')).not.toBe('none'));
  expect(shownBy('first')).not.toBe(old);
  expect(isHeld(old)).toBe(false);
  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }, { path: WORKSPACE_PICTURE_PATH }]);
});

test('shell_089_a_picture_whose_read_ends_after_no_part_shows_it_leaves_no_address_held', async () => {
  const shell = shellTakingLines();
  const answer = deferred<ArrayBuffer>();
  shell.answer('picture', () => answer.promise);
  const { redraw } = draw(<Shows name="first" path={AVATAR_PATH} />);
  await settled();
  const before = heldBlobs();

  redraw(<p>Nothing</p>);
  await settled();
  answer.resolve(pictureBytes('Olivia'));
  await settled();
  await settled();

  expect(heldBlobs()).toEqual(before);
  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }]);
});
