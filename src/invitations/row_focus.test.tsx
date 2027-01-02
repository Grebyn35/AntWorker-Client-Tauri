import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { moveClock } from '../../tests/window/clock';
import { aFrameDrawn, focusComesBackTo, tabTo } from '../../tests/window/controls';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  acmeAs,
  acmeWithout,
  actionsButtonOf,
  CANCEL,
  emailsNow,
  field,
  INVITEE,
  invitationFrame,
  invitationsOf,
  roleButtonOf,
  rowOf,
  ZOE,
} from '../../tests/window/invitations';
import { goesWhileItsMenuFades } from '../../tests/window/row_menus';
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

test('invitations_018_a_confirmation_that_goes_while_its_menu_still_fades_gives_the_focus_back_to_the_button_that_stays', async () => {
  const shell = await invitationsOf([ZOE, INVITEE]);
  shell.replies(BY_ID, workspaceRead(acmeWithout('invitations.cancel')));

  await goesWhileItsMenuFades(actionsButtonOf(INVITEE), 'Cancel invitation', () =>
    sends(shell, workspaceUpdated(ACME.id)),
  );

  await waitFor(() => expect(document.activeElement).toBe(actionsButtonOf(INVITEE)));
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

test('invitations_014_the_search_field_that_took_the_focus_of_a_menus_button_keeps_it_as_a_row_goes', async () => {
  for (const goes of [ZOE, INVITEE]) {
    const shell = await invitationsOf([ZOE, INVITEE]);
    await userEvent.click(field());
    await tabTo(actionsButtonOf(INVITEE) as HTMLElement);
    shell.replies(BY_ID, workspaceRead(acmeAs('admin')));
    await sends(shell, workspaceUpdated(ACME.id));
    await waitFor(() => expect(document.activeElement).toBe(field()));
    vi.useFakeTimers();

    await sends(shell, invitationFrame('invitation.cancelled', goes));
    moveClock(400);
    // And whatever comes once the row has gone.
    moveClock(1_000);

    expect(emailsNow()).toHaveLength(1);
    expect(document.activeElement).toBe(field());
    vi.useRealTimers();
    undrawAndRemoveStandInShell();
  }
});

test('invitations_018_backing_out_gives_the_focus_back_to_the_button_that_tab_reached', async () => {
  // The confirmation's `Keep invitation` has the focus as it opens.
  for (const key of ['{Escape}', '{Enter}']) {
    const shell = await invitationsOf([ZOE, INVITEE]);
    await userEvent.click(field());
    await tabTo(actionsButtonOf(INVITEE) as HTMLElement);
    await userEvent.keyboard('{Enter}');
    await screen.findByRole('menu');
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await screen.findByRole('alertdialog', { name: 'Cancel the invitation to invitee@example.com?' });
    await waitFor(() => expect(document.activeElement?.textContent).toBe('Keep invitation'));

    await userEvent.keyboard(key);

    await focusComesBackTo(() => actionsButtonOf(INVITEE) as HTMLElement);
    await aFrameDrawn();
    expect(document.activeElement).toBe(actionsButtonOf(INVITEE));
    expect(shell.requestsOf(CANCEL)).toEqual([]);
    undrawAndRemoveStandInShell();
  }
});

test('invitations_014_where_an_open_menu_goes_and_its_row_stays_the_search_field_takes_the_focus', async () => {
  const shell = await invitationsOf([INVITEE]);
  await userEvent.click(actionsButtonOf(INVITEE) as HTMLElement);
  await screen.findByRole('menu');
  shell.replies(BY_ID, workspaceRead(acmeAs('admin')));

  await sends(shell, workspaceUpdated(ACME.id));

  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  expect(rowOf(INVITEE)).toBeDefined();
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('shell_161_where_another_row_is_left_the_focus_of_a_row_goes_to_it_and_that_of_a_button_to_the_search_field', async () => {
  for (const [held, goes] of [
    [() => rowOf(ZOE), () => rowOf(INVITEE)],
    [() => actionsButtonOf(ZOE), field],
  ] as const) {
    const shell = await invitationsOf([ZOE, INVITEE]);
    act(() => held()?.focus());
    expect(document.activeElement).toBe(held());
    vi.useFakeTimers();

    await sends(shell, invitationFrame('invitation.cancelled', ZOE));
    moveClock(400);
    // And whatever comes once the row has gone.
    moveClock(1_000);

    expect(emailsNow()).toEqual(['invitee@example.com']);
    expect(document.activeElement).toBe(goes());
    vi.useRealTimers();
    undrawAndRemoveStandInShell();
  }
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
