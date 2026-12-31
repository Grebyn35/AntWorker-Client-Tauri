import { screen, waitFor, within } from '@testing-library/dom';
import { expect, test } from 'vitest';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  addressTyped,
  button,
  dialog,
  emailTurnedOff,
  NO_EMAIL,
  nameField,
  profileShown,
  section,
  versionOf,
  WITH_BOTH,
} from '../../tests/window/profile';
import { capabilitiesReadAgain } from '../../tests/window/start';

const WHERE_CODES_GO = 'Where codes and notices about your account are sent, and what you sign in with.';

test('profile_018_while_the_deployment_sends_email_the_section_shows_the_address_with_change', async () => {
  await profileShown([versionOf(1, { email: 'olivia@example.com' })]);

  expect(within(section('Email')).getByText(WHERE_CODES_GO)).toBeDefined();
  expect(within(section('Email')).getByText('olivia@example.com')).toBeDefined();
  expect(within(section('Email')).getByRole('button', { name: 'Change' })).toBeDefined();
});

test('profile_018_where_it_sends_none_the_section_says_why_the_address_cant_be_changed', async () => {
  await profileShown([versionOf(1, { email: 'olivia@example.com' })], NO_EMAIL);

  expect(within(section('Email')).getByText('olivia@example.com')).toBeDefined();
  expect(
    within(section('Email')).getByText(
      "It can't be changed here. A new address is confirmed by a code sent to it, and this deployment sends no email.",
    ),
  ).toBeDefined();
  expect(within(section('Email')).queryByText(WHERE_CODES_GO)).toBeNull();
  expect(within(section('Email')).queryByRole('button')).toBeNull();
});

test('profile_018_where_it_comes_to_send_none_the_focus_of_change_alone_goes_to_the_name', async () => {
  for (const [held, goesTo] of [
    ['Change', nameField],
    ['Upload photo', () => button('Upload photo')],
  ] as const) {
    const shell = await profileShown(undefined, WITH_BOTH, NO_EMAIL);
    button(held).focus();

    await emailTurnedOff(shell);

    expect(screen.queryByRole('button', { name: 'Change' })).toBeNull();
    expect(document.activeElement).toBe(goesTo());
    undrawAndRemoveStandInShell();
  }
});

test('profile_018_where_it_comes_to_send_none_the_dialog_goes_and_doesnt_come_back', async () => {
  const shell = await profileShown(undefined, WITH_BOTH, NO_EMAIL, WITH_BOTH);
  await addressTyped();
  expect(dialog()).toBeDefined();

  await emailTurnedOff(shell);

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(nameField()));
  await capabilitiesReadAgain(shell);
  expect(button('Change')).toBeDefined();
  expect(screen.queryByRole('dialog')).toBeNull();
});
