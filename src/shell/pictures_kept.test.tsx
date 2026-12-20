import { waitFor } from '@testing-library/dom';
import { afterEach, expect, test } from 'vitest';
import { draw, heldBlobs, holdDecodes, isHeld, settled, undraw } from '../../tests/window/draw';
import {
  AVATAR_PATH,
  BROKEN_PICTURE,
  pictureBytes,
  pictureOfLength,
  picturePath,
  WORKSPACE_PICTURE_PATH,
} from '../../tests/window/pictures';
import { removeStandInShell, shellTakingLines } from '../../tests/window/shell';
import { deferred, drawHeld, Shows, ShowsElsewhere, shownBy } from '../../tests/window/shows_picture';
import { HeldPictures } from './pictures';

afterEach(removeStandInShell);

/** The most bytes of the pictures that no part shows that the window keeps, 20 MiB (SHELL-089). */
const KEPT = 20 * 1024 * 1024;

/** Waits until the part `name` shows a picture, and gives its address. */
async function pictureOf(name: string): Promise<string> {
  await waitFor(() => expect(shownBy(name)).not.toBe('none'));
  return shownBy(name);
}

test('shell_089_a_picture_that_no_drawn_part_shows_is_kept_and_a_part_that_shows_it_again_shows_it_as_it_is_drawn_with_no_read', async () => {
  const shell = shellTakingLines();
  shell.answer('picture', () => pictureBytes('Olivia'));
  const { redraw, redrawAndRead } = drawHeld(<Shows name="first" path={AVATAR_PATH} />);
  const first = await pictureOf('first');

  redraw(<p>Nothing</p>);
  await settled();

  expect(isHeld(first)).toBe(true);
  expect(redrawAndRead(<Shows name="again" path={AVATAR_PATH} />, () => shownBy('again'))).toBe(first);
  await settled();
  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }]);
});

test('shell_089_a_part_drawn_in_the_place_of_the_last_that_showed_a_picture_keeps_it', async () => {
  const shell = shellTakingLines();
  // A picture past the bound, which goes once no part shows it after a drawing.
  shell.answer('picture', () => pictureOfLength('Acme', KEPT + 1));
  const { redraw } = drawHeld(<Shows name="first" path={WORKSPACE_PICTURE_PATH} />);
  const first = await pictureOf('first');

  redraw(<ShowsElsewhere name="second" path={WORKSPACE_PICTURE_PATH} />);
  await settled();

  expect(shownBy('second')).toBe(first);
  expect(isHeld(first)).toBe(true);
  expect(shell.inputsOf('picture')).toEqual([{ path: WORKSPACE_PICTURE_PATH }]);
});

test('shell_089_a_part_whose_path_changes_shows_no_picture_until_the_new_paths_is_drawn', async () => {
  const shell = shellTakingLines();
  shell.answer('picture', (input) =>
    pictureBytes((input as { path: string }).path === AVATAR_PATH ? 'Olivia' : 'Acme'),
  );
  const { redraw } = drawHeld(<Shows name="first" path={AVATAR_PATH} />);
  const old = await pictureOf('first');

  redraw(<Shows name="first" path={WORKSPACE_PICTURE_PATH} />);

  expect(shownBy('first')).toBe('none');
  expect(await pictureOf('first')).not.toBe(old);
  expect(isHeld(old)).toBe(true);
  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }, { path: WORKSPACE_PICTURE_PATH }]);
});

test('shell_089_a_picture_whose_read_ends_after_no_part_shows_it_is_kept_and_shows_as_it_is_drawn_with_no_read_again', async () => {
  const shell = shellTakingLines();
  const answer = deferred<ArrayBuffer>();
  shell.answer('picture', () => answer.promise);
  const { redraw, redrawAndRead } = drawHeld(<Shows name="first" path={AVATAR_PATH} />);
  await settled();

  redraw(<p>Nothing</p>);
  await settled();
  answer.resolve(pictureBytes('Olivia'));
  await waitFor(() => expect(heldBlobs()).toHaveLength(1));
  const shown = redrawAndRead(<Shows name="again" path={AVATAR_PATH} />, () => shownBy('again'));

  expect(shown).toBe(heldBlobs()[0]);
  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }]);
});

test('shell_089_a_picture_whose_read_fails_after_no_part_shows_it_is_asked_for_again_once_a_part_shows_it', async () => {
  const shell = shellTakingLines();
  const answer = deferred<ArrayBuffer>();
  shell.answer('picture', () => answer.promise);
  const { redraw } = drawHeld(<Shows name="first" path={AVATAR_PATH} />);
  await settled();
  redraw(<p>Nothing</p>);
  await settled();

  answer.reject({ kind: 'no_answer' });
  await settled();
  shell.answer('picture', () => pictureBytes('Olivia'));
  redraw(<Shows name="again" path={AVATAR_PATH} />);

  expect(await pictureOf('again')).toMatch(/^blob:/);
  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }, { path: AVATAR_PATH }]);
});

