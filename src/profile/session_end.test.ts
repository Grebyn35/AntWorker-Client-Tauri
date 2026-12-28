import { screen } from '@testing-library/dom';
import { act } from 'react';
import { expect, test } from 'vitest';
import { toastOf } from '../../tests/window/page';
import { addressChanged } from '../../tests/window/profile_window';
import { reduceMotion } from '../../tests/window/system';

test('profile_022_the_toast_of_the_new_address_goes_as_the_session_ends', async () => {
  const shell = await addressChanged();
  reduceMotion();
  expect(toastOf('Email address changed')).toBeDefined();

  await act(() => shell.send('session_ended', null));

  await screen.findByRole('heading', { name: 'Sign in' });
  expect(screen.queryByText('Email address changed')).toBeNull();
});
