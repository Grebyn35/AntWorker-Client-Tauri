import { fireEvent, screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, type ReactNode } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { closedFading } from '../../tests/window/controls';
import { draw, undraw } from '../../tests/window/draw';
import { AlertDialog, Button, Dropdown, Input, ListBox, Modal, Popover } from './index';

/** What a press, or the sending of a form, calls in the overlay of a test. */
const did = vi.fn();

afterEach(() => did.mockClear());

/** What a dialog or a popover of a test holds: a button, and a field in a form with a button that sends it. */
const HELD: ReactNode = (
  <>
    <Button onPress={() => did('press')}>Act</Button>
    <form
      onSubmit={(event) => {
        event.preventDefault();
        did('send');
      }}
    >
      <Input aria-label="Words" />
      <Button type="submit">Send</Button>
    </form>
  </>
);

/** Each overlay that holds what a screen gives it, open from the button `Open`. */
const HOLDERS: Readonly<Record<string, ReactNode>> = {
  dialog: (
    <Modal>
      <Button>Open</Button>
      <Modal.Backdrop>
        <Modal.Container>
          <Modal.Dialog aria-label="Held">{HELD}</Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  ),
  confirmation: (
    <AlertDialog>
      <Button>Open</Button>
      <AlertDialog.Backdrop isKeyboardDismissDisabled={false}>
        <AlertDialog.Container>
          <AlertDialog.Dialog aria-label="Held">{HELD}</AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </AlertDialog>
  ),
  popover: (
    <Popover>
      <Popover.Trigger>Open</Popover.Trigger>
      <Popover.Content>
        <Popover.Dialog aria-label="Held">{HELD}</Popover.Dialog>
      </Popover.Content>
    </Popover>
  ),
};

/** Opens the overlay that `overlay` draws, and gives the element that `find` finds in it. */
async function opened(overlay: ReactNode, find: () => HTMLElement): Promise<HTMLElement> {
  draw(overlay);
  await userEvent.click(screen.getByRole('button', { name: 'Open' }));
  await vi.waitFor(find);
  return find();
}

/** What a person does to a control that has a press: with the pointer, or with a key once it has focus. */
const PRESSES: readonly ((control: HTMLElement) => Promise<void>)[] = [
  (control) => userEvent.click(control),
  async (control) => {
    control.focus();
    await userEvent.keyboard('{Enter}');
  },
  async (control) => {
    control.focus();
    await userEvent.keyboard(' ');
  },
];

test('components_052_a_dialog_a_confirmation_and_a_popover_take_no_press_and_send_no_form_while_they_fade_out', async () => {
  for (const [name, overlay] of Object.entries(HOLDERS)) {
    const button = await opened(overlay, () => screen.getByRole('button', { name: 'Act' }));
    const send = screen.getByRole('button', { name: 'Send' });
    const field = screen.getByRole('textbox', { name: 'Words' });
    await userEvent.click(button);
    await userEvent.type(field, '{Enter}');
    expect(did.mock.calls, name).toEqual([['press'], ['send']]);

    const endTheFade = await closedFading(() => userEvent.keyboard('{Escape}'));
    for (const press of PRESSES) {
      await press(button);
      await press(send);
    }
    field.focus();
    await userEvent.keyboard('{Enter}');
    await endTheFade();

    expect(did, name).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('button', { name: 'Act' }), name).toBeNull();
    did.mockClear();
    undraw();
  }
});

/** A menu of one row, `Act`, which the button `Open` opens. */
const MENU: ReactNode = (
  <Dropdown>
    <Dropdown.Trigger>Open</Dropdown.Trigger>
    <Dropdown.Popover>
      <Dropdown.Menu aria-label="Actions">
        <Dropdown.Item id="act" textValue="Act" onAction={() => did('press')}>
          Act
        </Dropdown.Item>
      </Dropdown.Menu>
    </Dropdown.Popover>
  </Dropdown>
);

test('components_052_a_menu_runs_no_action_while_it_fades_out', async () => {
  const row = await opened(MENU, () => screen.getByRole('menuitem', { name: 'Act' }));

  const endTheFade = await closedFading(() => userEvent.click(row));
  expect(did).toHaveBeenCalledTimes(1);
  for (const press of PRESSES) {
    await press(row);
  }
  await endTheFade();

  expect(did).toHaveBeenCalledTimes(1);
});

/**
 * The pointer of a mouse that goes `way` on `target`, with the size and the pressure of a real one: React
 * Aria takes one without them, as `userEvent` gives, for a press that no pointer made, which it reads of the
 * click alone.
 */
async function mouseGoes(way: 'pointerDown' | 'pointerUp', target: HTMLElement): Promise<void> {
  await act(async () => {
    fireEvent[way](target, { pointerType: 'mouse', button: 0, width: 1, height: 1, pressure: 0.5 });
  });
}

/** Choices of one, `Act`, in a popover and in a menu, each open from the button `Open`, with the event by which a mouse chooses in it. */
const CHOICES = [
  [
    'pointerDown',
    'option',
    <Popover key="list">
      <Popover.Trigger>Open</Popover.Trigger>
      <Popover.Content>
        <Popover.Dialog aria-label="Held">
          <ListBox aria-label="Choices" selectionMode="single" onSelectionChange={() => did('choice')}>
            <ListBox.Item id="act" textValue="Act">
              Act
            </ListBox.Item>
          </ListBox>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>,
  ],
  [
    'pointerUp',
    'menuitemradio',
    <Dropdown key="menu">
      <Dropdown.Trigger>Open</Dropdown.Trigger>
      <Dropdown.Popover>
        <Dropdown.Menu aria-label="Choices" selectionMode="single" onSelectionChange={() => did('choice')}>
          <Dropdown.Item id="act" textValue="Act">
            Act
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>,
  ],
] as const;

test('components_052_a_choice_that_a_mouse_makes_as_it_goes_down_or_up_is_not_made_while_the_overlay_fades_out', async () => {
  for (const [way, role, overlay] of CHOICES) {
    for (const fades of [false, true]) {
      const choice = await opened(overlay, () => screen.getByRole(role, { name: 'Act' }));

      const endTheFade = await closedFading(() =>
        fades ? userEvent.keyboard('{Escape}') : Promise.resolve(),
      );
      await mouseGoes(way, choice);
      await endTheFade();

      expect(did.mock.calls.length > 0, `${role}, ${fades}`).toBe(!fades);
      did.mockClear();
      undraw();
    }
  }
});

test('components_052_a_field_of_a_dialog_that_fades_out_takes_the_other_keys', async () => {
  await opened(HOLDERS.dialog, () => screen.getByRole('button', { name: 'Act' }));
  const field = screen.getByRole('textbox', { name: 'Words' }) as HTMLInputElement;

  const endTheFade = await closedFading(() => userEvent.keyboard('{Escape}'));
  field.focus();
  await userEvent.keyboard('a');
  const typed = field.value;
  await endTheFade();

  expect(typed).toBe('a');
});

test('components_052_what_stands_outside_the_overlay_that_fades_out_takes_a_press', async () => {
  await opened(
    <>
      {HOLDERS.dialog}
      <Button onPress={() => did('outside')}>Outside</Button>
    </>,
    () => screen.getByRole('button', { name: 'Act' }),
  );
  const outside = within(document.body).getByRole('button', { name: 'Outside', hidden: true });

  const endTheFade = await closedFading(() => userEvent.keyboard('{Escape}'));
  await userEvent.click(outside);
  await endTheFade();

  expect(did.mock.calls).toEqual([['outside']]);
});
