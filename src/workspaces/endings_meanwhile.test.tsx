import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { expectWorking, waitLine } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  asked,
  confirms,
  DELETION,
  goesMeanwhile,
  LEAVE_IT,
  LEAVING,
  WENT,
} from '../../tests/window/endings';
import { toastOf } from '../../tests/window/page';
import {
  acmeAs,
  answersEnded,
  BY_ID,
  control,
  dialog,
  dialogs,
  ENDED,
  expectNoToast,
  GONE,
  isGone,
  LEAVE,
  leavesThePage,
  nameField,
  opensAnother,
  presses,
  readOf,
  versionOf,
} from '../../tests/window/settings';
import type { StandInShell } from '../../tests/window/shell';
import { NOTHING_CHANGED } from '../../tests/window/sign_in';
import { membershipCreated, streamClosed } from '../../tests/window/window_frame_reads';
import { LIST } from '../../tests/window/workspace_again';
import { ACME, NORTHWIND, SIDE_PROJECT, workspacesRead } from '../../tests/window/workspaces';
import { readWorkspaceAgain } from './open';

/** Opens Side Project, and has a frame have the area find that it went too. */
async function anotherOpensAndGoes(shell: StandInShell): Promise<void> {
  await opensAnother();
  await act(() => shell.frame(streamClosed('access_changed')));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(2));
  await act(async () => shell.answerWaiting(BY_ID, GONE));
}

/** Closes the confirmation, and has a frame have the area find that Acme went. */
async function goesOnceNothingIsAsked(shell: StandInShell): Promise<void> {
  await userEvent.keyboard('{Escape}');
  await isGone(LEAVE_IT);
  await act(() => shell.frame(streamClosed('access_changed')));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(2));
  await act(async () => shell.answerWaiting(BY_ID, GONE));
}

/** Has Acme go while the request to leave it waits, whose next is Northwind, which goes too, whose read of the person's workspaces after it waits. */
async function northwindGoesToo(): Promise<StandInShell> {
  const shell = await goesMeanwhile(workspacesRead(NORTHWIND));
  await screen.findByText('first page of Northwind');
  await act(() => shell.frame(streamClosed('access_changed')));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(3));
  await act(async () => shell.answerWaiting(BY_ID, GONE));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(3));
  return shell;
}

/** Has the person leave Acme while a read of it by its ID is under way, for the first of `frames` frames, during which the others come. */
async function leavesDuringRead(frames = 1): Promise<StandInShell> {
  const shell = await asked(LEAVING);
  for (let sent = 0; sent < frames; sent += 1) {
    await act(() => shell.frame(streamClosed('access_changed')));
  }
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(2));
  await confirms(shell, LEAVING, ENDED);
  return shell;
}

/** As {@link leavesDuringRead}, and has Side Project open then. */
async function leftDuringRead(frames = 1): Promise<StandInShell> {
  const shell = await leavesDuringRead(frames);
  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  await screen.findByText('first page of Side Project');
  return shell;
}

