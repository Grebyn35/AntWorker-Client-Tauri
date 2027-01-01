import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { expectNoPressTaken, expectWaiting, expectWorking, waitLine } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  acmeAs,
  acmeWithout,
  emailsNow,
  emailsShown,
  INVITATIONS,
  INVITE,
  INVITEE,
  invitationFrame,
  invitationsOf,
  inviting,
  membersDrawn,
  pageOf,
  tab,
  tabDrawn,
  WITH_INVITATIONS,
  ZOE,
} from '../../tests/window/invitations';
import { FAILURES } from '../../tests/window/list';
import { expectRightUnder, toastOf } from '../../tests/window/page';
import { expectToGoWithTheSession } from '../../tests/window/settings';
import type { StandInShell } from '../../tests/window/shell';
import { capabilitiesReadAgain, read } from '../../tests/window/start';
import { reduceMotion } from '../../tests/window/system';
import { sends } from '../../tests/window/table';
import { expectToastOf } from '../../tests/window/toasts';
import { workspaceRead, workspaceUpdated } from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { ACME } from '../../tests/window/workspaces';
import { followRegion } from '../components';
import type { WorkspaceItem } from '../contract';

/** The field of the address in the dialog. */
const address = (): HTMLInputElement => screen.getByRole('textbox', { name: 'Email' }) as HTMLInputElement;

/** The button that sends the invitation. */
const sendsIt = (): HTMLElement => screen.getByRole('button', { name: 'Send invitation' });

/** The answer that gives Zoe's invitation: of 201, as it was created, or of 200, as it was renewed. */
const answered = (status: 200 | 201) =>
  ({ kind: 'success', status, body: { ...ZOE, expires_at: '2026-12-11T10:00:00Z' }, etag: '"1"' }) as const;

/** The request that invites `email` as `role`. */
const invites = (email: string, role: string) => ({
  operation: INVITE,
  path: { workspace_id: ACME.id },
  body: { email, role },
});

/** Has a person open the dialog and type Zoe's address in it. */
async function invitingZoe(): Promise<HTMLElement> {
  const dialog = await inviting();
  await userEvent.keyboard('zoe@example.com');
  return dialog;
}

/** Draws the page of an owner who has typed Zoe's address in the dialog and chosen Admin, on a stand-in that takes the invitation. */
async function invitingZoeAsAdmin(): Promise<StandInShell> {
  const shell = await membersDrawn({}, pageOf(null));
  shell.replies(INVITE, answered(201));
  await invitingZoe();
  await userEvent.click(screen.getByRole('radio', { name: 'Admin' }));
  return shell;
}

/** Has a person send the invitation to Zoe from the page that `shell` draws, whose answer waits, and the dialog go as the workspace comes to be `acme`. */
async function sentAndGone(shell: StandInShell, acme: WorkspaceItem): Promise<void> {
  shell.replies(INVITE, { kind: 'waits' });
  await invitingZoe();
  await userEvent.keyboard('{Enter}');
  shell.replies(BY_ID, workspaceRead(acme));
  await sends(shell, workspaceUpdated(ACME.id));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

/** Fails unless the dialog, whose request was refused, lets the person change what they typed and chose, and go. */
function expectToTakeAnotherTry(): void {
  expectWaiting(address(), false);
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByRole('button', { name: 'Cancel' }).hasAttribute('disabled')).toBe(false);
  expect(dialog.getAllByRole<HTMLInputElement>('radio').map((radio) => radio.disabled)).toEqual([
    false,
    false,
  ]);
}

