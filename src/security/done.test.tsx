import { screen, waitFor } from '@testing-library/dom';
import { expect, test } from 'vitest';
import { moveClock, personWithClock } from '../../tests/window/clock';
import {
  devicesShown,
  IMAC,
  SIGN_OUT_ONE,
  SIGN_OUT_OTHERS,
  sessionsRead,
  THIS,
} from '../../tests/window/devices';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { toastOf } from '../../tests/window/page';
import { ADDED } from '../../tests/window/passwords';
import { pagesOn } from '../../tests/window/providers';
import {
  ADD_PASSWORD,
  BY_BOTH,
  BY_GITHUB,
  BY_PASSWORD,
  button,
  CHANGE_PASSWORD,
  CHANGED,
  CODES_READ,
  CONFIRM_SETUP,
  CONNECT,
  factorsRead,
  NEW_CODES,
  NO_APP,
  NOTHING,
  REMOVE_APP,
  REMOVE_WAY,
  SETUP_READ,
  START_SETUP,
  securityShown,
  WITH_APP,
  waysRead,
} from '../../tests/window/security';
import type { StandInShell } from '../../tests/window/shell';

/** Presses each of the buttons `names` in turn, each once it shows, has `then` go on where it is given, and fails unless the toast `title` then shows, and leaves by itself. */
async function expectToastToLeave(
  names: readonly string[],
  title: string,
  then?: () => Promise<void>,
): Promise<void> {
  const person = personWithClock();
  for (const name of names) {
    await person.click(await waitFor(() => button(name)));
  }
  await then?.();
  await waitFor(() => expect(toastOf(title)).toBeDefined());

  moveClock(5_000);

  expect(screen.queryByText(title)).toBeNull();
  undrawAndRemoveStandInShell();
}

test('security_015_the_toast_of_each_thing_that_was_done_on_the_page_security_leaves_by_itself', async () => {
  const save = 'I have saved them';
  for (const [ways, factors, replies, names, title] of [
    [BY_BOTH, NO_APP, [[REMOVE_WAY, NOTHING]], ['Remove password', 'Remove password'], 'Password removed'],
    [BY_BOTH, NO_APP, [[REMOVE_WAY, NOTHING]], ['Disconnect GitHub', 'Disconnect'], 'GitHub disconnected'],
    [
      BY_PASSWORD,
      NO_APP,
      [[CHANGE_PASSWORD, CHANGED]],
      ['Change password', 'Change password'],
      'Password changed',
    ],
    [BY_GITHUB, NO_APP, [[ADD_PASSWORD, ADDED]], ['Add password', 'Add password'], 'Password added'],
    [
      BY_PASSWORD,
      NO_APP,
      [
        [START_SETUP, SETUP_READ],
        [CONFIRM_SETUP, CODES_READ],
      ],
      ['Set up', 'Turn on', save],
      'Two-step verification is on',
    ],
    [
      BY_PASSWORD,
      WITH_APP,
      [
        [START_SETUP, SETUP_READ],
        [CONFIRM_SETUP, CODES_READ],
      ],
      ['Replace authenticator app', 'Replace app', save],
      'Authenticator app replaced',
    ],
    [
      BY_PASSWORD,
      WITH_APP,
      [[NEW_CODES, CODES_READ]],
      ['New recovery codes', 'Get new codes', save],
      'Recovery codes replaced',
    ],
    [
      BY_PASSWORD,
      WITH_APP,
      [[REMOVE_APP, NOTHING]],
      ['Remove authenticator app', 'Remove app'],
      'Two-step verification is off',
    ],
  ] as const) {
    const shell = await securityShown({ ways: [waysRead(ways)], factors: [factorsRead(factors)] });
    for (const [operation, reply] of replies) {
      (shell as StandInShell).replies(operation, reply);
    }

    await expectToastToLeave(names, title);
  }
});

test('security_010_the_toast_of_a_provider_that_was_connected_leaves_by_itself', async () => {
  const shell = await securityShown();
  const pages = pagesOn(shell);
  shell.replies(CONNECT, waysRead(BY_BOTH));

  await expectToastToLeave(['Connect GitHub'], 'GitHub connected', () => pages.came());
});

test('security_041_the_toasts_of_the_devices_that_were_signed_out_leave_by_themselves', async () => {
  for (const [operation, names, title] of [
    [SIGN_OUT_ONE, ['Sign out Office iMac', 'Sign out'], 'Office iMac signed out'],
    [SIGN_OUT_OTHERS, ['Sign out everywhere else', 'Sign out everywhere else'], 'Signed out everywhere else'],
  ] as const) {
    const shell = await devicesShown(sessionsRead(THIS, IMAC));
    shell.replies(operation, NOTHING);

    await expectToastToLeave(names, title);
  }
});
