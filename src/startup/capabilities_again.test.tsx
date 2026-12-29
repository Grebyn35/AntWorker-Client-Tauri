import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, useRef } from 'react';
import { expect, test } from 'vitest';
import { shellTakingLines } from '../../tests/window/shell';
import { emailOff, Next, read, signedIn, startedOn } from '../../tests/window/start';
import { useReadCapabilitiesAgain } from './index';

/** Asks for a read of the capabilities again at each press, and gives `hears` the number of each ask whose read ended. */
function Asking({ hears }: { readonly hears: (ask: number) => void }) {
  const readAgain = useReadCapabilitiesAgain();
  const asks = useRef(0);
  const ask = () => {
    asks.current += 1;
    const number = asks.current;
    readAgain(() => hears(number));
  };
  return (
    <button type="button" onClick={ask}>
      Ask
    </button>
  );
}

test('startup_029_an_ask_with_a_function_hears_once_of_the_end_of_the_first_read_that_begins_after_it', async () => {
  const heard: number[] = [];
  const next = (
    <>
      <Next />
      <Asking hears={(ask) => heard.push(ask)} />
    </>
  );
  const { shell } = startedOn(shellTakingLines(), [read(), { kind: 'waits' }], [signedIn], next);
  const ask = await screen.findByRole('button', { name: 'Ask' });
  const reads = () => shell.requestsOf('GET /v1/capabilities').length;

  await userEvent.click(ask);
  await userEvent.click(ask);
  await userEvent.click(ask);
  expect(reads()).toBe(2);
  expect(heard).toEqual([]);

  // The first read fails, which ends it all the same, and the one that the two later asks wait for begins.
  await act(async () => shell.answerWaiting('GET /v1/capabilities', { kind: 'no_answer' }));
  expect(heard).toEqual([1]);
  await waitFor(() => expect(reads()).toBe(3));
  expect(screen.getByText('Email is on')).toBeDefined();
  await act(async () => shell.answerWaiting('GET /v1/capabilities', read(emailOff)));

  expect(heard).toEqual([1, 2, 3]);
  expect(screen.getByText('Email is off')).toBeDefined();
});
