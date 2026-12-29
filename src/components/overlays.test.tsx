import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, type ReactNode } from 'react';
import { expect, test, vi } from 'vitest';
import { moveClock, personWithClock } from '../../tests/window/clock';
import { focusComesBackTo, pressByKey, tabTo } from '../../tests/window/controls';
import { draw } from '../../tests/window/draw';
import { expectAccessible, toastOf, tooltip } from '../../tests/window/page';
import {
  Button,
  buttonVariants,
  Dropdown,
  Input,
  Label,
  ListBox,
  Modal,
  Popover,
  SearchField,
  TextField,
  Toast,
  toast,
} from './index';

/** A popover of a plan's details, which a button opens. */
function planPopover() {
  return (
    <Popover>
      <Popover.Trigger className={buttonVariants()}>Plan details</Popover.Trigger>
      <Popover.Content placement="bottom start">
        <Popover.Dialog>
          <Popover.Heading>Team plan</Popover.Heading>
          <p>5 of 10 seats used.</p>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}

/** A menu of a member's actions, which the button `Member actions` opens. */
function memberMenu() {
  return (
    <Dropdown>
      <Dropdown.Trigger className={buttonVariants()} aria-label="Member actions">
        Actions
      </Dropdown.Trigger>
      <Dropdown.Popover placement="bottom start">
        <Dropdown.Menu>
          {['Edit role', 'Resend invite', 'Copy email', 'Remove from workspace'].map((words) => (
            <Dropdown.Item key={words} id={words} textValue={words}>
              <Label>{words}</Label>
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

/** The button that opens the menu of {@link memberMenu}. */
const memberActions = () => screen.getByRole('button', { name: 'Member actions' });

/** A dialog that invites someone, which a button opens, and which holds `inside`. */
function inviteDialog(inside: ReactNode = planPopover()) {
  return (
    <Modal>
      <Modal.Trigger className={buttonVariants()}>Invite people</Modal.Trigger>
      <Modal.Backdrop>
        <Modal.Container>
          <Modal.Dialog>
            <Modal.Header>
              <Modal.Heading>Invite someone to Acme</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <TextField purpose={null}>
                <Label>Email</Label>
                <Input />
              </TextField>
              {inside}
            </Modal.Body>
            <Modal.Footer>
              <Button slot="close">Cancel</Button>
              <Button variant="primary">Send invitation</Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

test('components_013_esc_closes_an_open_popover_and_focus_returns_to_its_control', async () => {
  draw(planPopover());
  await userEvent.click(screen.getByRole('button', { name: 'Plan details' }));
  await expectAccessible(screen.getByRole('dialog', { name: 'Team plan' }));

  await userEvent.keyboard('{Escape}');

  await focusComesBackTo(() => screen.getByRole('button', { name: 'Plan details' }));
});

test('components_013_esc_closes_an_open_menu_and_focus_returns_to_its_control', async () => {
  draw(memberMenu());
  await userEvent.click(memberActions());
  await expectAccessible(screen.getByRole('menu'));

  await userEvent.keyboard('{Escape}');

  expect(screen.queryByRole('menu')).toBeNull();
  await focusComesBackTo(memberActions);
});

test('components_013_esc_closes_the_topmost_of_a_popover_in_a_dialog_then_the_dialog', async () => {
  // React Aria gives focus back in the animation frame after a popover closes, and a dialog that
  // focused itself as it opened does so again half a second later where focus is on it or on the
  // page's body: the test moves the clock.
  const user = personWithClock();
  draw(inviteDialog());
  await user.click(screen.getByRole('button', { name: 'Invite people' }));
  await expectAccessible(screen.getByRole('dialog', { name: 'Invite someone to Acme' }));
  await user.click(screen.getByRole('button', { name: 'Plan details' }));
  await expectAccessible(screen.getByRole('dialog', { name: 'Team plan' }));

  await user.keyboard('{Escape}');
  moveClock(1000);
  expect(screen.queryByRole('dialog', { name: 'Team plan' })).toBeNull();
  expect(screen.getByRole('dialog', { name: 'Invite someone to Acme' })).toBeDefined();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Plan details' }));

  await user.keyboard('{Escape}');
  moveClock(1000);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Invite people' }));
});

test('components_013_esc_closes_the_tooltip_that_shows_of_a_dialog_s_close_alone_and_then_the_dialog', async () => {
  draw(inviteDialog(<Modal.CloseTrigger />));
  await userEvent.click(screen.getByRole('button', { name: 'Invite people' }));
  await tabTo(screen.getByRole('button', { name: 'Close' }));
  expect(tooltip()).toBe('Close');

  await userEvent.keyboard('{Escape}');
  expect(tooltip()).toBeNull();
  expect(screen.getByRole('dialog', { name: 'Invite someone to Acme' })).toBeDefined();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' }));

  await userEvent.keyboard('{Escape}');
  await focusComesBackTo(() => screen.getByRole('button', { name: 'Invite people' }));
});

test('components_013_esc_in_a_search_field_that_holds_words_empties_it_alone_and_then_closes_the_dialog', async () => {
  draw(
    inviteDialog(
      <SearchField aria-label="Search members">
        <SearchField.Group>
          <SearchField.Input />
        </SearchField.Group>
      </SearchField>,
    ),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Invite people' }));
  const field = screen.getByRole<HTMLInputElement>('searchbox', { name: 'Search members' });
  await userEvent.type(field, 'Ada');
  expect(field.value).toBe('Ada');

  await userEvent.keyboard('{Escape}');
  expect(field.value).toBe('');
  expect(screen.getByRole('dialog', { name: 'Invite someone to Acme' })).toBeDefined();

  await userEvent.keyboard('{Escape}');
  await focusComesBackTo(() => screen.getByRole('button', { name: 'Invite people' }));
});

test('components_014_tab_and_shift_tab_stay_inside_an_open_dialog', async () => {
  draw(inviteDialog(null));
  await userEvent.click(screen.getByRole('button', { name: 'Invite people' }));
  const inside = screen.getByRole('dialog', { name: 'Invite someone to Acme' });
  const stops: (Element | null)[] = [];

  for (let stop = 0; stop < 4; stop += 1) {
    await userEvent.tab();
    stops.push(document.activeElement);
  }
  for (let stop = 0; stop < 4; stop += 1) {
    await userEvent.tab({ shift: true });
    stops.push(document.activeElement);
  }

  expect(stops.every((element) => element !== null && element !== inside && inside.contains(element))).toBe(
    true,
  );
  expect(new Set(stops).size).toBeGreaterThan(1);
});

/** Fails unless the row named `name` of the menu or the list has focus. */
function expectOnRow(role: 'menuitem' | 'option', name: string): void {
  expect(document.activeElement).toBe(screen.getByRole(role, { name }));
}

/** Draws the menu of a member's actions, and opens it by the keys. */
async function openMenuByKey(): Promise<void> {
  draw(memberMenu());
  await pressByKey(memberActions());
}

test('components_051_the_line_between_two_rows_of_a_menu_is_a_separator_that_the_arrow_keys_pass_over', async () => {
  draw(
    <Dropdown>
      <Dropdown.Trigger>Actions</Dropdown.Trigger>
      <Dropdown.Popover>
        <Dropdown.Menu aria-label="Actions">
          <Dropdown.Item textValue="Copy">Copy</Dropdown.Item>
          <Dropdown.Separator />
          <Dropdown.Item textValue="Delete">Delete</Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Actions' }));
  const menu = await screen.findByRole('menu');

  await userEvent.keyboard('{ArrowDown}');

  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Delete' }));
  const [copy, line, remove] = [...menu.children];
  expect(line).toBe(within(menu).getByRole('separator'));
  expect([copy, remove].map((row) => row?.textContent)).toEqual(['Copy', 'Delete']);
  await expectAccessible(menu);
});

test('components_015_down_and_up_move_through_a_menus_rows', async () => {
  await openMenuByKey();
  expectOnRow('menuitem', 'Edit role');

  await userEvent.keyboard('{ArrowDown}');
  expectOnRow('menuitem', 'Resend invite');

  await userEvent.keyboard('{ArrowUp}');
  expectOnRow('menuitem', 'Edit role');
});

/**
 * Types `letters` in the open menu or the list, one after another, on a clock that stands still
 * meanwhile, and from one call of this in a test to the next.
 */
async function typeInTime(letters: string): Promise<void> {
  await personWithClock().keyboard(letters);
}

test('components_015_a_typed_letter_moves_to_the_next_row_of_a_menu_that_starts_with_it', async () => {
  await openMenuByKey();
  expectOnRow('menuitem', 'Edit role');

  await typeInTime('r');
  expectOnRow('menuitem', 'Resend invite');

  await typeInTime('r');
  expectOnRow('menuitem', 'Remove from workspace');
});

test('components_015_a_typed_letter_with_no_row_after_the_one_with_focus_moves_to_the_first_that_starts_with_it', async () => {
  await openMenuByKey();
  await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
  expectOnRow('menuitem', 'Remove from workspace');

  await userEvent.keyboard('e');

  expectOnRow('menuitem', 'Edit role');
});

test('components_015_letters_typed_one_after_another_move_to_the_row_whose_words_start_with_them_all', async () => {
  await openMenuByKey();
  expectOnRow('menuitem', 'Edit role');

  await typeInTime('rem');

  expectOnRow('menuitem', 'Remove from workspace');
});

test('components_015_a_letter_with_which_the_letters_typed_start_no_row_moves_nothing_and_the_next_starts_anew', async () => {
  await openMenuByKey();

  await typeInTime('rx');
  expectOnRow('menuitem', 'Resend invite');

  await typeInTime('c');
  expectOnRow('menuitem', 'Copy email');
});

/**
 * Has `open` open the menu or the list, then types `first`, moves the clock by `wait` milliseconds,
 * and types `second`, as a person does, with the clock in the test's hands, and gives the real
 * clock back.
 */
async function typeApart(open: () => Promise<void>, first: string, wait: number, second: string) {
  await open();
  const user = personWithClock();
  await user.keyboard(first);
  moveClock(wait);
  await user.keyboard(second);
  vi.useRealTimers();
}

test('components_015_a_letter_typed_within_a_second_of_the_last_adds_to_the_search_and_one_typed_a_second_after_starts_anew', async () => {
  await typeApart(openMenuByKey, 'r', 999, 'e');
  expectOnRow('menuitem', 'Resend invite');

  await typeApart(openMenuByKey, 'r', 1000, 'e');
  expectOnRow('menuitem', 'Edit role');
});

test('components_015_a_typed_letter_that_no_row_of_a_menu_starts_with_moves_nothing', async () => {
  await openMenuByKey();

  await userEvent.keyboard('v');

  expectOnRow('menuitem', 'Edit role');
});

/** A list of workspaces to choose from. */
function workspaceList() {
  return (
    <ListBox aria-label="Workspaces" selectionMode="single">
      {['Northwind', 'Acme Labs', 'Globex', 'Nordic'].map((name) => (
        <ListBox.Item key={name} id={name} textValue={name}>
          {name}
        </ListBox.Item>
      ))}
    </ListBox>
  );
}

/** Draws the list of workspaces, and gives it focus by Tab. */
async function tabToList(): Promise<void> {
  draw(workspaceList());
  await userEvent.tab();
}

test('components_016_down_and_up_move_through_a_list_of_choices', async () => {
  draw(workspaceList());
  await userEvent.tab();
  expectOnRow('option', 'Northwind');

  await userEvent.keyboard('{ArrowDown}');
  expectOnRow('option', 'Acme Labs');

  await userEvent.keyboard('{ArrowUp}');
  expectOnRow('option', 'Northwind');
});

test('components_016_a_typed_letter_moves_to_the_next_choice_that_starts_with_it', async () => {
  await tabToList();
  expectOnRow('option', 'Northwind');

  await userEvent.keyboard('n');

  expectOnRow('option', 'Nordic');
});

test('components_016_a_typed_letter_with_no_choice_after_the_one_with_focus_moves_to_the_first_that_starts_with_it', async () => {
  await tabToList();
  await typeInTime('n');
  expectOnRow('option', 'Nordic');

  await typeInTime('n');

  expectOnRow('option', 'Northwind');
});

test('components_016_letters_typed_one_after_another_move_to_the_choice_whose_words_start_with_them_all', async () => {
  await tabToList();
  expectOnRow('option', 'Northwind');

  await typeInTime('nort');

  expectOnRow('option', 'Northwind');
});

test('components_016_a_letter_with_which_the_letters_typed_start_no_choice_moves_nothing_and_the_next_starts_anew', async () => {
  await tabToList();

  await typeInTime('nx');
  expectOnRow('option', 'Nordic');

  await typeInTime('a');
  expectOnRow('option', 'Acme Labs');
});

test('components_016_a_letter_typed_within_a_second_of_the_last_adds_to_the_search_and_one_typed_a_second_after_starts_anew', async () => {
  await typeApart(tabToList, 'n', 999, 'g');
  expectOnRow('option', 'Nordic');

  await typeApart(tabToList, 'n', 1000, 'g');
  expectOnRow('option', 'Globex');
});

test('components_016_a_typed_letter_that_no_choice_starts_with_moves_nothing', async () => {
  await tabToList();

  await userEvent.keyboard('b');

  expectOnRow('option', 'Northwind');
});

test('components_018_a_toast_takes_no_focus_and_neither_alt_with_t_nor_f6_moves_focus_to_the_toasts', async () => {
  draw(
    <div>
      <Button>Rename</Button>
      <Toast.Provider />
    </div>,
  );
  await userEvent.tab();

  act(() => {
    toast('Workspace renamed', { description: 'Everyone will see the new name.' });
  });
  expect(screen.getByText('Workspace renamed')).toBeDefined();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Rename' }));

  for (const keys of ['{Alt>}t{/Alt}', '{F6}', '{Shift>}{F6}{/Shift}']) {
    await userEvent.keyboard(keys);
    expect(document.activeElement, keys).toBe(screen.getByRole('button', { name: 'Rename' }));
  }
});

test('components_019_while_a_dialog_is_open_a_screen_reader_reaches_no_control_of_the_window_under_it', async () => {
  draw(
    <div>
      <Button>Members</Button>
      {inviteDialog(null)}
    </div>,
  );

  await userEvent.click(screen.getByRole('button', { name: 'Invite people' }));
  expect(screen.getByRole('dialog', { name: 'Invite someone to Acme' })).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Members' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Invite people' })).toBeNull();

  await userEvent.keyboard('{Escape}');
  expect(screen.getByRole('button', { name: 'Members' })).toBeDefined();
});

test('components_019_while_a_dialog_is_open_a_screen_reader_reaches_a_popover_that_the_dialog_opened', async () => {
  draw(inviteDialog());
  await userEvent.click(screen.getByRole('button', { name: 'Invite people' }));

  await userEvent.click(screen.getByRole('button', { name: 'Plan details' }));

  expect(screen.getByRole('dialog', { name: 'Team plan' })).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Invite people' })).toBeNull();
});

/** Draws a control, the dialog of {@link inviteDialog} and the region of the toasts, as the window holds them. */
function drawWithToasts(): void {
  draw(
    <div>
      <Button>Members</Button>
      {inviteDialog(null)}
      <Toast.Provider />
    </div>,
  );
}

/** Shows a toast of `Workspace renamed`, which stays. */
async function showRenamed(): Promise<void> {
  await act(async () => {
    toast('Workspace renamed', { timeout: 0 });
  });
}

/** Fails unless a screen reader reaches the open dialog and the toast, and not `Members` under them. */
function expectDialogAndToastAlone(): void {
  expect(screen.getByRole('dialog', { name: 'Invite someone to Acme' })).toBeDefined();
  expect(toastOf('Workspace renamed')).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Members' })).toBeNull();
}

test('components_019_while_a_dialog_is_open_a_screen_reader_reaches_a_toast_that_showed_before_it_opened', async () => {
  drawWithToasts();
  await showRenamed();

  await userEvent.click(screen.getByRole('button', { name: 'Invite people' }));

  expectDialogAndToastAlone();
});

test('components_019_while_a_dialog_is_open_a_screen_reader_reaches_a_toast_that_comes_meanwhile', async () => {
  drawWithToasts();
  await userEvent.click(screen.getByRole('button', { name: 'Invite people' }));

  await showRenamed();

  expectDialogAndToastAlone();
});
