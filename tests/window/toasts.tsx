// The region of the toasts as a screen draws it where it draws each toast itself, through
// `Toast.Provider`'s children, with the parts of a toast that the components give, and the toast of a failure of
// each kind, as a test of a page waits for it.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect } from 'vitest';
import { Toast } from '../../src/components';
import { aFrameDrawn } from './controls';
import { settled } from './draw';
import { toastOf } from './page';
import type { Reply } from './shell';
import { NOTHING_CHANGED } from './sign_in';

/**
 * The region of the toasts, which draws each toast as a screen does through `Toast.Provider`'s
 * children: its title and its line in `Toast.Content`, and `Toast.CloseButton`.
 */
export function screenDrawnToasts() {
  return (
    <Toast.Provider>
      {({ toast }) => (
        <Toast toast={toast}>
          <Toast.Content>
            <Toast.Title>{toast.content.title}</Toast.Title>
            <Toast.Description>{toast.content.description}</Toast.Description>
          </Toast.Content>
          <Toast.CloseButton />
        </Toast>
      )}
    </Toast.Provider>
  );
}

/** What the toast of a failure of each kind says, whose title names what was tried where it is `null` here (SHELL-059, SHELL-060). */
const TOASTS = {
  refusal: { title: null, line: NOTHING_CHANGED },
  undocumented: { title: null, line: 'Nothing was changed. Try again.' },
  no_answer: {
    title: 'No connection',
    line: 'Nothing was changed. Check your connection, then try again.',
  },
} as const;

/**
 * Waits until the toast of `failure` shows, of a request of a control whose failure has the title `title`,
 * and closes it, or fails where one shows after a failure that an area answered. The focus is back where it was
 * before the press of `Close` then: React Aria gives it back in the frame after the toast has left, before which a
 * key of the test's would reach no dialog.
 */
export async function expectToastOf(failure: Reply, title: string): Promise<void> {
  if (failure.kind === 'answered') {
    await settled();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    return;
  }
  const said = TOASTS[failure.kind as keyof typeof TOASTS];
  const toast = await waitFor(() => toastOf(said.title ?? title));
  expect(within(toast).getByText(said.line)).toBeDefined();
  await userEvent.click(within(toast).getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  await aFrameDrawn();
}