test('invitations_019_the_dialog_asks_for_an_address_which_has_focus_and_lets_an_owner_choose_between_two_roles', async () => {
  await membersDrawn({}, pageOf(null));

  const dialog = await inviting();

  expect(within(dialog).getByText('They get an email with the invitation.')).toBeDefined();
  expect(document.activeElement).toBe(address());
  expect([address().placeholder, address().type, address().value]).toEqual(['name@example.com', 'email', '']);
  const roles = within(dialog).getByRole('radiogroup', { name: 'Role' });
  expect(
    within(roles)
      .getAllByRole('radio')
      .map((radio) => radio.closest('label')?.textContent),
  ).toEqual(['Admin', 'Member']);
  expect((within(roles).getByRole('radio', { name: 'Member' }) as HTMLInputElement).checked).toBe(true);
  const saysOf = (name: string): string | null | undefined =>
    document.getElementById(
      within(roles).getByRole('radio', { name }).getAttribute('aria-describedby') as string,
    )?.textContent;
  expect(saysOf('Admin')).toBe('Can manage members, invitations and settings.');
  expect(saysOf('Member')).toBe('Can take part, without managing anything.');
  expect(within(dialog).queryByText('They join as a member.')).toBeNull();
});

test('invitations_019_an_admin_reads_which_role_it_is_and_invites_a_member', async () => {
  const shell = await membersDrawn({ role: 'admin' }, pageOf(null));
  shell.replies(INVITE, answered(201));

  const dialog = await invitingZoe();
  expectRightUnder(within(dialog).getByText('They join as a member.'), address());
  expect(within(dialog).queryByRole('radiogroup')).toBeNull();
  await userEvent.keyboard('{Enter}');

  expect(shell.requestsOf(INVITE)).toEqual([invites('zoe@example.com', 'member')]);
});

test('invitations_019_a_deployment_without_email_says_so_and_its_button_doesnt_say_send', async () => {
  const capabilities = { ...WITH_INVITATIONS, features: { email: false, invitations: true } };
  await membersDrawn({ capabilities }, pageOf(null));

  const dialog = await inviting();

  const line =
    'No email is sent in this deployment. They find the invitation under the bell once they sign in with this address.';
  expect(within(dialog).getByText(line)).toBeDefined();
  expect(within(dialog).getByRole('button', { name: 'Invite' })).toBeDefined();
  expect(within(dialog).queryByRole('button', { name: 'Send invitation' })).toBeNull();
});

test('invitations_019_member_can_be_chosen_again_after_admin', async () => {
  const shell = await invitingZoeAsAdmin();

  await userEvent.click(screen.getByRole('radio', { name: 'Member' }));
  await userEvent.click(sendsIt());

  expect(shell.requestsOf(INVITE)).toEqual([invites('zoe@example.com', 'member')]);
});

test('invitations_019_a_role_that_is_below_the_persons_own_no_more_is_given_no_more', async () => {
  const shell = await invitingZoeAsAdmin();
  shell.replies(BY_ID, workspaceRead(acmeAs('admin')));

  await sends(shell, workspaceUpdated(ACME.id));

  expect(await screen.findByText('They join as a member.')).toBeDefined();
  // The choice that held the focus went.
  await waitFor(() => expect(document.activeElement).toBe(address()));
  await userEvent.click(sendsIt());
  expect(shell.requestsOf(INVITE)).toEqual([invites('zoe@example.com', 'member')]);
});

test('invitations_020_send_invitation_sends_the_address_as_typed_and_the_role_and_the_dialog_waits', async () => {
  const shell = await membersDrawn({}, pageOf(null));
  shell.replies(INVITE, { kind: 'waits' });
  const dialog = await inviting();
  await userEvent.keyboard('Zoe@Example.com');
  await userEvent.click(within(dialog).getByRole('radio', { name: 'Admin' }));

  await userEvent.click(sendsIt());

  const sent = [invites('Zoe@Example.com', 'admin')];
  expect(shell.requestsOf(INVITE)).toEqual(sent);
  expectWorking(sendsIt(), true);
  // And keeps the focus that its press gave it.
  expect(document.activeElement).toBe(sendsIt());
  expectWaiting(address(), true);
  expect(within(dialog).getByRole('button', { name: 'Cancel' }).hasAttribute('disabled')).toBe(true);
  expect((within(dialog).getByRole('radio', { name: 'Member' }) as HTMLInputElement).disabled).toBe(true);
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).toBe(dialog);
  await expectNoPressTaken(userEvent.setup(), sendsIt(), () => shell.requestsOf(INVITE), sent);
});