test('shell_089_bytes_that_come_after_no_part_shows_their_picture_drop_the_one_taken_last_longest_ago_past_the_bound', async () => {
  const shell = shellTakingLines();
  const length = 12 * 1024 * 1024;
  const late = deferred<ArrayBuffer>();
  shell.answer('picture', (input) => {
    const { path } = input as { path: string };
    return path === picturePath(1) ? pictureOfLength(path, length) : late.promise;
  });
  const { redraw } = drawHeld(<Shows name="part 1" path={picturePath(1)} />);
  const first = await pictureOf('part 1');
  redraw(<Shows name="part 2" path={picturePath(2)} />);
  await settled();
  redraw(<p>Nothing</p>);
  await settled();
  expect(isHeld(first)).toBe(true);

  late.resolve(pictureOfLength(picturePath(2), length));

  await waitFor(() => expect(isHeld(first)).toBe(false));
  expect(heldBlobs()).toHaveLength(1);
});

test('shell_089_a_picture_whose_read_failed_is_asked_for_again_once_a_part_shows_it_after_none_did', async () => {
  const shell = shellTakingLines();
  shell.answer('picture', () => Promise.reject({ kind: 'no_answer' }));
  const { redraw } = drawHeld(<Shows name="first" path={AVATAR_PATH} />);
  await settled();
  await settled();
  expect(shownBy('first')).toBe('none');

  redraw(<p>Nothing</p>);
  await settled();
  shell.answer('picture', () => pictureBytes('Olivia'));
  redraw(<Shows name="again" path={AVATAR_PATH} />);

  expect(await pictureOf('again')).toMatch(/^blob:/);
  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }, { path: AVATAR_PATH }]);
});

test('shell_089_a_picture_whose_bytes_drew_no_image_is_asked_for_again_once_a_part_shows_it_after_none_did', async () => {
  const shell = shellTakingLines();
  shell.answer('picture', () => BROKEN_PICTURE);
  const { redraw } = drawHeld(<Shows name="first" path={AVATAR_PATH} />);
  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'warn', event: 'picture.undrawn', values: {} },
    }),
  );
  expect(shownBy('first')).toBe('none');

  redraw(<p>Nothing</p>);
  await settled();
  shell.answer('picture', () => pictureBytes('Olivia'));
  redraw(<Shows name="again" path={AVATAR_PATH} />);

  expect(await pictureOf('again')).toMatch(/^blob:/);
  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }, { path: AVATAR_PATH }]);
});

test('shell_089_a_picture_whose_read_failed_is_kept_while_a_part_shows_it_so_a_part_drawn_beside_it_asks_for_none', async () => {
  const shell = shellTakingLines();
  shell.answer('picture', () => Promise.reject({ kind: 'no_answer' }));
  const { redraw } = drawHeld(<Shows name="first" path={AVATAR_PATH} />);
  await settled();
  await settled();
  expect(shownBy('first')).toBe('none');

  redraw(
    <>
      <Shows name="first" path={AVATAR_PATH} />
      <Shows name="second" path={AVATAR_PATH} />
    </>,
  );
  await settled();

  expect(shownBy('second')).toBe('none');
  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }]);
});

test('shell_089_the_pictures_that_no_part_shows_are_kept_up_to_20_mib_and_the_one_shown_first_goes_first', async () => {
  const shell = shellTakingLines();
  const length = 8 * 1024 * 1024;
  shell.answer('picture', (input) => pictureOfLength((input as { path: string }).path, length));
  const { redraw } = drawHeld(<p>Nothing</p>);
  const addresses: string[] = [];
  for (const number of [1, 2, 3]) {
    redraw(<Shows name={`part ${number}`} path={picturePath(number)} />);
    addresses.push(await pictureOf(`part ${number}`));
  }

  redraw(<p>Nothing</p>);
  await settled();

  expect(addresses.map(isHeld)).toEqual([false, true, true]);
  redraw(<Shows name="second" path={picturePath(2)} />);
  expect(shownBy('second')).toBe(addresses[1]);
  redraw(<Shows name="first" path={picturePath(1)} />);
  expect(await pictureOf('first')).not.toBe(addresses[0]);
  expect(shell.inputsOf('picture')).toEqual([1, 2, 3, 1].map((number) => ({ path: picturePath(number) })));
});

