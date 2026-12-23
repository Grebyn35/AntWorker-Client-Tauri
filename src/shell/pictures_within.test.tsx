import { waitFor } from '@testing-library/dom';
import { afterEach, expect, test, vi } from 'vitest';
import { heldBlobs, isHeld, settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { deferred } from '../../tests/window/page';
import {
  AVATAR_PATH,
  avatarPath,
  pictureBytes,
  picturePath,
  picturesOfPaths,
} from '../../tests/window/pictures';
import { shellTakingLines } from '../../tests/window/shell';
import { drawHeld, pictureOf, Shows, shownBy } from '../../tests/window/shows_picture';
import { PicturesWithin } from './pictures';

afterEach(undrawAndRemoveStandInShell);

test('shell_099_the_pictures_that_its_parts_showed_go_as_it_goes_and_a_part_that_shows_one_again_asks_again', async () => {
  const shell = shellTakingLines();
  picturesOfPaths(shell);
  const { redraw } = drawHeld(
    <PicturesWithin>
      <Shows name="first" path={AVATAR_PATH} />
      <Shows name="second" path={picturePath(1)} />
    </PicturesWithin>,
  );
  const addresses = [await pictureOf('first'), await pictureOf('second')];
  expect(addresses.map(isHeld)).toEqual([true, true]);

  redraw(<p>Nothing</p>);
  await settled();

  expect(addresses.map(isHeld)).toEqual([false, false]);
  redraw(<Shows name="again" path={AVATAR_PATH} />);
  expect(shownBy('again')).toBe('none');
  await pictureOf('again');
  expect(shell.inputsOf('picture')).toEqual([
    { path: AVATAR_PATH },
    { path: picturePath(1) },
    { path: AVATAR_PATH },
  ]);
});

test('shell_099_a_picture_that_the_window_held_already_as_a_part_of_it_showed_it_goes_with_it_too', async () => {
  picturesOfPaths(shellTakingLines());
  const { redraw } = drawHeld(<Shows name="before" path={AVATAR_PATH} />);
  const address = await pictureOf('before');
  redraw(
    <PicturesWithin>
      <Shows name="first" path={AVATAR_PATH} />
    </PicturesWithin>,
  );
  expect(await pictureOf('first')).toBe(address);

  redraw(<p>Nothing</p>);
  await settled();

  expect(isHeld(address)).toBe(false);
});

test('shell_099_a_picture_that_a_part_of_it_showed_before_it_went_goes_with_it_too', async () => {
  picturesOfPaths(shellTakingLines());
  const { redraw } = drawHeld(
    <PicturesWithin>
      <Shows name="first" path={AVATAR_PATH} />
    </PicturesWithin>,
  );
  const address = await pictureOf('first');
  redraw(
    <PicturesWithin>
      <p>Nothing</p>
    </PicturesWithin>,
  );
  await settled();
  expect(isHeld(address)).toBe(true);

  redraw(<p>Nothing</p>);
  await settled();

  expect(isHeld(address)).toBe(false);
});

test('shell_099_a_picture_that_a_part_outside_it_shows_stays_and_so_does_one_that_the_same_drawing_shows_in_another', async () => {
  const shell = shellTakingLines();
  picturesOfPaths(shell);
  const outside = <Shows name="outside" path={AVATAR_PATH} />;
  const { redraw } = drawHeld(
    <>
      {outside}
      <PicturesWithin key="one">
        <Shows name="first" path={AVATAR_PATH} />
        <Shows name="second" path={picturePath(1)} />
      </PicturesWithin>
    </>,
  );
  const [avatar, other] = [await pictureOf('first'), await pictureOf('second')];

  redraw(
    <>
      {outside}
      <PicturesWithin key="two">
        <Shows name="third" path={picturePath(1)} />
      </PicturesWithin>
    </>,
  );
  await settled();

  expect(shownBy('outside')).toBe(avatar);
  expect(shownBy('third')).toBe(other);
  expect([avatar, other].map(isHeld)).toEqual([true, true]);
  expect(shell.inputsOf('picture')).toHaveLength(2);
});

test('shell_099_a_picture_that_no_part_of_it_showed_stays_as_it_goes', async () => {
  picturesOfPaths(shellTakingLines());
  const { redraw } = drawHeld(
    <>
      <Shows name="outside" path={AVATAR_PATH} />
      <PicturesWithin>
        <Shows name="first" path={picturePath(1)} />
      </PicturesWithin>
    </>,
  );
  const [avatar, other] = [await pictureOf('outside'), await pictureOf('first')];

  redraw(<p>Nothing</p>);
  await settled();

  expect([avatar, other].map(isHeld)).toEqual([true, false]);
});

test('shell_099_bytes_that_come_after_it_went_leave_no_address_held', async () => {
  const shell = shellTakingLines();
  const bytes = deferred<ArrayBuffer>();
  shell.answer('picture', () => bytes.promise);
  const { redraw } = drawHeld(
    <PicturesWithin>
      <Shows name="first" path={AVATAR_PATH} />
    </PicturesWithin>,
  );
  await settled();
  expect(shell.inputsOf('picture')).toHaveLength(1);

  redraw(<p>Nothing</p>);
  await settled();
  bytes.resolve(pictureBytes('first'));
  await settled();
  await settled();

  expect(heldBlobs()).toEqual([]);
});

test('shell_099_bytes_that_come_after_it_went_leave_no_address_held_also_where_another_part_shows_the_picture_again', async () => {
  const shell = shellTakingLines();
  const [first, again] = [deferred<ArrayBuffer>(), deferred<ArrayBuffer>()];
  shell.answer('picture', vi.fn(() => again.promise).mockReturnValueOnce(first.promise));
  const { redraw } = drawHeld(
    <PicturesWithin key="first">
      <Shows name="first" path={AVATAR_PATH} />
    </PicturesWithin>,
  );
  await settled();
  redraw(<p>Nothing</p>);
  await settled();

  redraw(
    <PicturesWithin key="second">
      <Shows name="again" path={AVATAR_PATH} />
    </PicturesWithin>,
  );
  await settled();
  first.resolve(pictureBytes('first'));
  await settled();
  await settled();

  expect(heldBlobs()).toEqual([]);
  expect(shownBy('again')).toBe('none');
  again.resolve(pictureBytes('again'));
  expect(isHeld(await pictureOf('again'))).toBe(true);
  expect(shell.inputsOf('picture')).toHaveLength(2);
});

test('shell_099_asks_that_waited_for_their_place_as_it_went_leave_it_to_the_asks_after_them', async () => {
  const shell = shellTakingLines();
  const answers: ((bytes: ArrayBuffer) => void)[] = [];
  shell.answer('picture', () => new Promise((resolve) => answers.push(resolve)));
  const partsOf = (from: number) =>
    Array.from({ length: 12 }, (_, at) => from + at).map((number) => (
      <Shows key={number} name={`part ${number}`} path={avatarPath(number)} />
    ));
  const { redraw } = drawHeld(<PicturesWithin key="first">{partsOf(1)}</PicturesWithin>);
  await settled();
  expect(shell.inputsOf('picture')).toHaveLength(6);

  redraw(<PicturesWithin key="second">{partsOf(101)}</PicturesWithin>);
  await settled();
  for (let answered = 0; answered < 18; answered += 1) {
    await waitFor(() => expect(answers.length).toBeGreaterThan(answered));
    answers[answered]?.(pictureBytes(String(answered)));
  }

  expect(await pictureOf('part 112')).toMatch(/^blob:/);
  expect(shell.inputsOf('picture').slice(6)).toEqual(
    Array.from({ length: 12 }, (_, at) => ({ path: avatarPath(101 + at) })),
  );
});