test('invitations_020_an_invitation_that_was_sent_joins_the_list_with_a_toast_that_says_until_when_it_lasts', async () => {
  followRegion('SE');
  const shell = await invitationsOf([INVITEE], pageOf(null, ZOE, INVITEE));
  shell.replies(INVITE, answered(201));
  await invitingZoe();

  await userEvent.click(sendsIt());

  await waitFor(() => expect(toastOf('Invitation sent')).toBeDefined());
  expect(screen.getByText('zoe@example.com has until 11 Dec 2026 to accept.')).toBeDefined();
  expect(await emailsShown(2)).toEqual(['zoe@example.com', 'invitee@example.com']);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  // Joined by the answer, with no read but the count's.
  expect(shell.requestsOf(INVITATIONS)).toHaveLength(3);
  await waitFor(() => expect(tab().textContent).toBe('Invitations 2'));
  followRegion(null);
});

test('invitations_020_an_address_that_was_invited_already_has_its_invitation_renewed_and_the_toast_says_so', async () => {
  followRegion('SE');
  const shell = await invitationsOf([ZOE]);
  shell.replies(INVITE, answered(200));
  await invitingZoe();

  await userEvent.click(sendsIt());

  await waitFor(() => expect(toastOf('Invitation renewed')).toBeDefined());
  const line = 'zoe@example.com was already invited. They now have until 11 Dec 2026.';
  expect(screen.getByText(line)).toBeDefined();
  expect(emailsNow()).toEqual(['zoe@example.com']);
  followRegion(null);
});

test('invitations_020_an_invitation_that_goes_while_it_is_renewed_doesnt_come_back_with_the_answer', async () => {
  const shell = await invitationsOf([ZOE, INVITEE]);
  reduceMotion();
  shell.replies(INVITE, { kind: 'waits' });
  await invitingZoe();
  await userEvent.keyboard('{Enter}');
  await sends(shell, invitationFrame('invitation.cancelled', ZOE));

  await act(async () => shell.answerWaiting(INVITE, answered(200)));

  await waitFor(() => expect(emailsNow()).toEqual(['invitee@example.com']));
});

test('invitations_020_enter_on_the_choice_sends_the_form_and_gives_the_field_its_focus', async () => {
  const shell = await invitingZoeAsAdmin();
  shell.replies(INVITE, { kind: 'waits' });
  expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Admin' }));

  await userEvent.keyboard('{Enter}');

  expect(shell.requestsOf(INVITE)).toEqual([invites('zoe@example.com', 'admin')]);
  expect(document.activeElement).toBe(address());
});

test('invitations_020_the_toast_goes_with_the_session', async () => {
  for (const [status, title] of [
    [201, 'Invitation sent'],
    [200, 'Invitation renewed'],
  ] as const) {
    const shell = await membersDrawn({}, pageOf(null));
    shell.replies(INVITE, answered(status));
    await invitingZoe();
    await userEvent.click(sendsIt());

    await expectToGoWithTheSession(shell, title);
    undrawAndRemoveStandInShell();
  }
});

test('invitations_020_focus_goes_back_to_the_button_that_opened_the_dialog_or_to_the_search_field_where_it_has_gone', async () => {
  const shell = await tabDrawn({}, pageOf(null), pageOf(null, ZOE));
  await screen.findByText('No invitations waiting');
  const [main, first] = screen.getAllByRole('button', { name: 'Invite people' });
  await userEvent.click(main as HTMLElement);
  await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(document.activeElement).toBe(main));
  shell.replies(INVITE, answered(201));

  await userEvent.click(first as HTMLElement);
  await screen.findByRole('dialog');
  await userEvent.keyboard('zoe@example.com{Enter}');

  await emailsShown(1);
  const field = screen.getByRole('searchbox', { name: 'Search invitations' });
  await waitFor(() => expect(document.activeElement).toBe(field));
});

