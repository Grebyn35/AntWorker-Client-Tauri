import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { moveClock } from '../../tests/window/clock';
import { aFrameDrawn, closedFading, focusComesBackTo, tabTo } from '../../tests/window/controls';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  ADAM,
  acmeAs,
  actionsButtonOf,
  CHANGE,
  choose,
  field,
  MEMBER,
  MEMBERS,
  MIA,
  managed,
  memberFrame,
  memberRead,
  membersRead,
  namesNow,
  namesShown,
  roleButtonOf,
  rowOf,
  sends,
  ZOE,
} from '../../tests/window/members';
import { goesWhileItsMenuFades } from '../../tests/window/row_menus';
import { reduceMotion } from '../../tests/window/system';
import { workspaceRead, workspaceUpdated } from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { ACME } from '../../tests/window/workspaces';

test('members_020_where_a_menu_goes_and_its_row_stays_the_focus_of_its_button_goes_to_the_search_field', async () => {
  for (const [button, acme] of [
    [roleButtonOf, acmeAs('admin')],
    [actionsButtonOf, acmeAs('admin')],
    [roleButtonOf, acmeAs('owner', 'members.update')],
  ] as const) {
    const shell = await managed([MIA, ADAM]);
    await userEvent.click(field());
    await tabTo(button(ADAM) as HTMLElement);
    shell.replies(BY_ID, workspaceRead(acme));

    await sends(shell, workspaceUpdated(ACME.id));

    expect(button(ADAM)).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(field()));
    undrawAndRemoveStandInShell();
  }
});

test('members_020_an_open_menu_that_goes_gives_the_search_field_the_focus_with_its_row_or_without_it', async () => {
  for (const [button, goes] of [
    [actionsButtonOf, 'menu'],
    [roleButtonOf, 'menu'],
    [actionsButtonOf, 'row'],
    [roleButtonOf, 'row'],
  ] as const) {
    const shell = await managed([MIA, ADAM]);
    await userEvent.click(button(ADAM) as HTMLElement);
    await screen.findByRole('menu');
    shell.replies(BY_ID, workspaceRead(acmeAs('admin')));

    await sends(shell, goes === 'row' ? memberFrame('member.left', ADAM) : workspaceUpdated(ACME.id));

    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(field()));
    undrawAndRemoveStandInShell();
  }
});