test('shell_089_past_the_bound_the_picture_that_a_part_took_last_longest_ago_goes_first', async () => {
  const shell = shellTakingLines();
  const length = 8 * 1024 * 1024;
  shell.answer('picture', (input) => pictureOfLength((input as { path: string }).path, length));
  const { redraw } = drawHeld(<p>Nothing</p>);
  const addresses: string[] = [];
  for (const number of [1, 2]) {
    redraw(<Shows name={`part ${number}`} path={picturePath(number)} />);
    addresses.push(await pictureOf(`part ${number}`));
  }
  redraw(<Shows name="again" path={picturePath(1)} />);
  expect(shownBy('again')).toBe(addresses[0]);
  redraw(<Shows name="part 3" path={picturePath(3)} />);
  addresses.push(await pictureOf('part 3'));

  redraw(<p>Nothing</p>);
  await settled();

  expect(addresses.map(isHeld)).toEqual([true, false, true]);
  expect(shell.inputsOf('picture')).toEqual([1, 2, 3].map((number) => ({ path: picturePath(number) })));
});

test('shell_089_the_pictures_that_no_part_shows_are_kept_at_20_mib_and_one_goes_just_past_it', async () => {
  const kept: boolean[][] = [];

  for (const past of [0, 1]) {
    const shell = shellTakingLines();
    shell.answer('picture', (input) => {
      const { path } = input as { path: string };
      return pictureOfLength(path, KEPT / 2 + (path === picturePath(1) ? past : 0));
    });
    const { redraw } = drawHeld(<p>Nothing</p>);
    const addresses: string[] = [];
    for (const number of [1, 2]) {
      redraw(<Shows name={`part ${number}`} path={picturePath(number)} />);
      addresses.push(await pictureOf(`part ${number}`));
    }
    redraw(<p>Nothing</p>);
    await settled();
    kept.push(addresses.map(isHeld));
    undraw();
    removeStandInShell();
  }

  expect(kept).toEqual([
    [true, true],
    [false, true],
  ]);
});

test('shell_089_a_picture_that_a_part_shows_stays_whatever_the_bytes_of_those_that_no_part_shows', async () => {
  const shell = shellTakingLines();
  const length = 12 * 1024 * 1024;
  shell.answer('picture', (input) => pictureOfLength((input as { path: string }).path, length));
  const { redraw } = drawHeld(<Shows name="shown" path={picturePath(1)} />);
  const shown = await pictureOf('shown');

  for (const number of [2, 3]) {
    redraw(
      <>
        <Shows name="shown" path={picturePath(1)} />
        <Shows name={`part ${number}`} path={picturePath(number)} />
      </>,
    );
    await pictureOf(`part ${number}`);
  }
  redraw(<Shows name="shown" path={picturePath(1)} />);
  await settled();

  expect(shownBy('shown')).toBe(shown);
  expect(isHeld(shown)).toBe(true);
  expect(heldBlobs()).toHaveLength(2);
});

test('shell_091_the_pictures_that_the_window_holds_go_with_what_holds_them', async () => {
  const shell = shellTakingLines();
  const late = deferred<ArrayBuffer>();
  shell.answer('picture', (input) =>
    (input as { path: string }).path === AVATAR_PATH ? pictureBytes('Olivia') : late.promise,
  );
  const { redraw } = draw(
    <HeldPictures>
      <Shows name="first" path={AVATAR_PATH} />
      <Shows name="late" path={WORKSPACE_PICTURE_PATH} />
    </HeldPictures>,
  );
  const first = await pictureOf('first');

  redraw(<p>Nothing</p>);
  late.resolve(pictureBytes('Acme'));
  await settled();
  await settled();

  expect(isHeld(first)).toBe(false);
  expect(heldBlobs()).toEqual([]);
});

test('shell_091_every_picture_that_the_window_holds_goes_with_its_address_as_what_holds_them_goes', async () => {
  const shell = shellTakingLines();
  shell.answer('picture', (input) =>
    pictureBytes((input as { path: string }).path === AVATAR_PATH ? 'Olivia' : 'Acme'),
  );
  const { redraw } = draw(
    <HeldPictures>
      <Shows name="first" path={AVATAR_PATH} />
      <Shows name="second" path={WORKSPACE_PICTURE_PATH} />
    </HeldPictures>,
  );
  const addresses = [await pictureOf('first'), await pictureOf('second')];
  expect(addresses.map(isHeld)).toEqual([true, true]);

  redraw(<p>Nothing</p>);
  await settled();

  expect(addresses.map(isHeld)).toEqual([false, false]);
  expect(heldBlobs()).toEqual([]);
});

test('shell_091_bytes_whose_image_is_drawn_as_the_pictures_that_the_window_holds_go_leave_no_address_held', async () => {
  const shell = shellTakingLines();
  shell.answer('picture', () => pictureBytes('Olivia'));
  const letDecodesGo = holdDecodes();
  const { redraw } = draw(
    <HeldPictures>
      <Shows name="first" path={AVATAR_PATH} />
    </HeldPictures>,
  );
  await waitFor(() => expect(heldBlobs()).toHaveLength(1));

  redraw(<p>Nothing</p>);
  letDecodesGo();
  await settled();

  expect(heldBlobs()).toEqual([]);
});