test('workspaces_012_a_read_of_the_workspace_that_the_person_left_changes_nothing_of_the_next', async () => {
  for (const answer of [versionOf(2, 'admin'), GONE, INTERNAL_ERROR]) {
    const shell = await leftDuringRead();

    await act(async () => shell.answerWaiting(BY_ID, answer));

    await settled();
    expect(control().textContent).toContain('Side Project');
    expect(screen.getByText('first page of Side Project')).toBeDefined();
    expect(shell.requestsOf(LIST)).toHaveLength(2);
    expect(shell.requestsOf(BY_ID)).toHaveLength(2);
    await presses('Close');
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_012_a_read_of_the_workspace_that_the_person_left_changes_nothing_of_one_that_opened_after_the_next', async () => {
  const shell = await leftDuringRead();
  shell.replies(LIST, workspacesRead(NORTHWIND, SIDE_PROJECT));
  await userEvent.click(control());
  await userEvent.click(await screen.findByRole('option', { name: 'Northwind' }));

  await act(async () => shell.answerWaiting(BY_ID, versionOf(2, 'admin')));

  await settled();
  expect(control().textContent).toContain('Northwind');
  expect(screen.getByText('first page of Northwind')).toBeDefined();
});

test('workspaces_012_a_read_of_the_workspace_that_the_person_left_changes_nothing_of_it_where_it_opens_anew', async () => {
  const shell = await leavesDuringRead();
  const anew = { ...acmeAs('member'), name: 'Acme anew' };
  await act(async () => shell.answerWaiting(LIST, workspacesRead(anew)));
  await waitFor(() => expect(control().textContent).toContain('Acme anew'));

  await act(async () => shell.answerWaiting(BY_ID, versionOf(2, 'admin', { name: 'Acme of old' })));

  await settled();
  expect(control().textContent).toContain('Acme anew');
});

test('workspaces_013_a_frame_that_came_before_the_person_left_the_workspace_has_the_next_read_no_more', async () => {
  const shell = await leftDuringRead(2);

  await act(async () => shell.answerWaiting(BY_ID, INTERNAL_ERROR));

  await settled();
  expect(shell.requestsOf(BY_ID)).toHaveLength(2);
  expect(screen.getByText('first page of Side Project')).toBeDefined();
});

test('workspaces_018_what_waited_for_a_read_of_the_workspace_as_the_person_left_it_learns_that_it_went_once_the_next_shows', async () => {
  // What waits for the read under way, and what waits for the one after it, which then never begins.
  for (const isOfTheNext of [false, true]) {
    const shell = await asked(LEAVING);
    if (isOfTheNext) {
      await act(() => shell.frame(streamClosed('access_changed')));
    }
    let shown: boolean | null = null;
    const learns = readWorkspaceAgain(ACME.id).then((went) => {
      shown = went && screen.queryByText('first page of Side Project') !== null;
    });
    await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(2));
    await confirms(shell, LEAVING, ENDED);

    if (!isOfTheNext) {
      await act(async () => shell.answerWaiting(BY_ID, GONE));
    }

    await settled();
    expect(shown).toBeNull();
    shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT));
    await act(() => learns);
    expect(shown).toBe(true);
    expect(shell.requestsOf(BY_ID)).toHaveLength(2);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_016_a_workspace_that_the_person_left_and_that_goes_once_more_is_said_as_any_other', async () => {
  // The read after they left it waits longer than the one after it went once more, or answers first, after which that one fails.
  for (const isFirstLate of [true, false]) {
    const shell = await asked(LEAVING);
    await confirms(shell, LEAVING, ENDED);
    await opensAnother();
    shell.replies(LIST, workspacesRead(acmeAs('admin'), SIDE_PROJECT), { kind: 'waits' });
    shell.replies(BY_ID, GONE);
    await userEvent.click(control());
    await userEvent.click(await screen.findByRole('option', { name: 'Acme' }));
    await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(4));

    if (isFirstLate) {
      await act(async () => shell.answerNewestWaiting(LIST, workspacesRead(SIDE_PROJECT)));
    } else {
      await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));
      await act(async () => shell.answerWaiting(LIST, { kind: 'no_answer' }));
      shell.replies(LIST, workspacesRead(SIDE_PROJECT));
      await presses('Read again');
    }

    expect(await screen.findByText('You no longer have access to Acme')).toBeDefined();
    expect(screen.getByText('first page of Side Project')).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_016_no_workspace_says_no_more_which_went_once_the_person_left_one_since', async () => {
  const shell = await asked(LEAVING, workspacesRead(), workspacesRead(acmeAs('admin')), workspacesRead());
  await goesOnceNothingIsAsked(shell);
  await screen.findByText(`${WENT}.`);
  shell.replies(BY_ID, versionOf(3, 'admin'));
  await act(() => shell.frame(membershipCreated(ACME.id)));
  await userEvent.click(await screen.findByRole('button', { name: LEAVING.name }));

  await confirms(shell, LEAVING, ENDED);

  expect(await screen.findByRole('heading', { name: "You're not in a workspace" })).toBeDefined();
  expect(toastOf(LEAVING.done)).toBeDefined();
  expect(screen.queryByText(`${WENT}.`)).toBeNull();
});

