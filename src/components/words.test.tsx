import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { draw } from '../../tests/window/draw';
import { expectAccessible, moveClock, pointerWithClock, tabTo, tooltip } from '../../tests/window/page';
import { screenDrawnToasts } from '../../tests/window/toasts';
import {
  AlertDialog,
  buttonVariants,
  EmptyState,
  Kbd,
  Modal,
  QrCode,
  SearchField,
  Sidebar,
  Spinner,
  Tabs,
  Toast,
  toast,
} from './index';

test('components_025_the_spinner_is_named_loading_where_a_screen_names_it_not', async () => {
  const { root, redraw } = draw(<Spinner />);
  expect(screen.getByRole('status', { name: 'Loading' })).toBeDefined();
  await expectAccessible(root);

  redraw(<Spinner aria-label="Signing in" />);
  expect(screen.getByRole('status', { name: 'Signing in' })).toBeDefined();
  expect(screen.queryByRole('status', { name: 'Loading' })).toBeNull();
});

/**
 * How a screen names a close button: by words of its own, by an element, and then with a `title`,
 * or not at all, with a `title` or none.
 */
type CloseName =
  | { readonly 'aria-label'?: string; readonly 'aria-labelledby'?: never; readonly title?: string }
  | { readonly 'aria-labelledby': string; readonly title: string };

