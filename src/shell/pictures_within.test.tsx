import { afterEach, expect, test } from 'vitest';
import { heldBlobs, isHeld, settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { deferred } from '../../tests/window/page';
import { AVATAR_PATH, pictureBytes, picturePath, picturesOfPaths } from '../../tests/window/pictures';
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
