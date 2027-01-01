import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { expectDisabled, expectWaiting, expectWorking, waitLine } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { SECOND } from '../../tests/window/list';
import { expectInOrder, expectRightUnder, toastOf } from '../../tests/window/page';
import {
  acmeLeft,
  BY_ID,
  button,
  control,
  dialog,
  dialogs,
  expectNoToast,
  isGone,
  presses,
  settingsShown,
  WITH_ALL,
} from '../../tests/window/settings';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { fieldErrors, labeledInput, NOTHING_CHANGED } from '../../tests/window/sign_in';
import { capabilitiesReadAgain, read } from '../../tests/window/start';
import { membershipCreated, workspaceRead } from '../../tests/window/window_frame_reads';
import { kept, LIST } from '../../tests/window/workspace_again';
import { ACME, NORTHWIND, workspacesPage, workspacesRead } from '../../tests/window/workspaces';

const TITLE = 'Create a workspace';
const CREATE = 'POST /v1/workspaces';

/** The dialog's field, beside which the page under it has one of the same name. */
const nameField = (): HTMLInputElement => labeledInput('Workspace name', dialog(TITLE));

/** The answer of 201 that gives Northwind, which the person created. */
const CREATED = { ...workspaceRead(NORTHWIND, { role: 'owner' }), status: 201, etag: '"1"' } as const;

/** Opens the dialog from the switcher of Acme, or from No workspace where `inNone`, and types `name`, on a stand-in that answers its request with `replies`. */
async function opensTheDialog(
  inNone: boolean,
  name = 'Northwind',
  ...replies: Reply[]
): Promise<StandInShell> {
  const shell = inNone ? await acmeLeft() : await settingsShown();
  shell.replies(CREATE, ...replies);
  if (!inNone) {
    await userEvent.click(control());
  }
  await presses('Create workspace');
  await waitFor(() => expect(document.activeElement).toBe(nameField()));
  await userEvent.keyboard(name);
  return shell;
}

/** Has the window on `shell` read that the deployment lets nobody create a workspace, and, of the read after it, that it does, and waits until the dialog has gone. */
async function creationTurnedOff(shell: StandInShell): Promise<void> {
  const off = { ...WITH_ALL, features: { ...WITH_ALL.features, workspace_creation: false } };
  shell.replies('GET /v1/capabilities', read(off), read(WITH_ALL));
  await capabilitiesReadAgain(shell);
  await isGone(TITLE);
}

