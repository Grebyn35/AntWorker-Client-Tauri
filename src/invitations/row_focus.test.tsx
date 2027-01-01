import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { moveClock } from '../../tests/window/clock';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  acmeAs,
  acmeWithout,
  actionsButtonOf,
  emailsNow,
  field,
  INVITEE,
  invitationFrame,
  invitationsOf,
  roleButtonOf,
  rowOf,
  ZOE,
} from '../../tests/window/invitations';
import { reduceMotion } from '../../tests/window/system';
import { sends } from '../../tests/window/table';
import { workspaceRead, workspaceUpdated } from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { ACME } from '../../tests/window/workspaces';

test('shell_161_the_focus_of_a_row_or_of_a_cell_goes_to_the_search_field_as_the_last_row_goes', async () => {
  for (const held of [() => rowOf(ZOE), () => within(rowOf(ZOE)).getAllByRole('gridcell')[0]]) {
    const shell = await invitationsOf([ZOE]);
    reduceMotion();
    act(() => held()?.focus());
    expect(document.activeElement).toBe(held());

    await sends(shell, invitationFrame('invitation.cancelled', ZOE));

    await screen.findByText('No invitations waiting');
    await waitFor(() => expect(document.activeElement).toBe(field()));
    undrawAndRemoveStandInShell();
  }
});

test('invitations_011_the_focus_of_a_menus_button_goes_to_the_search_field_as_the_last_row_goes', async () => {
  const shell = await invitationsOf([ZOE]);
  reduceMotion();
  act(() => actionsButtonOf(ZOE)?.focus());

  await sends(shell, invitationFrame('invitation.cancelled', ZOE));

  await screen.findByText('No invitations waiting');
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('invitations_014_where_a_menu_goes_and_its_row_stays_the_focus_of_its_button_goes_to_the_search_field', async () => {
  for (const [button, acme] of [
    [roleButtonOf, acmeAs('admin')],
    [actionsButtonOf, acmeAs('admin')],
    [roleButtonOf, acmeWithout('invitations.update')],
  ] as const) {
    const shell = await invitationsOf([INVITEE]);
    act(() => button(INVITEE)?.focus());
    expect(document.activeElement).toBe(button(INVITEE));
    shell.replies(BY_ID, workspaceRead(acme));

    await sends(shell, workspaceUpdated(ACME.id));

    expect(button(INVITEE)).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(field()));
    undrawAndRemoveStandInShell();
  }
});

test('invitations_011_the_focus_of_a_menus_button_goes_to_a_cell_of_the_table_where_a_row_is_left', async () => {
  const shell = await invitationsOf([ZOE, INVITEE]);
  act(() => actionsButtonOf(ZOE)?.focus());
  vi.useFakeTimers();

  await sends(shell, invitationFrame('invitation.cancelled', ZOE));
  moveClock(400);
  // And whatever comes once the row has gone.
  moveClock(1_000);

  expect(emailsNow()).toEqual(['invitee@example.com']);
  expect(rowOf(INVITEE).contains(document.activeElement)).toBe(true);
});

test('invitations_011_a_menu_that_is_open_as_its_row_goes_gives_the_search_field_the_focus', async () => {
  const shell = await invitationsOf([ZOE, INVITEE]);
  reduceMotion();
  await userEvent.click(roleButtonOf(ZOE) as HTMLElement);
  await screen.findByRole('menu');

  await sends(shell, invitationFrame('invitation.cancelled', ZOE));

  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(field()));
});