test('workspaces_016_a_workspace_that_went_while_the_person_left_another_is_said_after_try_again', async () => {
  const shell = await asked(LEAVING, { kind: 'no_answer' }, workspacesRead(NORTHWIND));
  await confirms(shell, LEAVING, { kind: 'waits' });
  await anotherOpensAndGoes(shell);
  await screen.findByText('failed');

  await answersEnded(shell, LEAVE);
  await presses('Close');
  await presses('Read again');

  expect(await screen.findByText('You no longer have access to Side Project')).toBeDefined();
});

test('workspaces_018_what_waits_for_the_workspace_that_the_person_left_learns_that_it_went_once_the_next_shows', async () => {
  const shell = await asked(LEAVING);
  await confirms(shell, LEAVING, ENDED);
  let shown: boolean | null = null;
  const learns = readWorkspaceAgain(ACME.id).then(() => {
    shown = screen.queryByText('first page of Side Project') !== null;
  });

  shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT));
  await act(() => learns);

  expect(shown).toBe(true);
});

test('workspaces_039_another_workspace_that_goes_before_the_answer_is_said_at_once', async () => {
  const shell = await asked(LEAVING, workspacesRead(NORTHWIND));
  await confirms(shell, LEAVING, { kind: 'waits' });

  await anotherOpensAndGoes(shell);

  expect(await screen.findByText('You no longer have access to Side Project')).toBeDefined();
});

test('workspaces_040_a_failure_shows_in_the_confirmation_which_stays', async () => {
  for (const ending of [LEAVING, DELETION]) {
    const shell = await asked(ending);

    await confirms(shell, ending, INTERNAL_ERROR);

    const line = await within(dialog(ending.asks)).findByRole('alert');
    expect(line.textContent?.startsWith(`${ending.failed}. Try again, or quote reference`)).toBe(true);
    expectWorking(dialogs(ending.asks, ending.name), false);
    expect(shell.requestsOf(LIST)).toHaveLength(1);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_040_too_many_tries_have_the_confirmation_wait', async () => {
  const shell = await asked(LEAVING);

  await confirms(shell, LEAVING, TOO_MANY);

  await waitFor(() =>
    expect(waitLine().textContent).toBe('Too many tries. You can try again in 12 minutes.'),
  );
});

test('workspaces_040_a_failure_that_comes_once_the_confirmation_has_gone_names_no_workspace', async () => {
  for (const [ending, says] of [
    [LEAVING, "Couldn't leave the workspace"],
    [DELETION, "Couldn't delete the workspace"],
  ] as const) {
    const shell = await asked(ending);
    await confirms(shell, ending, { kind: 'waits' });
    await leavesThePage();

    await act(async () => shell.answerWaiting(ending.operation, INTERNAL_ERROR));

    expect(toastOf(says)).toBeDefined();
    await presses('Close');
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_040_a_workspace_that_someone_else_ended_meanwhile_is_said_once_the_request_has_ended', async () => {
  for (const [next, says] of [
    [workspacesRead(SIDE_PROJECT), WENT],
    [workspacesRead(), `${WENT}.`],
  ] as const) {
    const shell = await goesMeanwhile(next);
    expect(screen.queryByText(says)).toBeNull();

    await act(async () => shell.answerWaiting(LEAVE, { kind: 'answered', code: 'request.not_found' }));

    expect(await screen.findByText(says)).toBeDefined();
    expect(screen.queryByText('You left Acme')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_040_what_is_said_once_the_request_has_ended_names_the_workspace_that_is_open_then', async () => {
  const shell = await goesMeanwhile(workspacesRead(NORTHWIND));
  await screen.findByText('first page of Northwind');
  await opensAnother();

  await act(async () => shell.answerWaiting(LEAVE, { kind: 'answered', code: 'request.not_found' }));

  expect(await screen.findByText(WENT)).toBeDefined();
  expect(screen.getByText("You're now in Side Project.")).toBeDefined();
});

test('workspaces_039_the_next_opens_by_the_read_after_the_leaving_and_not_by_one_that_an_earlier_loss_began', async () => {
  const both = workspacesRead(acmeAs('admin'), SIDE_PROJECT);
  const shell = await asked(LEAVING, { kind: 'waits' }, both, { kind: 'waits' });
  await goesOnceNothingIsAsked(shell);
  await opensAnother();
  shell.replies(BY_ID, versionOf(2, 'admin'));
  await userEvent.click(control());
  await userEvent.click(await screen.findByRole('option', { name: 'Acme' }));
  await userEvent.click(await screen.findByRole('button', { name: LEAVING.name }));
  await confirms(shell, LEAVING, ENDED);
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(4));

  await act(async () => shell.answerWaiting(LIST, both));

  await settled();
  expect(screen.queryByText(LEAVING.done)).toBeNull();
  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  expect(toastOf(LEAVING.done)).toBeDefined();
  expect(screen.getByText('first page of Side Project')).toBeDefined();
});

test('workspaces_017_a_frame_during_a_read_of_the_persons_workspaces_waits_for_that_one_and_not_for_an_older', async () => {
  const shell = await asked(LEAVING);
  await userEvent.keyboard('{Escape}');
  await isGone(LEAVE_IT);
  for (const count of [2, 3]) {
    await act(() => shell.frame(streamClosed('access_changed')));
    await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(count));
    await act(async () => shell.answerWaiting(BY_ID, GONE));
    await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(count));
    if (count === 2) {
      await opensAnother();
    }
  }
  await act(() => shell.frame(streamClosed('access_changed')));

  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));

  await settled();
  expect(shell.requestsOf(LIST)).toHaveLength(3);
  expect(shell.requestsOf(BY_ID)).toHaveLength(3);
  await act(async () => shell.answerWaiting(LIST, workspacesRead(NORTHWIND)));
  await waitFor(() => expect(shell.requestsOf(BY_ID).at(-1)).toEqual(readOf(NORTHWIND.id)));
});

