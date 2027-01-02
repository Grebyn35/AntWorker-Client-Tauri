import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { moveClock } from '../../tests/window/clock';
import {
  acmeAs,
  actionsButtonOf,
  askedOf,
  CHANGE,
  emailsNow,
  emailsShown,
  INVITATION,
  INVITATIONS,
  INVITE,
  INVITEE,
  invitationFrame,
  invitationRead,
  invitationsOf,
  inviting,
  NO_SUCH,
  pageOf,
  roleButtonOf,
  rowOf,
  SAM,
  SEND_AGAIN,
  searchFor,
  tabDrawn,
  ZOE,
} from '../../tests/window/invitations';
import { MIA, memberFrame } from '../../tests/window/members';
import { choosesIn } from '../../tests/window/row_menus';
import { opened } from '../../tests/window/start';
import { reduceMotion } from '../../tests/window/system';
import { sends, wordsIn } from '../../tests/window/table';
import { ACME, SIDE_PROJECT } from '../../tests/window/workspaces';

test('invitations_010_one_that_is_created_is_read_and_its_row_comes_by_when_it_was_created', async () => {
  const shell = await invitationsOf([ZOE, SAM]);
  shell.replies(INVITATION, invitationRead(INVITEE));

  await sends(shell, invitationFrame('invitation.created', INVITEE));

  expect(await emailsShown(3)).toEqual(['zoe@example.com', 'invitee@example.com', 'sam@example.com']);
  expect(rowOf(INVITEE).className).toContain('motion-row-in');
  expect(shell.requestsOf(INVITATION)).toEqual([askedOf(INVITATION, INVITEE)]);
});

test('invitations_010_one_that_changed_is_read_again_where_a_row_shows_it_and_goes_where_there_is_none_of_it', async () => {
  const shell = await invitationsOf([ZOE]);
  reduceMotion();
  shell.replies(INVITATION, invitationRead(ZOE, { role: 'admin' }), NO_SUCH);

  await sends(shell, invitationFrame('invitation.updated', INVITEE));
  expect(shell.requestsOf(INVITATION)).toEqual([]);
  await sends(shell, invitationFrame('invitation.updated', ZOE));
  expect(wordsIn('Invitations')[0]?.[1]).toBe('Admin');
  // And fades in, as what changes in place does.
  expect(within(rowOf(ZOE)).getByText('Admin').className).toBe('motion-fade-in');
  await sends(shell, invitationFrame('invitation.updated', ZOE));

  expect(await screen.findByText('No invitations waiting')).toBeDefined();
});

test('invitations_010_the_words_of_a_role_that_changed_fade_in_where_the_row_has_no_menu_of_it', async () => {
  const shell = await tabDrawn({ role: 'admin' }, pageOf(null, ZOE));
  await emailsShown(1);
  expect(within(rowOf(ZOE)).getByText('Member').className).toBe('');
  shell.replies(INVITATION, invitationRead(ZOE, { role: 'admin' }), invitationRead(ZOE));

  await sends(shell, invitationFrame('invitation.updated', ZOE));

  const first = within(rowOf(ZOE)).getByText('Admin');
  expect(first.className).toBe('motion-fade-in');
  await sends(shell, invitationFrame('invitation.updated', ZOE));
  // An element of its own, whose fade starts anew.
  const second = within(rowOf(ZOE)).getByText('Member');
  expect([second.className, second === first]).toEqual(['motion-fade-in', false]);
});

test('invitations_011_the_row_of_one_that_was_cancelled_or_declined_fades_and_goes_with_no_read', async () => {
  const shell = await invitationsOf([ZOE, INVITEE, SAM]);
  vi.useFakeTimers();

  await sends(
    shell,
    invitationFrame('invitation.cancelled', ZOE),
    invitationFrame('invitation.declined', INVITEE),
  );

  expect(
    [rowOf(ZOE).className, rowOf(INVITEE).className].every((row) => row.includes('motion-row-out')),
  ).toBe(true);
  moveClock(400);
  expect(emailsNow()).toEqual(['sam@example.com']);
  expect(shell.requestsOf(INVITATION)).toEqual([]);
});