test('workspaces_046_the_switcher_and_no_workspace_offer_it_while_the_deployment_does', async () => {
  for (const [offered, count] of [
    [WITH_ALL, 1],
    [{ ...WITH_ALL, features: { email: true, workspace_creation: false } }, 0],
    [{ ...WITH_ALL, features: { email: true } }, 0],
  ] as const) {
    await settingsShown({ offered });
    await userEvent.click(control());
    const switcher = await screen.findByRole('dialog', { name: 'Switch workspace' });

    const offers = within(switcher).queryAllByRole('button', { name: 'Create workspace' });

    expect(offers).toHaveLength(count);
    if (offers[0] !== undefined) {
      expectInOrder(await within(switcher).findByRole('listbox'), offers[0]);
    }
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_046_no_workspace_offers_it_under_its_line_or_says_whom_to_ask', async () => {
  for (const [creates, says, count] of [
    [true, 'Create one to get started.', 1],
    [false, 'Ask the person who runs this to add you to a workspace.', 0],
  ] as const) {
    await acmeLeft({ ...WITH_ALL, features: { email: true, workspace_creation: creates } });

    const line = screen.getByText(says);

    const offers = screen.queryAllByRole('button', { name: 'Create workspace' });
    expect(offers).toHaveLength(count);
    const heading = screen.getByRole('heading', { name: "You're not in a workspace" });
    expectInOrder(heading, line, ...offers);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_046_the_switcher_offers_it_under_the_foot_and_whatever_its_list_shows', async () => {
  for (const [answer, shows] of [
    [workspacesPage(SECOND, ACME), 'Load more'],
    [{ kind: 'waits' }, null],
    [INTERNAL_ERROR, 'Try again'],
    [workspacesRead(), null],
  ] as const) {
    const shell = await settingsShown();
    shell.replies(LIST, answer);
    await userEvent.click(control());
    const switcher = await screen.findByRole('dialog', { name: 'Switch workspace' });
    await settled();

    const offers = within(switcher).getByRole('button', { name: 'Create workspace' });

    if (shows !== null) {
      expectInOrder(within(switcher).getByRole('button', { name: shows }), offers);
    }
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_046_the_dialog_goes_where_the_deployment_lets_nobody_create_one_any_more', async () => {
  for (const inNone of [true, false]) {
    const shell = await opensTheDialog(inNone);

    await creationTurnedOff(shell);

    await waitFor(() => expect(document.activeElement).toBe(control()));
    await capabilitiesReadAgain(shell);
    expect(screen.queryByRole('dialog', { name: TITLE })).toBeNull();
    expect(shell.requestsOf(CREATE)).toEqual([]);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_049_a_failure_that_comes_once_the_dialog_went_with_what_the_deployment_offers_shows_a_toast', async () => {
  const shell = await opensTheDialog(true, 'Northwind', { kind: 'waits' });
  await userEvent.keyboard('{Enter}');
  shell.replies(
    'GET /v1/capabilities',
    read({ ...WITH_ALL, features: { ...WITH_ALL.features, workspace_creation: false } }),
  );
  await capabilitiesReadAgain(shell);
  await isGone(TITLE);

  await act(async () => shell.answerWaiting(CREATE, INTERNAL_ERROR));

  const toast = toastOf("Couldn't create the workspace");
  expect(within(toast).getByText(NOTHING_CHANGED)).toBeDefined();
});

test('workspaces_047_the_dialog_starts_anew_and_gives_the_focus_back_to_what_opened_it', async () => {
  for (const inNone of [true, false]) {
    await opensTheDialog(inNone);
    const line = "You'll own it, and can invite people once it exists.";
    expect(within(dialog(TITLE)).getByText(line)).toBeDefined();
    expect(screen.queryByRole('dialog', { name: 'Switch workspace' })).toBeNull();
    await userEvent.click(document.querySelector('.modal__backdrop') as Element);
    expect(nameField().value).toBe('Northwind');
    // The press took the focus from the field, which React Aria gives back in the next frame.
    await waitFor(() => expect(document.activeElement).toBe(nameField()));

    for (const close of [
      () => userEvent.keyboard('{Escape}'),
      () => userEvent.click(dialogs(TITLE, 'Cancel')),
    ]) {
      await close();
      await isGone(TITLE);
      const opener = inNone ? button('Create workspace') : control();
      await waitFor(() => expect(document.activeElement).toBe(opener));
      if (!inNone) {
        await userEvent.click(control());
      }
      await presses('Create workspace');
      await waitFor(() => expect(document.activeElement).toBe(nameField()));
      expect(nameField().value).toBe('');
    }
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_048_the_button_and_enter_each_create_it_as_typed_and_it_opens_with_nothing_said', async () => {
  for (const [inNone, press] of [
    [true, () => userEvent.click(dialogs(TITLE, 'Create workspace'))],
    [false, () => userEvent.keyboard('{Enter}')],
  ] as const) {
    const shell = await opensTheDialog(inNone, ' North  wind', { kind: 'waits' });

    await press();

    expect(shell.requestsOf(CREATE)).toEqual([{ operation: CREATE, body: { name: ' North  wind' } }]);
    expectWorking(dialogs(TITLE, 'Create workspace'), true);
    expectWaiting(nameField(), true);
    expectDisabled(dialogs(TITLE, 'Cancel'), true);
    await userEvent.keyboard('{Escape}{Enter}');
    expect(dialog(TITLE)).toBeDefined();
    expect(shell.requestsOf(CREATE)).toHaveLength(1);
    await act(async () => shell.answerWaiting(CREATE, CREATED));
    await isGone(TITLE);
    expect(screen.getByText('first page of Northwind')).toBeDefined();
    await waitFor(() => expect(document.activeElement).toBe(control()));
    expect(kept(shell).at(-1)).toEqual({ choice: { workspace_id: NORTHWIND.id } });
    await expectNoToast();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_048_the_answer_of_a_dialog_that_went_closes_none_that_opened_since', async () => {
  const shell = await opensTheDialog(false, 'Northwind', { kind: 'waits' });
  await userEvent.keyboard('{Enter}');
  await creationTurnedOff(shell);
  await capabilitiesReadAgain(shell);
  await userEvent.click(control());
  await presses('Create workspace');
  await waitFor(() => expect(document.activeElement).toBe(nameField()));
  await userEvent.keyboard('Side');

  await act(async () => shell.answerWaiting(CREATE, CREATED));

  expect(nameField().value).toBe('Side');
  await userEvent.keyboard('{Escape}');
  await isGone(TITLE);
  expect(control().textContent).toContain('Northwind');
});

test('workspaces_048_the_frame_that_says_so_before_the_answer_changes_nothing_of_it', async () => {
  const shell = await opensTheDialog(true, 'Northwind', { kind: 'waits' });
  await userEvent.keyboard('{Enter}');
  shell.replies(LIST, workspacesRead(NORTHWIND));
  await act(() => shell.frame(membershipCreated(NORTHWIND.id)));
  expect(await screen.findByText('first page of Northwind')).toBeDefined();

  await act(async () => shell.answerWaiting(CREATE, CREATED));

  await settled();
  expect(screen.getByText('first page of Northwind')).toBeDefined();
  await waitFor(() => expect(document.activeElement).toBe(control()));
  expect(shell.requestsOf(BY_ID).length).toBeLessThan(3);
});

test('workspaces_011_a_workspace_whose_creation_is_answered_after_a_sign_out_is_kept_nowhere', async () => {
  const shell = await opensTheDialog(false, 'Northwind', { kind: 'waits' });
  await userEvent.keyboard('{Enter}');
  await act(async () => screen.getByText('Sign out').click());
  const before = kept(shell);

  await act(async () => shell.answerWaiting(CREATE, CREATED));

  await settled();
  expect(kept(shell)).toEqual(before);
});

test('workspaces_049_a_refused_name_is_said_under_the_field_and_any_other_failure_above_the_buttons', async () => {
  const enter = () => userEvent.keyboard('{Enter}');
  const press = () => userEvent.click(dialogs(TITLE, 'Create workspace'));
  for (const [name, sends, refused, says] of [
    ['   ', enter, fieldErrors('/name'), 'Enter a name.'],
    ['x', press, fieldErrors('/name'), 'Enter a name of 1 to 255 characters.'],
    ['x', enter, INTERNAL_ERROR, "Couldn't create the workspace. Try again, or quote reference 4bf92f."],
    [
      'x',
      enter,
      fieldErrors('/other'),
      "Couldn't create the workspace. Try again, or quote reference 4bf92f.",
    ],
  ] as const) {
    await opensTheDialog(true, name, refused, { kind: 'waits' });

    await sends();

    const line = await within(dialog(TITLE)).findByRole('alert');
    expect(line.textContent).toBe(says);
    expect(nameField().value).toBe(name);
    const isOfTheField = says.startsWith('Enter');
    expect(nameField().getAttribute('aria-invalid') === 'true').toBe(isOfTheField);
    if (isOfTheField) {
      expectRightUnder(line, nameField());
      expect(document.activeElement).toBe(nameField());
      await userEvent.keyboard('y');
      expect(within(dialog(TITLE)).getByRole('alert')).toBeDefined();
    }
    await press();
    expect(within(dialog(TITLE)).queryByRole('alert')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_049_too_many_tries_have_the_button_wait_and_enter_sends_nothing', async () => {
  const shell = await opensTheDialog(false, 'Northwind', TOO_MANY);

  await userEvent.keyboard('{Enter}');

  await waitFor(() =>
    expect(waitLine().textContent).toBe('Too many tries. You can try again in 12 minutes.'),
  );
  expectWaiting(dialogs(TITLE, 'Create workspace'), true);
  await userEvent.keyboard('{Enter}');
  expect(shell.requestsOf(CREATE)).toHaveLength(1);
});

test('workspaces_003_the_focus_of_create_workspace_goes_to_the_control_as_a_workspace_opens', async () => {
  const shell = await acmeLeft();
  act(() => button('Create workspace').focus());
  shell.replies(LIST, workspacesRead(NORTHWIND));

  await act(() => shell.frame(membershipCreated(NORTHWIND.id)));

  expect(await screen.findByRole('button', { name: 'Northwind, switch workspace' })).toBeDefined();
  await waitFor(() => expect(document.activeElement).toBe(control()));
});
