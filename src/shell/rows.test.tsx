import { screen, waitFor } from '@testing-library/dom';
import { act, useEffect, useState } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { moveClock } from '../../tests/window/clock';
import { draw } from '../../tests/window/draw';
import { AVATAR_PATH, pictureBytes, pictureShownIn } from '../../tests/window/pictures';
import { shellTakingLines } from '../../tests/window/shell';
import { giveSystemTheme, reduceMotion } from '../../tests/window/system';
import { HeldPictures, type Moving, PersonPicture, RowMoves, rowMotion } from './index';

/** The moves of the rows of the list that a test draws, and what takes a row from it, while it is drawn. */
let list: { readonly moves: RowMoves; readonly take: (row: string) => () => void };

/** A list of the rows `Ada` and `Mia`, as an area draws one whose rows come and go, whose moves end as it goes. */
function Rows() {
  const [rows, setRows] = useState(['Ada', 'Mia']);
  const [moving, setMoving] = useState<Moving>(new Map());
  const [moves] = useState(() => new RowMoves(setMoving));
  list = { moves, take: (row) => () => setRows((shown) => shown.filter((each) => each !== row)) };
  useEffect(() => () => moves.end(), [moves]);
  return (
    <ul>
      {rows.map((row) => (
        <li key={row} className={rowMotion(moving.get(row))}>
          {row}
        </li>
      ))}
    </ul>
  );
}

/** The class by which the row `row` moves, empty where it stands still, or `null` where the list shows no such row. */
function motionOf(row: string): string | null {
  return screen.queryByText(row)?.className ?? null;
}

beforeEach(() => {
  giveSystemTheme(window, false);
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

test('shell_109_a_row_that_comes_is_drawn_so_for_400_milliseconds', () => {
  draw(<Rows />);

  act(() => list.moves.comes('Ada'));

  moveClock(399);
  expect([motionOf('Ada'), motionOf('Mia')]).toEqual(['motion-row-in', '']);
  moveClock(1);
  expect(motionOf('Ada')).toBe('');
});

test('shell_109_a_row_that_goes_fades_for_400_milliseconds_also_one_that_was_coming_and_said_twice_goes_at_the_same_time', () => {
  draw(<Rows />);
  act(() => list.moves.comes('Ada'));
  moveClock(200);

  act(() => list.moves.goes('Ada', list.take('Ada')));
  moveClock(300);
  act(() => list.moves.goes('Ada', list.take('Ada')));

  moveClock(99);
  expect([motionOf('Ada'), motionOf('Mia')]).toEqual(['motion-row-out', '']);
  moveClock(1);
  expect(motionOf('Ada')).toBeNull();
});

test('shell_109_a_row_that_takes_the_place_of_one_that_waited_for_it_fades_in_for_400_milliseconds', () => {
  draw(<Rows />);

  act(() => list.moves.takesOver('Mia'));

  expect([motionOf('Ada'), motionOf('Mia')]).toEqual(['', 'motion-fade-in']);
  moveClock(399);
  expect(motionOf('Mia')).toBe('motion-fade-in');
  moveClock(1);
  expect(motionOf('Mia')).toBe('');
});

test('shell_109_while_the_system_reduces_motion_a_row_goes_at_once', () => {
  draw(<Rows />);
  reduceMotion();

  act(() => list.moves.goes('Ada', list.take('Ada')));

  expect([motionOf('Ada'), motionOf('Mia')]).toEqual([null, '']);
});

test('shell_109_a_row_that_is_to_stay_after_all_stays_and_one_that_comes_goes_on_coming', () => {
  draw(<Rows />);
  act(() => {
    list.moves.goes('Ada', list.take('Ada'));
    list.moves.comes('Mia');
  });

  act(() => {
    list.moves.stays('Ada');
    list.moves.stays('Mia');
  });

  expect([motionOf('Ada'), motionOf('Mia')]).toEqual(['', 'motion-row-in']);
  moveClock(400);
  expect([motionOf('Ada'), motionOf('Mia')]).toEqual(['', '']);
});

test('shell_109_once_the_list_has_gone_no_row_of_it_goes', () => {
  const { redraw } = draw(<Rows />);
  const gone = vi.fn();
  act(() => list.moves.goes('Ada', gone));

  redraw(<p>Nothing</p>);
  moveClock(400);

  expect(gone).not.toHaveBeenCalled();
});

test('shell_110_a_persons_picture_shows_once_the_window_holds_it_and_the_initials_until_then_and_where_there_is_none', async () => {
  vi.useRealTimers();
  const shell = shellTakingLines();
  shell.answer('picture', () => pictureBytes('Ada'));
  draw(
    <HeldPictures>
      <p title="with">
        <PersonPicture name="Ada King" avatar_url={AVATAR_PATH} />
      </p>
      <p title="without">
        <PersonPicture name="Mia Member" avatar_url={undefined} />
      </p>
    </HeldPictures>,
  );
  const [withOne, without] = ['with', 'without'].map((title) => screen.getByTitle(title));

  expect([withOne?.textContent, without?.textContent]).toEqual(['AK', 'MM']);
  expect(withOne?.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
  await waitFor(() => expect(pictureShownIn(withOne)).toMatch(/^blob:/));
  expect(pictureShownIn(without)).toBeUndefined();
});