test('invitations_012_as_someone_joins_and_where_the_replay_was_cut_short_the_first_page_is_read_again', async () => {
  const shell = await invitationsOf([ZOE, INVITEE], pageOf(null, INVITEE));
  // The count's reads answer the same operation.
  const reads = (): number => shell.requestsOf(INVITATIONS).length;

  await sends(shell, opened(false));
  expect(reads()).toBe(2);
  await sends(shell, memberFrame('member.joined', MIA));
  expect(await emailsShown(1)).toEqual(['invitee@example.com']);
  expect(reads()).toBe(4);
  shell.replies(INVITATIONS, pageOf(null, SAM));
  await sends(shell, opened(true));

  expect(await emailsShown(1)).toEqual(['sam@example.com']);
});

test('invitations_010_while_a_search_holds_one_that_is_created_has_the_first_page_read_again_with_it', async () => {
  const shell = await invitationsOf([ZOE], pageOf(null, ZOE));
  await searchFor('example');
  await waitFor(() => expect(shell.requestsOf(INVITATIONS)).toHaveLength(3));

  await sends(shell, invitationFrame('invitation.created', INVITEE));

  expect(shell.requestsOf(INVITATION)).toEqual([]);
  expect(shell.requestsOf(INVITATIONS).slice(3)).toContainEqual(
    expect.objectContaining({ query: { limit: 50, search: 'example' } }),
  );
});

test('invitations_013_a_frame_of_another_workspace_changes_nothing_and_ids_are_the_same_whatever_the_case', async () => {
  const shell = await invitationsOf([ZOE]);
  reduceMotion();
  const sent = shell.sent.length;

  await sends(
    shell,
    invitationFrame('invitation.created', INVITEE, SIDE_PROJECT.id),
    invitationFrame('invitation.cancelled', ZOE, SIDE_PROJECT.id),
    memberFrame('member.joined', MIA, SIDE_PROJECT.id),
  );
  expect([emailsNow(), shell.sent.length]).toEqual([['zoe@example.com'], sent]);
  const inCapitals = { id: ZOE.id.toUpperCase(), workspace_id: ZOE.workspace_id.toUpperCase() };
  shell.replies(INVITATION, invitationRead(ZOE, { role: 'admin' }));
  await sends(shell, invitationFrame('invitation.updated', inCapitals));
  expect(wordsIn('Invitations')[0]?.[1]).toBe('Admin');
  await sends(shell, invitationFrame('invitation.cancelled', inCapitals));

  expect(await screen.findByText('No invitations waiting')).toBeDefined();
});

test('invitations_013_each_answer_names_an_invitation_whose_id_was_read_in_capitals', async () => {
  const inCapitals = { ...ZOE, id: ZOE.id.toUpperCase() };
  const shell = await invitationsOf([inCapitals]);
  const shows = (role: string): void => expect(wordsIn('Invitations').map((row) => row[1])).toEqual([role]);

  shell.replies(INVITATION, invitationRead(inCapitals, { role: 'admin' }));
  await sends(shell, invitationFrame('invitation.updated', ZOE));
  shows('Admin');
  shell.replies(SEND_AGAIN, invitationRead(inCapitals));
  await choosesIn(actionsButtonOf(ZOE), 'Send again');
  await waitFor(() => shows('Member'));
  shell.replies(INVITATION, invitationRead(inCapitals));
  shell.replies(CHANGE, invitationRead(inCapitals, { role: 'admin' }));
  await choosesIn(roleButtonOf(ZOE), 'Admin');
  await waitFor(() => shows('Admin'));
  shell.replies(INVITE, invitationRead(inCapitals));
  await inviting();
  await userEvent.keyboard('zoe@example.com{Enter}');

  await waitFor(() => shows('Member'));
});

test('invitations_013_a_frame_names_a_workspace_whose_id_was_read_in_capitals', async () => {
  const shell = await tabDrawn(
    { workspace: { ...acmeAs('owner'), id: ACME.id.toUpperCase() } },
    pageOf(null, ZOE),
  );
  await emailsShown(1);
  reduceMotion();

  await sends(shell, invitationFrame('invitation.cancelled', ZOE));

  expect(await screen.findByText('No invitations waiting')).toBeDefined();
});

test('invitations_011_one_that_is_cancelled_while_the_list_is_read_isnt_among_its_rows', async () => {
  const shell = await tabDrawn({}, { kind: 'waits' });

  await sends(shell, invitationFrame('invitation.cancelled', ZOE));
  await act(async () => shell.answerNewestWaiting(INVITATIONS, pageOf(null, ZOE, INVITEE)));

  expect(await emailsShown(1)).toEqual(['invitee@example.com']);
});