test('invitations_020_focus_goes_back_to_the_button_that_opened_the_dialog_once_the_invitation_was_sent_too', async () => {
  const shell = await tabDrawn({}, pageOf(null, INVITEE), pageOf(null, ZOE, INVITEE));
  await emailsShown(1);
  shell.replies(INVITE, answered(201));
  await invitingZoe();

  await userEvent.keyboard('{Enter}');

  await emailsShown(2);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await settled();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Invite people' }));
});

test('invitations_021_who_is_a_member_already_and_an_address_that_the_api_refuses_are_said_beside_the_field', async () => {
  const refusedFields = {
    kind: 'refusal',
    status: 400,
    code: 'request.invalid_fields',
    errors: [{ field: '/email', code: 'invalid' }],
  } as const;
  for (const [refusal, line] of [
    [
      { kind: 'refusal', status: 409, code: 'invitations.already_member' },
      'This person is already a member of Acme.',
    ],
    [refusedFields, 'Enter a valid email address.'],
  ] as const) {
    const shell = await membersDrawn({}, pageOf(null));
    shell.replies(INVITE, refusal, { kind: 'waits' });
    await invitingZoe();

    await userEvent.click(sendsIt());

    expectRightUnder(await screen.findByText(line), address());
    expect(address().getAttribute('aria-invalid')).toBe('true');
    expect([document.activeElement, address().value]).toEqual([address(), 'zoe@example.com']);
    expect(screen.queryByText(/Couldn't send the invitation/)).toBeNull();
    expectToTakeAnotherTry();
    // What the person types leaves the line, which goes as the form is sent again.
    await userEvent.keyboard('m');
    expect(screen.getByText(line)).toBeDefined();
    await userEvent.keyboard('{Enter}');
    expect(screen.queryByText(line)).toBeNull();
    expect(address().getAttribute('aria-invalid')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('invitations_021_field_errors_that_name_another_field_than_the_address_are_no_line_of_its', async () => {
  const shell = await membersDrawn({}, pageOf(null));
  shell.replies(INVITE, {
    kind: 'refusal',
    status: 400,
    code: 'request.invalid_fields',
    errors: [{ field: '/role', code: 'invalid' }],
  });
  const dialog = await invitingZoe();

  await userEvent.click(sendsIt());

  expect((await within(dialog).findByRole('alert')).textContent).toContain("Couldn't send the invitation");
  expect(within(dialog).queryByText('Enter a valid email address.')).toBeNull();
  expect(address().getAttribute('aria-invalid')).toBeNull();
});

test('invitations_022_after_too_many_the_dialog_says_when_in_its_own_words_and_the_button_waits', async () => {
  const shell = await membersDrawn({}, pageOf(null));
  shell.replies(INVITE, { ...TOO_MANY, retry_after: 1_200 });
  await invitingZoe();

  await userEvent.click(sendsIt());

  await waitFor(() => expectWaiting(sendsIt(), true));
  expect(waitLine().textContent).toBe(
    "You've sent many invitations in a short time. Try again in 20 minutes.",
  );
  expect(address().value).toBe('zoe@example.com');
});

test('invitations_022_any_other_failure_is_said_in_the_dialog_or_by_the_toast_of_no_connection', async () => {
  for (const failure of FAILURES) {
    const shell = await membersDrawn({}, pageOf(null));
    shell.replies(INVITE, failure);
    const dialog = await invitingZoe();

    await userEvent.click(sendsIt());

    if (failure.kind === 'no_answer') {
      await expectToastOf(failure, "Couldn't send the invitation");
    } else if (failure.kind !== 'answered') {
      expect((await within(dialog).findByRole('alert')).textContent).toContain(
        "Couldn't send the invitation",
      );
    }
    await waitFor(() => expectWorking(sendsIt(), false));
    expect(address().value).toBe('zoe@example.com');
    expectToTakeAnotherTry();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    undrawAndRemoveStandInShell();
  }
});

test('invitations_003_invite_people_stands_beside_the_title_on_either_tab', async () => {
  await tabDrawn({}, pageOf(null, ZOE));
  await emailsShown(1);
  const button = screen.getByRole('button', { name: 'Invite people' });
  expect(button.closest('header')?.querySelector('h1')?.textContent).toBe('Members');
  await userEvent.click(screen.getByRole('tab', { name: 'Members' }));
  expect(screen.getByRole('button', { name: 'Invite people' })).toBe(button);
});

test('invitations_003_the_button_and_its_dialog_go_with_the_permission_with_the_roles_below_the_persons_and_with_the_feature', async () => {
  // A role of which the person keeps the permission, and the permission with no such change of the role.
  const keeps = { ...acmeAs('owner'), role: 'member' } as const;
  for (const acme of [acmeAs('member'), keeps, acmeWithout('invitations.create'), null]) {
    const shell = await membersDrawn({}, pageOf(null, ZOE));
    await inviting();
    if (acme === null) {
      const { features } = WITH_INVITATIONS;
      shell.replies(
        'GET /v1/capabilities',
        read({ ...WITH_INVITATIONS, features: { ...features, invitations: false } }),
      );
      await capabilitiesReadAgain(shell);
    } else {
      shell.replies(BY_ID, workspaceRead(acme));
      await sends(shell, workspaceUpdated(ACME.id));
    }

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByRole('button', { name: 'Invite people' })).toBeNull();
    // The tab stays but where the deployment has no invitations any more.
    expect(screen.queryByRole('tab', { name: /^Invitations/ }) === null).toBe(acme === null);
    const members = screen.getByRole('searchbox', { name: 'Search members' });
    await waitFor(() => expect(document.activeElement).toBe(members));
    undrawAndRemoveStandInShell();
  }
});

test('invitations_022_where_the_dialog_has_gone_a_toast_says_each_failure', async () => {
  const already = { ...INTERNAL_ERROR, status: 409, code: 'invitations.already_member' } as const;
  for (const failure of [...FAILURES, already, TOO_MANY]) {
    const shell = await membersDrawn({}, pageOf(null));
    await sentAndGone(shell, acmeAs('member'));

    await act(async () => shell.answerWaiting(INVITE, failure));

    if (failure === TOO_MANY) {
      const toast = await waitFor(() => toastOf("Couldn't send the invitation"));
      expect(toast.textContent).toMatch(/You can try again in /);
    } else {
      await expectToastOf(failure, "Couldn't send the invitation");
    }
    undrawAndRemoveStandInShell();
  }
});

test('invitations_020_the_answer_of_a_dialog_that_went_shows_in_the_list_and_has_the_tab_count_again', async () => {
  const shell = await tabDrawn({}, pageOf(null));
  await screen.findByText('No invitations waiting');
  await sentAndGone(shell, acmeWithout('invitations.create'));
  const reads = shell.requestsOf(INVITATIONS).length;

  await act(async () => shell.answerWaiting(INVITE, answered(201)));

  expect(await emailsShown(1)).toEqual(['zoe@example.com']);
  expect(shell.requestsOf(INVITATIONS)).toHaveLength(reads + 1);
});

test('invitations_020_the_answer_of_a_dialog_that_went_closes_none_that_opened_since', async () => {
  const shell = await membersDrawn({}, pageOf(null));
  await sentAndGone(shell, acmeAs('member'));
  shell.replies(BY_ID, workspaceRead(acmeAs('owner')));
  await sends(shell, workspaceUpdated(ACME.id));
  await inviting();
  await userEvent.keyboard('sam');

  await act(async () => shell.answerWaiting(INVITE, answered(201)));

  expect(toastOf('Invitation sent')).toBeDefined();
  expect(address().value).toBe('sam');
});
