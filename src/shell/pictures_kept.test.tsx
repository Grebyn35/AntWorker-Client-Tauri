import { waitFor } from '@testing-library/dom';
import { afterEach, expect, test } from 'vitest';
import {
  type Drawn,
  draw,
  heldBlobs,
  holdDecodes,
  isHeld,
  settled,
  undrawAndRemoveStandInShell,
} from '../../tests/window/draw';
import {
  AVATAR_PATH,
  pictureBytes,
  pictureOfLength,
  picturePath,
  picturesOfLength,
  picturesOfPaths,
  WORKSPACE_PICTURE_PATH,
} from '../../tests/window/pictures';
import { removeStandInShell, type StandInShell, shellTakingLines } from '../../tests/window/shell';
import {
  answersHeld,
  drawHeld,
  drawWithAnswersHeld,
  expectNoPictureWhereTheBytesDrawNoImage,
  LARGE_PICTURE_BOUND,
  LARGE_PICTURE_WAIT,
  partsOf,
  pictureOf,
  Shows,
  ShowsElsewhere,
  shownBy,
} from '../../tests/window/shows_picture';
import { HeldPictures } from './pictures';

afterEach(removeStandInShell);

/** The most bytes of the pictures that no part shows that the window keeps, 20 MiB (SHELL-089). */
const KEPT = 20 * 1024 * 1024;

/**
 * Draws, in the pictures that the window holds, a paragraph that shows no picture, then in its
 * place, in turn, the part `part <number>` of each of `numbers`, which shows the picture of the
 * path of its number ({@link picturePath}), each once the one before showed its own, within the
 * bound of a picture of 8 MiB or more, and then the paragraph again, once the last showed its own,
 * and waits a turn of the event loop. Gives the address of the picture that each part showed, in
 * turn, and how the test draws another node there.
 */
async function shownInTurn(numbers: readonly number[]): Promise<{
  readonly addresses: string[];
  readonly redraw: Drawn['redraw'];
}> {
  const { redraw } = drawHeld(<p>Nothing</p>);
  const addresses: string[] = [];
  for (const number of numbers) {
    redraw(<Shows name={`part ${number}`} path={picturePath(number)} />);
    addresses.push(await pictureOf(`part ${number}`, LARGE_PICTURE_WAIT));
  }
  redraw(<p>Nothing</p>);
  await settled();
  return { addresses, redraw };
}

/**
 * Draws, in the pictures that the window holds, the part `first`, which shows the picture of
 * {@link AVATAR_PATH}, whose ask `shell` fails with no answer, and fails unless the part shows none
 * once the failure came. Gives how the test draws another node there.
 */
async function drawnWithItsReadFailed(shell: StandInShell): Promise<Drawn['redraw']> {
  shell.answer('picture', () => Promise.reject({ kind: 'no_answer' }));
  const { redraw } = drawHeld(<Shows name="first" path={AVATAR_PATH} />);
  await settled();
  await settled();
  expect(shownBy('first')).toBe('none');
  return redraw;
}

/**
 * Has `shell` answer each ask for a picture with bytes that draw, and draws, in the place of what
 * `redraw` drew, a part that shows the picture of {@link AVATAR_PATH}, and fails unless the part
 * shows a picture once the window has asked the shell for that path a second time.
 */
async function expectAskedAgain(shell: StandInShell, redraw: Drawn['redraw']): Promise<void> {
  shell.answer('picture', () => pictureBytes('Olivia'));
  redraw(<Shows name="again" path={AVATAR_PATH} />);
  expect(await pictureOf('again')).toMatch(/^blob:/);
  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }, { path: AVATAR_PATH }]);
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