/** A dialog that a button opens, whose close button a screen names as `name` says. */
function renameDialog(name: CloseName = {}) {
  return (
    <Modal>
      <Modal.Trigger className={buttonVariants()}>Rename</Modal.Trigger>
      <Modal.Backdrop>
        <Modal.Container>
          <Modal.Dialog>
            <Modal.CloseTrigger {...name} />
            <Modal.Header>
              <Modal.Heading>Rename the workspace</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <span id="leave-renaming">Leave renaming</span>
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

test('components_025_a_dialog_s_close_button_is_named_close_where_a_screen_names_it_by_no_element', async () => {
  draw(renameDialog());
  await userEvent.click(screen.getByRole('button', { name: 'Rename' }));
  expect(screen.getByRole('button', { name: 'Close' })).toBeDefined();
  await expectAccessible(screen.getByRole('dialog', { name: 'Rename the workspace' }));

  draw(renameDialog({ 'aria-labelledby': 'leave-renaming', title: 'Leave renaming' }));
  await userEvent.click(screen.getByRole('button', { name: 'Rename' }));
  expect(screen.getByRole('button', { name: 'Leave renaming' })).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();

  draw(renameDialog({ 'aria-label': 'Stop renaming' }));
  await userEvent.click(screen.getByRole('button', { name: 'Rename' }));
  expect(screen.getByRole('button', { name: 'Stop renaming' })).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
});

/** A confirmation that a button opens, whose close button a screen names as `name` says. */
function leaveConfirmation(name: CloseName = {}) {
  return (
    <AlertDialog>
      <AlertDialog.Trigger className={buttonVariants()}>Leave</AlertDialog.Trigger>
      <AlertDialog.Backdrop>
        <AlertDialog.Container>
          <AlertDialog.Dialog>
            <AlertDialog.CloseTrigger {...name} />
            <AlertDialog.Header>
              <AlertDialog.Heading>Leave Acme?</AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body>
              <span id="stay-in-acme">Stay in Acme</span>
            </AlertDialog.Body>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </AlertDialog>
  );
}

test('components_025_a_confirmation_s_close_button_is_named_close_where_a_screen_names_it_by_no_element', async () => {
  draw(leaveConfirmation());
  await userEvent.click(screen.getByRole('button', { name: 'Leave' }));
  expect(screen.getByRole('button', { name: 'Close' })).toBeDefined();
  await expectAccessible(screen.getByRole('alertdialog', { name: 'Leave Acme?' }));

  draw(leaveConfirmation({ 'aria-labelledby': 'stay-in-acme', title: 'Stay in Acme' }));
  await userEvent.click(screen.getByRole('button', { name: 'Leave' }));
  expect(screen.getByRole('button', { name: 'Stay in Acme' })).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();

  draw(leaveConfirmation({ 'aria-label': 'Keep my place' }));
  await userEvent.click(screen.getByRole('button', { name: 'Leave' }));
  expect(screen.getByRole('button', { name: 'Keep my place' })).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
});

/** Draws the region of the toasts, and shows a toast in it. */
function aToast(): void {
  draw(<Toast.Provider />);
  act(() => {
    toast('Workspace renamed');
  });
}

test('components_025_a_toast_s_close_button_is_named_close', async () => {
  aToast();

  expect(screen.getByRole('button', { name: 'Close' })).toBeDefined();
  await expectAccessible(screen.getByRole('region'));
});

test('components_031_the_close_button_of_a_toast_carries_a_tooltip_of_its_name_when_keyboard_focus_reaches_it', async () => {
  aToast();
  expect(tooltip()).toBeNull();

  await tabTo(screen.getByRole('button', { name: 'Close' }));

  expect(tooltip()).toBe('Close');
});

test('components_031_the_close_button_of_a_toast_that_a_screen_draws_carries_a_tooltip_of_its_name_when_keyboard_focus_reaches_it', async () => {
  draw(screenDrawnToasts());
  act(() => {
    toast('Workspace renamed');
  });
  expect(tooltip()).toBeNull();

  await tabTo(screen.getByRole('button', { name: 'Close' }));

  expect(tooltip()).toBe('Close');
});

test('components_025_the_empty_state_reads_no_results_found_where_a_screen_gives_it_nothing', async () => {
  const { root, redraw } = draw(<EmptyState />);
  expect(screen.getByText('No results found')).toBeDefined();
  await expectAccessible(root);

  redraw(<EmptyState>No members yet</EmptyState>);
  expect(screen.getByText('No members yet')).toBeDefined();
  expect(screen.queryByText('No results found')).toBeNull();
});

test('components_025_a_key_s_symbol_has_the_key_s_name_as_its_title_where_a_screen_gives_it_none', async () => {
  const { root, redraw } = draw(
    <Kbd>
      <Kbd.Abbr keyValue="command" />
      <Kbd.Abbr keyValue="shift" />
      <Kbd.Content>K</Kbd.Content>
    </Kbd>,
  );
  expect(screen.getByTitle('Command').textContent).toBe('⌘');
  expect(screen.getByTitle('Shift').textContent).toBe('⇧');
  await expectAccessible(root);

  redraw(
    <Kbd>
      <Kbd.Abbr keyValue="command" title="Command key" />
    </Kbd>,
  );
  expect(screen.getByTitle('Command key').textContent).toBe('⌘');
  expect(screen.queryByTitle('Command')).toBeNull();
});

test('components_025_each_key_s_symbol_has_the_key_s_name_as_its_title', () => {
  const names = {
    command: 'Command',
    shift: 'Shift',
    ctrl: 'Control',
    option: 'Option',
    enter: 'Enter',
    delete: 'Delete',
    escape: 'Escape',
    tab: 'Tab',
    capslock: 'Caps Lock',
    up: 'Up',
    right: 'Right',
    down: 'Down',
    left: 'Left',
    pageup: 'Page Up',
    pagedown: 'Page Down',
    home: 'Home',
    end: 'End',
    help: 'Help',
    space: 'Space',
    fn: 'Fn',
    win: 'Win',
    alt: 'Alt',
  } as const;
  const keys = Object.keys(names) as (keyof typeof names)[];
  draw(
    <Kbd>
      {keys.map((key) => (
        <Kbd.Abbr key={key} keyValue={key} />
      ))}
    </Kbd>,
  );

  for (const key of keys) {
    expect(screen.getByTitle(names[key]), key).toBeDefined();
  }
});

test('components_031_the_close_button_of_a_dialog_and_of_a_confirmation_carries_a_tooltip_of_its_title_or_else_of_its_name', async () => {
  const dialogs = [
    { page: renameDialog, opener: 'Rename', labelId: 'leave-renaming', labelWords: 'Leave renaming' },
    { page: leaveConfirmation, opener: 'Leave', labelId: 'stay-in-acme', labelWords: 'Stay in Acme' },
  ];
  for (const { page, opener, labelId, labelWords } of dialogs) {
    const cases: readonly [CloseName, string, string][] = [
      [{}, 'Close', 'Close'],
      [{ 'aria-label': 'Stop here' }, 'Stop here', 'Stop here'],
      [{ title: 'Close and forget' }, 'Close', 'Close and forget'],
      [{ 'aria-label': 'Stop here', title: 'Close and forget' }, 'Stop here', 'Close and forget'],
      [{ 'aria-labelledby': labelId, title: 'Go back' }, labelWords, 'Go back'],
    ];
    for (const [name, buttonName, words] of cases) {
      draw(page(name));
      await tabTo(screen.getByRole('button', { name: opener }));
      await userEvent.keyboard('{Enter}');
      await tabTo(screen.getByRole('button', { name: buttonName }));
      expect(tooltip(), `${opener} ${JSON.stringify(name)}`).toBe(words);
    }
  }
});

/** Tabs of a workspace's settings in a box that scrolls them, in a row or, where `column`, a column. */
function settingsTabs(column: boolean) {
  return (
    <Tabs orientation={column ? 'vertical' : 'horizontal'}>
      <Tabs.ListContainer>
        <Tabs.List aria-label="Settings">
          <Tabs.Tab id="general">General</Tabs.Tab>
          <Tabs.Tab id="members">Members</Tabs.Tab>
        </Tabs.List>
      </Tabs.ListContainer>
      <Tabs.Panel id="general">The workspace's name.</Tabs.Panel>
      <Tabs.Panel id="members">The workspace's people.</Tabs.Panel>
    </Tabs>
  );
}

/** The names of the page's buttons, in their order. */
function buttonNames(): string[] {
  return screen.getAllByRole('button').map((button) => button.getAttribute('aria-label') ?? '');
}

test('components_025_the_buttons_that_scroll_a_row_of_tabs_are_named_for_the_way_they_scroll', async () => {
  const { root, redraw } = draw(settingsTabs(false));
  expect(buttonNames()).toEqual(['Scroll tabs left', 'Scroll tabs right']);
  await expectAccessible(root);

  redraw(settingsTabs(true));
  expect(buttonNames()).toEqual(['Scroll tabs up', 'Scroll tabs down']);
});

test('components_031_each_button_that_scrolls_a_row_of_tabs_carries_a_tooltip_of_its_name_under_the_pointer', async () => {
  const { root, redraw } = draw(settingsTabs(false));
  const user = await pointerWithClock(root);
  for (const [column, names] of [
    [false, ['Scroll tabs left', 'Scroll tabs right']],
    [true, ['Scroll tabs up', 'Scroll tabs down']],
  ] as const) {
    redraw(settingsTabs(column));
    for (const name of names) {
      const button = screen.getByRole('button', { name });
      await user.hover(button);
      moveClock(1500);
      expect(tooltip()).toBe(name);
      await user.unhover(button);
      moveClock(1500);
      expect(tooltip()).toBeNull();
    }
  }
});

test('components_031_tab_reaches_the_tabs_and_no_button_that_scrolls_their_row_or_their_column', async () => {
  for (const [column, names] of [
    [false, ['Scroll tabs left', 'Scroll tabs right']],
    [true, ['Scroll tabs up', 'Scroll tabs down']],
  ] as const) {
    draw(settingsTabs(column));
    const reached: (Element | null)[] = [];
    for (let stop = 0; stop < 4; stop += 1) {
      await userEvent.tab();
      reached.push(document.activeElement);
    }

    expect(reached).toContain(screen.getByRole('tab', { name: 'General' }));
    for (const name of names) {
      expect(reached).not.toContain(screen.getByRole('button', { name }));
    }
  }
});

/** A search field that holds a search, as a screen draws one. */
function memberSearch() {
  return (
    <SearchField aria-label="Search members" defaultValue="Ada">
      <SearchField.Group>
        <SearchField.SearchIcon />
        <SearchField.Input />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}

test('components_031_the_button_that_clears_a_search_field_carries_a_tooltip_of_its_name_under_the_pointer_and_tab_reaches_it_not', async () => {
  const { root } = draw(memberSearch());
  const user = await pointerWithClock(root);
  const clear = screen.getByRole('button', { name: 'Clear search' });

  await user.hover(clear);
  moveClock(1500);
  expect(tooltip()).toBe('Clear search');

  const reached: (Element | null)[] = [];
  for (let stop = 0; stop < 3; stop += 1) {
    await user.tab();
    reached.push(document.activeElement);
  }
  expect(reached).toContain(screen.getByRole('searchbox', { name: 'Search members' }));
  expect(reached).not.toContain(clear);
});

test('components_025_a_toast_that_waits_shows_the_spinner_named_loading', async () => {
  draw(<Toast.Provider />);

  act(() => {
    toast.promise(new Promise<never>(() => undefined), {
      loading: 'Uploading',
      success: 'Uploaded',
      error: "Couldn't upload",
    });
  });

  expect(screen.getByText('Uploading')).toBeDefined();
  expect(screen.getByRole('status', { name: 'Loading' })).toBeDefined();
  await expectAccessible(screen.getByRole('region'));
});

test('components_025_the_sidebar_and_the_qr_code_are_named_sidebar_and_qr_code_where_a_screen_names_them_not', async () => {
  const { root } = draw(
    <div>
      <Sidebar />
      <QrCode value="otpauth://totp/Northwind:ava?secret=JBSWY3DPEHPK3PXP" />
    </div>,
  );

  expect(screen.getByRole('complementary', { name: 'Sidebar' })).toBeDefined();
  expect(screen.getByRole('img', { name: 'QR code' })).toBeDefined();
  await expectAccessible(root);
});

test('components_025_the_sidebar_and_the_qr_code_that_a_screen_names_take_its_names', async () => {
  const { root } = draw(
    <div>
      <Sidebar aria-label="Workspace navigation" />
      <QrCode
        value="otpauth://totp/Northwind:ava?secret=JBSWY3DPEHPK3PXP"
        aria-label="Scan to add Northwind"
      />
    </div>,
  );

  expect(screen.getByRole('complementary', { name: 'Workspace navigation' })).toBeDefined();
  expect(screen.getByRole('img', { name: 'Scan to add Northwind' })).toBeDefined();
  await expectAccessible(root);
});