test('members_020_the_row_of_an_open_menu_that_stays_keeps_the_focus_as_the_other_goes', async () => {
  for (const [down, stays, acme, asked] of [
    ['{ArrowDown}', 'Remove from workspace', acmeAs('admin'), 'Remove Mia Member from Acme?'],
    [
      '{ArrowDown}{ArrowUp}',
      'Make owner',
      acmeAs('owner', 'members.remove'),
      'Make Mia Member the owner of Acme?',
    ],
  ] as const) {
    const shell = await managed([MIA, ADAM]);
    await userEvent.click(field());
    await tabTo(actionsButtonOf(MIA) as HTMLElement);
    await userEvent.keyboard('{Enter}');
    await screen.findByRole('menu');
    await userEvent.keyboard(down);
    const row = screen.getByRole('menuitem', { name: stays });
    expect(document.activeElement).toBe(row);
    shell.replies(BY_ID, workspaceRead(acme));

    await sends(shell, workspaceUpdated(ACME.id));

    expect(screen.getAllByRole('menuitem')).toEqual([row]);
    expect(document.activeElement).toBe(row);
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByRole('alertdialog', { name: asked })).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('members_020_the_focus_of_a_menus_button_goes_to_the_search_field_as_its_row_goes_and_stays_there', async () => {
  for (const button of [roleButtonOf, actionsButtonOf]) {
    for (const first of [[MIA, ADAM], [ADAM]]) {
      const shell = await managed(first);
      await userEvent.click(field());
      await tabTo(button(ADAM) as HTMLElement);
      vi.useFakeTimers();

      await sends(shell, memberFrame('member.removed', ADAM));

      // Its menus go as the row begins to.
      expect(rowOf(ADAM)?.className).toContain('motion-row-out');
      expect([roleButtonOf(ADAM), actionsButtonOf(ADAM)]).toEqual([null, null]);
      moveClock(400);
      // And whatever comes once the row has gone.
      moveClock(1_000);
      expect(screen.queryByText('Adam Admin')).toBeNull();
      expect(document.activeElement).toBe(field());
      vi.useRealTimers();
      undrawAndRemoveStandInShell();
    }
  }
});

test('members_020_the_focus_of_another_rows_button_stays_as_a_row_goes', async () => {
  const shell = await managed([MIA, ADAM]);
  reduceMotion();
  await userEvent.click(field());
  await tabTo(actionsButtonOf(MIA) as HTMLElement);

  await sends(shell, memberFrame('member.removed', ADAM));

  expect(namesNow()).toEqual(['Mia Member']);
  await aFrameDrawn();
  expect(document.activeElement).toBe(actionsButtonOf(MIA));
});

test('members_021_the_focus_goes_to_the_search_field_where_the_role_that_a_key_chose_takes_the_row', async () => {
  const shell = await managed([MIA, ADAM], acmeAs('owner'), membersRead(ADAM));
  reduceMotion();
  await choose('Admin');
  await namesShown(1);
  shell.replies(MEMBER, memberRead(ADAM));
  shell.replies(CHANGE, { kind: 'waits' });
  await userEvent.click(field());
  await tabTo(roleButtonOf(ADAM) as HTMLElement);
  await userEvent.keyboard('{Enter}');
  await screen.findByRole('menu');
  await userEvent.keyboard('{ArrowDown} ');
  await waitFor(() => expect(shell.requestsOf(CHANGE)).toHaveLength(1));
  await focusComesBackTo(() => roleButtonOf(ADAM) as HTMLElement);

  await act(async () => shell.answerWaiting(CHANGE, memberRead(ADAM, { role: 'member' })));

  await screen.findByText('Nothing matches this filter');
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('members_024_backing_out_by_a_key_gives_the_focus_back_to_the_button_that_tab_reached', async () => {
  for (const [words, down] of [
    ['Remove Adam Admin from Acme?', '{ArrowDown}'],
    ['Make Adam Admin the owner of Acme?', ''],
  ] as const) {
    for (const key of ['{Escape}', '{Enter}']) {
      await managed([MIA, ADAM]);
      await userEvent.click(field());
      await tabTo(actionsButtonOf(ADAM) as HTMLElement);
      await userEvent.keyboard('{Enter}');
      await screen.findByRole('menu');
      await userEvent.keyboard(`${down}{Enter}`);
      await screen.findByRole('alertdialog', { name: words });
      await waitFor(() => expect(document.activeElement?.textContent).toBe('Cancel'));

      await userEvent.keyboard(key);

      await focusComesBackTo(() => actionsButtonOf(ADAM) as HTMLElement);
      await aFrameDrawn();
      expect(document.activeElement).toBe(actionsButtonOf(ADAM));
      undrawAndRemoveStandInShell();
    }
  }
});

test('members_026_a_question_that_goes_while_its_menu_still_fades_gives_the_focus_back_to_the_button_that_stays', async () => {
  for (const [words, gone] of [
    ['Make owner', 'workspace.transfer'],
    ['Remove from workspace', 'members.remove'],
  ] as const) {
    const shell = await managed([MIA, ADAM]);
    shell.replies(BY_ID, workspaceRead(acmeAs('owner', gone)));

    await goesWhileItsMenuFades(actionsButtonOf(ADAM), words, () => sends(shell, workspaceUpdated(ACME.id)));

    await waitFor(() => expect(document.activeElement).toBe(actionsButtonOf(ADAM)));
    await aFrameDrawn();
    expect(document.activeElement).toBe(actionsButtonOf(ADAM));
    undrawAndRemoveStandInShell();
  }
});

test('components_048_the_focus_that_the_person_gives_another_control_while_the_menu_still_fades_stays_there', async () => {
  await managed([MIA, ADAM]);
  await userEvent.click(actionsButtonOf(ADAM) as HTMLElement);
  await screen.findByRole('menu');
  const theMenuLeaves = await closedFading(() => userEvent.keyboard('{Escape}'));
  await userEvent.click(field());
  expect(document.activeElement).toBe(field());

  await theMenuLeaves();

  await aFrameDrawn();
  await aFrameDrawn();
  expect(document.activeElement).toBe(field());
});

test('members_020_a_row_that_comes_has_its_menus_as_it_moves_in', async () => {
  const shell = await managed([MIA]);
  shell.replies(MEMBER, memberRead(ZOE));
  await userEvent.click(field());

  await sends(shell, memberFrame('member.joined', ZOE));

  expect(rowOf(ZOE)?.className).toContain('motion-row-in');
  expect([roleButtonOf(ZOE), actionsButtonOf(ZOE)]).not.toContain(null);
});

test('members_017_the_menus_go_with_the_row_of_a_member_whose_id_the_answer_gives_in_capitals', async () => {
  const shell = await managed([{ ...MIA, user_id: MIA.user_id.toUpperCase() }, ADAM]);

  await sends(shell, memberFrame('member.removed', MIA));

  expect(rowOf(MIA)?.className).toContain('motion-row-out');
  expect([roleButtonOf(MIA), actionsButtonOf(MIA)]).toEqual([null, null]);
  expect([roleButtonOf(ADAM), actionsButtonOf(ADAM)]).not.toContain(null);
});

test('shell_161_the_focus_of_a_menus_button_goes_to_the_search_field_and_not_to_the_note_that_takes_the_rows_place', async () => {
  for (const button of [roleButtonOf, actionsButtonOf]) {
    const shell = await managed([MIA, ADAM], acmeAs('owner'), { kind: 'waits' });
    await choose('Admin');
    await userEvent.click(field());
    await tabTo(button(ADAM) as HTMLElement);

    await act(async () => shell.answerWaiting(MEMBERS, INTERNAL_ERROR));

    await screen.findByRole('button', { name: 'Try again' });
    expect(document.activeElement).toBe(field());
    undrawAndRemoveStandInShell();
  }
});
