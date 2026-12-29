import { screen } from '@testing-library/dom';
import { act } from 'react';
import { expect, test } from 'vitest';
import { settled } from '../../tests/window/draw';
import { toastOf } from '../../tests/window/page';
import { CONFIRM_CHANGE, EMAIL_CHANGED } from '../../tests/window/profile';
import { addressChanged, changeSent } from '../../tests/window/profile_window';
import { reduceMotion } from '../../tests/window/system';

test('profile_022_the_toast_of_the_new_address_goes_as_the_session_ends', async () => {
  const shell = await addressChanged();
  reduceMotion();
  expect(toastOf('Email address changed')).toBeDefined();

  await act(() => shell.send('session_ended', null));

  await screen.findByRole('heading', { name: 'Sign in' });
  expect(screen.queryByText('Email address changed')).toBeNull();
});

test('profile_022_the_session_that_the_window_holds_is_the_one_of_the_answer_and_not_one_that_it_read_again', async () => {
  await addressChanged({ kind: 'waits' });

  expect(screen.queryByRole('heading', { name: 'Verify your email' })).toBeNull();
});

test('profile_022_an_answer_that_comes_once_the_session_has_ended_leaves_sign_in_with_no_toast_that_names_the_address', async () => {
  const shell = await changeSent({ kind: 'waits' });
  reduceMotion();
  await act(() => shell.send('session_ended', null));
  await screen.findByRole('heading', { name: 'Sign in' });

  await act(async () => shell.answerWaiting(CONFIRM_CHANGE, EMAIL_CHANGED));
  await settled();

  expect(screen.getByRole('heading', { name: 'Sign in' })).toBeDefined();
  expect(screen.queryByText('Email address changed')).toBeNull();
});