test(
  'shell_089_a_part_drawn_in_the_place_of_the_last_that_showed_a_picture_keeps_it',
  LARGE_PICTURE_BOUND,
  async () => {
    const shell = shellTakingLines();
    // A picture past the bound, which goes once no part shows it after a drawing.
    shell.answer('picture', () => pictureOfLength('Acme', KEPT + 1));
    const { redraw } = drawHeld(<Shows name="first" path={WORKSPACE_PICTURE_PATH} />);
    const first = await pictureOf('first', LARGE_PICTURE_WAIT);

    redraw(<ShowsElsewhere name="second" path={WORKSPACE_PICTURE_PATH} />);
    await settled();

    expect(shownBy('second')).toBe(first);
    expect(isHeld(first)).toBe(true);
    expect(shell.inputsOf('picture')).toEqual([{ path: WORKSPACE_PICTURE_PATH }]);
  },
);

test('shell_089_a_part_whose_path_changes_shows_no_picture_until_the_new_paths_is_drawn', async () => {
  const shell = shellTakingLines();
  picturesOfPaths(shell);
  const { redraw } = drawHeld(<Shows name="first" path={AVATAR_PATH} />);
  const old = await pictureOf('first');

  redraw(<Shows name="first" path={WORKSPACE_PICTURE_PATH} />);

  expect(shownBy('first')).toBe('none');
  expect(await pictureOf('first')).not.toBe(old);
  expect(isHeld(old)).toBe(true);
  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }, { path: WORKSPACE_PICTURE_PATH }]);
});

test('shell_089_a_part_whose_path_changed_keeps_the_new_paths_picture_once_the_old_paths_bytes_come', async () => {
  const { answers, redraw } = await drawWithAnswersHeld(<Shows name="first" path={AVATAR_PATH} />);
  redraw(<Shows name="first" path={WORKSPACE_PICTURE_PATH} />);
  await settled();
  answers.get(WORKSPACE_PICTURE_PATH).resolve(pictureBytes('Acme'));
  const shown = await pictureOf('first');

  answers.get(AVATAR_PATH).resolve(pictureBytes('Olivia'));
  await waitFor(() => expect(heldBlobs()).toHaveLength(2));
  await settled();

  expect(shownBy('first')).toBe(shown);
});

test('shell_089_a_picture_whose_read_ends_after_no_part_shows_it_is_kept_and_shows_as_it_is_drawn_with_no_read_again', async () => {
  const { shell, answers, redraw, redrawAndRead } = await drawWithAnswersHeld(
    <Shows name="first" path={AVATAR_PATH} />,
  );

  redraw(<p>Nothing</p>);
  await settled();
  answers.get(AVATAR_PATH).resolve(pictureBytes('Olivia'));
  await waitFor(() => expect(heldBlobs()).toHaveLength(1));
  const shown = redrawAndRead(<Shows name="again" path={AVATAR_PATH} />, () => shownBy('again'));

  expect(shown).toBe(heldBlobs()[0]);
  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }]);
});

test('shell_089_a_picture_whose_read_fails_after_no_part_shows_it_is_asked_for_again_once_a_part_shows_it', async () => {
  const { shell, answers, redraw } = await drawWithAnswersHeld(<Shows name="first" path={AVATAR_PATH} />);
  redraw(<p>Nothing</p>);
  await settled();

  answers.get(AVATAR_PATH).reject({ kind: 'no_answer' });
  await settled();

  await expectAskedAgain(shell, redraw);
});

test(
  'shell_089_bytes_that_come_after_no_part_shows_their_picture_drop_the_one_taken_last_longest_ago_past_the_bound',
  LARGE_PICTURE_BOUND,
  async () => {
    const length = 12 * 1024 * 1024;
    const { answers, redraw } = await drawWithAnswersHeld(<Shows name="part 1" path={picturePath(1)} />);
    answers.get(picturePath(1)).resolve(pictureOfLength(picturePath(1), length));
    const first = await pictureOf('part 1', LARGE_PICTURE_WAIT);
    redraw(<Shows name="part 2" path={picturePath(2)} />);
    await settled();
    redraw(<p>Nothing</p>);
    await settled();
    expect(isHeld(first)).toBe(true);

    answers.get(picturePath(2)).resolve(pictureOfLength(picturePath(2), length));

    await waitFor(() => expect(isHeld(first)).toBe(false), LARGE_PICTURE_WAIT);
    expect(heldBlobs()).toHaveLength(1);
  },
);