test('workspaces_040_where_the_window_waits_for_try_again_as_the_request_fails_that_failure_alone_is_said', async () => {
  const shell = await northwindGoesToo();
  await act(async () => shell.answerWaiting(LIST, { kind: 'no_answer' }));
  await screen.findByText('failed');

  await act(async () => shell.answerWaiting(LEAVE, INTERNAL_ERROR));

  const toast = toastOf("Couldn't leave the workspace");
  expect(within(toast).getByText(NOTHING_CHANGED)).toBeDefined();
  expect(screen.queryByText(WENT)).toBeNull();
  // Nor is it once `Try again` opened one, which says which went last.
  shell.replies(LIST, workspacesRead(SIDE_PROJECT));
  await presses('Read again');
  expect(await screen.findByText('You no longer have access to Northwind')).toBeDefined();
  await settled();
  expect(screen.queryByText(WENT)).toBeNull();
});

test('workspaces_040_where_the_read_after_it_failed_first_what_try_again_opens_says_it', async () => {
  for (const [next, says] of [
    [workspacesRead(SIDE_PROJECT), WENT],
    [workspacesRead(), `${WENT}.`],
  ] as const) {
    const shell = await goesMeanwhile({ kind: 'no_answer' }, next);
    await screen.findByText('failed');

    await act(async () => shell.answerWaiting(LEAVE, { kind: 'answered', code: 'request.not_found' }));

    await expectNoToast();
    await presses('Read again');
    expect(await screen.findByText(says)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_039_where_the_workspace_that_the_person_left_opens_again_the_pages_first_control_has_the_focus', async () => {
  const shell = await asked(LEAVING, workspacesRead(acmeAs('admin'), SIDE_PROJECT));

  await confirms(shell, LEAVING, ENDED);

  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(2));
  expect(toastOf(LEAVING.done)).toBeDefined();
  await act(async () => shell.answerWaiting(BY_ID, versionOf(2, 'admin')));
  await waitFor(() => expect(document.activeElement).toBe(nameField()));
});

test('workspaces_040_nothing_is_said_of_a_workspace_that_is_open_again_as_the_request_ends_nor_where_none_is', async () => {
  const again = acmeAs('admin');
  for (const [opensMeanwhile, shows] of [
    [
      async (shell: StandInShell) => {
        shell.replies(LIST, workspacesRead(NORTHWIND, again));
        await userEvent.click(control());
        await userEvent.click(await screen.findByRole('option', { name: 'Acme' }));
      },
      'To another page',
    ],
    [
      async (shell: StandInShell) => {
        await act(() => shell.frame(streamClosed('access_changed')));
        await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(3));
        shell.replies(LIST, workspacesRead());
        await act(async () => shell.answerWaiting(BY_ID, GONE));
      },
      'You no longer have access to Northwind.',
    ],
  ] as const) {
    const shell = await goesMeanwhile(workspacesRead(NORTHWIND));
    await screen.findByText('first page of Northwind');
    await opensMeanwhile(shell);
    expect(await screen.findByText(shows)).toBeDefined();

    await act(async () => shell.answerWaiting(LEAVE, { kind: 'answered', code: 'request.not_found' }));

    await expectNoToast();
    expect(screen.getByText(shows)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_040_what_is_said_once_the_request_has_ended_names_a_workspace_that_opened_where_none_did_at_first', async () => {
  const shell = await goesMeanwhile(workspacesRead(), workspacesRead(NORTHWIND));
  await screen.findByRole('heading', { name: "You're not in a workspace" });
  await act(() => shell.frame(membershipCreated(NORTHWIND.id)));
  await screen.findByText('first page of Northwind');

  await act(async () => shell.answerWaiting(LEAVE, { kind: 'answered', code: 'request.not_found' }));

  expect(await screen.findByText(WENT)).toBeDefined();
  expect(screen.getByText("You're now in Northwind.")).toBeDefined();
  expect(screen.getByText('first page of Northwind')).toBeDefined();
});

test('workspaces_040_what_is_said_while_the_next_is_found_gone_names_the_one_that_still_shows', async () => {
  const shell = await northwindGoesToo();

  await act(async () => shell.answerWaiting(LEAVE, { kind: 'answered', code: 'request.not_found' }));

  expect(await screen.findByText("You're now in Northwind.")).toBeDefined();
  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  expect(await screen.findByText('You no longer have access to Northwind')).toBeDefined();
});

test('workspaces_040_what_waits_to_be_said_of_a_workspace_goes_with_the_session', async () => {
  const shell = await goesMeanwhile(workspacesRead(SIDE_PROJECT));
  await screen.findByText('first page of Side Project');
  await act(async () => screen.getByText('Sign out').click());

  await act(async () => shell.answerWaiting(LEAVE, { kind: 'answered', code: 'request.not_found' }));

  await expectNoToast();
});

test('workspaces_040_a_workspace_that_the_person_left_and_joined_again_is_said_as_any_other_as_it_goes', async () => {
  const again = workspacesRead(acmeAs('admin'), SIDE_PROJECT);
  const shell = await asked(LEAVING, again, workspacesRead(SIDE_PROJECT));
  await confirms(shell, LEAVING, ENDED);
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(2));

  await act(async () => shell.answerWaiting(BY_ID, GONE));

  expect(await screen.findByText(WENT)).toBeDefined();
});

test('workspaces_040_a_workspace_that_goes_later_is_said_as_any_other', async () => {
  const shell = await asked(LEAVING, workspacesRead(NORTHWIND, SIDE_PROJECT), workspacesRead(SIDE_PROJECT));
  await confirms(shell, LEAVING, ENDED);
  await screen.findByText('first page of Northwind');
  await presses('Close');

  await act(() => shell.frame(streamClosed('access_changed')));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(2));
  await act(async () => shell.answerWaiting(BY_ID, GONE));

  expect(await screen.findByText('You no longer have access to Northwind')).toBeDefined();
});