test(
  'shell_089_bytes_that_come_after_no_part_shows_their_picture_are_kept_where_the_bound_dropped_another_while_they_were_read',
  LARGE_PICTURE_BOUND,
  async () => {
    const { shell, answers, redraw, redrawAndRead } = await drawWithAnswersHeld(
      <Shows name="first" path={AVATAR_PATH} />,
    );
    redraw(<Shows name="large" path={WORKSPACE_PICTURE_PATH} />);
    await settled();
    answers.get(WORKSPACE_PICTURE_PATH).resolve(pictureOfLength(WORKSPACE_PICTURE_PATH, KEPT + 1));
    const large = await pictureOf('large', LARGE_PICTURE_WAIT);
    redraw(<p>Nothing</p>);
    await settled();
    expect(isHeld(large)).toBe(false);

    answers.get(AVATAR_PATH).resolve(pictureBytes('Olivia'));
    await waitFor(() => expect(heldBlobs()).toHaveLength(1));
    const shown = redrawAndRead(<Shows name="again" path={AVATAR_PATH} />, () => shownBy('again'));

    expect(shown).toBe(heldBlobs()[0]);
    expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }, { path: WORKSPACE_PICTURE_PATH }]);
  },
);

test('shell_089_a_picture_whose_read_failed_is_asked_for_again_once_a_part_shows_it_after_none_did', async () => {
  const shell = shellTakingLines();
  const redraw = await drawnWithItsReadFailed(shell);

  redraw(<p>Nothing</p>);
  await settled();

  await expectAskedAgain(shell, redraw);
});

test('shell_089_a_picture_whose_bytes_drew_no_image_is_asked_for_again_once_a_part_shows_it_after_none_did', async () => {
  const shell = shellTakingLines();
  const redraw = await expectNoPictureWhereTheBytesDrawNoImage(shell);

  redraw(<p>Nothing</p>);
  await settled();

  await expectAskedAgain(shell, redraw);
});

test('shell_089_a_picture_whose_read_failed_is_kept_while_a_part_shows_it_so_a_part_drawn_beside_it_asks_for_none', async () => {
  const shell = shellTakingLines();
  const redraw = await drawnWithItsReadFailed(shell);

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

test(
  'shell_089_the_pictures_that_no_part_shows_are_kept_up_to_20_mib_and_the_one_shown_first_goes_first',
  LARGE_PICTURE_BOUND,
  async () => {
    const shell = shellTakingLines();
    picturesOfLength(shell, () => 8 * 1024 * 1024);

    const { addresses, redraw } = await shownInTurn([1, 2, 3]);

    expect(addresses.map(isHeld)).toEqual([false, true, true]);
    redraw(<Shows name="second" path={picturePath(2)} />);
    expect(shownBy('second')).toBe(addresses[1]);
    redraw(<Shows name="first" path={picturePath(1)} />);
    expect(await pictureOf('first', LARGE_PICTURE_WAIT)).not.toBe(addresses[0]);
    expect(shell.inputsOf('picture')).toEqual([1, 2, 3, 1].map((number) => ({ path: picturePath(number) })));
  },
);

test(
  'shell_089_past_the_bound_the_window_drops_pictures_until_it_is_within_it_again',
  LARGE_PICTURE_BOUND,
  async () => {
    const shell = shellTakingLines();
    picturesOfLength(shell, (path) => (path === picturePath(3) ? KEPT : 8 * 1024 * 1024));

    const { addresses } = await shownInTurn([1, 2, 3]);

    expect(addresses.map(isHeld)).toEqual([false, false, true]);
  },
);

test(
  'shell_089_past_the_bound_the_picture_that_a_part_took_last_longest_ago_goes_first',
  LARGE_PICTURE_BOUND,
  async () => {
    const shell = shellTakingLines();
    picturesOfLength(shell, () => 8 * 1024 * 1024);

    // The picture of the path of 1 is taken again after the one of 2, from what the window holds.
    const { addresses } = await shownInTurn([1, 2, 1, 3]);

    expect(addresses[2]).toBe(addresses[0]);
    expect(addresses.map(isHeld)).toEqual([true, false, true, true]);
    expect(shell.inputsOf('picture')).toEqual([1, 2, 3].map((number) => ({ path: picturePath(number) })));
  },
);

test(
  'shell_089_past_the_bound_the_picture_that_a_part_took_longest_ago_goes_first_also_where_its_part_went_last',
  LARGE_PICTURE_BOUND,
  async () => {
    const shell = shellTakingLines();
    picturesOfLength(shell, () => 12 * 1024 * 1024);
    const { redraw } = drawHeld(partsOf(1, 1));
    const first = await pictureOf('part 1', LARGE_PICTURE_WAIT);
    redraw(partsOf(1, 2));
    const second = await pictureOf('part 2', LARGE_PICTURE_WAIT);
    redraw(partsOf(1, 1));
    await settled();
    expect([first, second].map(isHeld)).toEqual([true, true]);

    redraw(<p>Nothing</p>);
    await settled();

    expect([first, second].map(isHeld)).toEqual([false, true]);
  },
);

test(
  'shell_089_the_pictures_that_no_part_shows_are_kept_at_20_mib_and_one_goes_just_past_it',
  LARGE_PICTURE_BOUND,
  async () => {
    const kept: boolean[][] = [];

    for (const past of [0, 1]) {
      const shell = shellTakingLines();
      picturesOfLength(shell, (path) => KEPT / 2 + (path === picturePath(1) ? past : 0));
      const { addresses } = await shownInTurn([1, 2]);
      kept.push(addresses.map(isHeld));
      undrawAndRemoveStandInShell();
    }

    expect(kept).toEqual([
      [true, true],
      [false, true],
    ]);
  },
);

test(
  'shell_089_a_picture_that_a_part_shows_stays_whatever_the_bytes_of_those_that_no_part_shows',
  LARGE_PICTURE_BOUND,
  async () => {
    const shell = shellTakingLines();
    picturesOfLength(shell, () => 12 * 1024 * 1024);
    const { redraw } = drawHeld(<Shows name="shown" path={picturePath(1)} />);
    const shown = await pictureOf('shown', LARGE_PICTURE_WAIT);

    for (const number of [2, 3]) {
      redraw(
        <>
          <Shows name="shown" path={picturePath(1)} />
          <Shows name={`part ${number}`} path={picturePath(number)} />
        </>,
      );
      await pictureOf(`part ${number}`, LARGE_PICTURE_WAIT);
    }
    redraw(<Shows name="shown" path={picturePath(1)} />);
    await settled();

    expect(shownBy('shown')).toBe(shown);
    expect(isHeld(shown)).toBe(true);
    expect(heldBlobs()).toHaveLength(2);
  },
);

test('shell_091_the_pictures_that_the_window_holds_go_with_what_holds_them', async () => {
  const shell = shellTakingLines();
  const answers = answersHeld(shell);
  const { redraw } = draw(
    <HeldPictures>
      <Shows name="first" path={AVATAR_PATH} />
      <Shows name="late" path={WORKSPACE_PICTURE_PATH} />
    </HeldPictures>,
  );
  await settled();
  answers.get(AVATAR_PATH).resolve(pictureBytes('Olivia'));
  const first = await pictureOf('first');

  redraw(<p>Nothing</p>);
  answers.get(WORKSPACE_PICTURE_PATH).resolve(pictureBytes('Acme'));
  await settled();
  await settled();

  expect(isHeld(first)).toBe(false);
  expect(heldBlobs()).toEqual([]);
});

test('shell_091_every_picture_that_the_window_holds_goes_with_its_address_as_what_holds_them_goes', async () => {
  const shell = shellTakingLines();
  picturesOfPaths(shell);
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
