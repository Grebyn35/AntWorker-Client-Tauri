import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { aFrameDrawn, closedFading, focusComesBackTo } from '../../tests/window/controls';
import { draw, undraw } from '../../tests/window/draw';
import { buttonVariants, Dropdown, Input, Label, Popover, TextField } from './index';

/** The button that opens the menu of {@link drawn}, and its first row. */
const button = (): HTMLElement => screen.getByRole('button', { name: 'Actions' });
const first = () => screen.findByRole('menuitem', { name: 'Rename' });

/** Draws a menu of two rows, `Rename` and `Delete`, of which the one of the ID `ticked` is ticked, where one is given. */
function drawn(ticked?: string): void {
  draw(
    <Dropdown>
      <Dropdown.Trigger className={buttonVariants()}>Actions</Dropdown.Trigger>
      <Dropdown.Popover>
        <Dropdown.Menu {...(ticked === undefined ? {} : { selectionMode: 'single', selectedKeys: [ticked] })}>
          <Dropdown.Item id="rename" textValue="Rename">
            <Label>Rename</Label>
          </Dropdown.Item>
          <Dropdown.Item id="delete" textValue="Delete">
            <Label>Delete</Label>
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>,
  );
}

test('components_049_a_menu_opens_with_focus_on_its_first_row_by_a_pointer_as_by_a_key', async () => {
  drawn();
  await userEvent.click(button());
  expect(document.activeElement).toBe(await first());
  await userEvent.keyboard('{Escape}');
  await focusComesBackTo(button);

  await userEvent.keyboard('{Enter}');

  expect(document.activeElement).toBe(await first());
});

test('components_049_a_menu_opens_so_too_where_another_row_is_ticked_and_where_it_opens_again_while_it_fades_out', async () => {
  drawn('delete');
  const rename = () => screen.findByRole('menuitemradio', { name: 'Rename' });
  await userEvent.click(button());
  await aFrameDrawn();
  expect(document.activeElement).toBe(await rename());
  const faded = await closedFading(() => userEvent.keyboard('{Escape}'));

  await userEvent.click(button());
  await faded();

  expect(document.activeElement).toBe(await rename());
  await userEvent.keyboard('{ArrowDown}');
  expect(document.activeElement?.textContent).toBe('Delete');
});

test('components_058_a_row_that_enter_space_or_the_pointer_chooses_closes_the_menu_also_where_one_is_ticked', async () => {
  for (const ticked of [undefined, 'delete', 'rename']) {
    for (const chooses of [
      () => userEvent.keyboard('{Enter}'),
      () => userEvent.keyboard(' '),
      () => userEvent.click(screen.getByText('Rename')),
    ]) {
      drawn(ticked);
      await userEvent.click(button());
      await waitFor(() => expect(document.activeElement?.textContent).toBe('Rename'));

      await chooses();

      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
      undraw();
    }
  }
});

test('components_056_a_menu_that_opens_again_while_it_fades_out_has_focus_on_its_first_row', async () => {
  drawn();
  await userEvent.click(button());
  await waitFor(() => expect(document.activeElement?.textContent).toBe('Rename'));
  await userEvent.keyboard('{ArrowDown}');
  const faded = await closedFading(() => userEvent.keyboard('{Escape}'));

  await userEvent.click(button());

  await waitFor(() => expect(document.activeElement?.textContent).toBe('Rename'));
  await faded();
  expect(document.activeElement).toBe(await first());
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
});

test('components_056_a_popover_that_opens_again_while_it_fades_out_is_drawn_anew', async () => {
  draw(
    <Popover>
      <Popover.Trigger className={buttonVariants()}>Actions</Popover.Trigger>
      <Popover.Content>
        <Popover.Dialog aria-label="Words">
          <TextField name="words" purpose={null} autoFocus>
            <Label>Words</Label>
            <Input />
          </TextField>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>,
  );
  const field = (): HTMLInputElement => screen.getByRole('textbox', { name: 'Words' });
  await userEvent.click(button());
  await waitFor(() => expect(document.activeElement).toBe(field()));
  await userEvent.keyboard('zoe');
  const faded = await closedFading(() => userEvent.keyboard('{Escape}'));

  await userEvent.click(button());

  await waitFor(() => expect(document.activeElement).toBe(field()));
  expect(field().value).toBe('');
  await faded();
});

test('components_032_a_click_on_a_menus_button_that_works_moves_no_focus_and_opens_nothing', async () => {
  draw(
    <>
      <button type="button">Before</button>
      <Dropdown>
        <Dropdown.Trigger className={buttonVariants()} isPending>
          Actions
        </Dropdown.Trigger>
        <Dropdown.Popover>
          <Dropdown.Menu>
            <Dropdown.Item textValue="Rename">Rename</Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>
    </>,
  );
  await userEvent.tab();
  const before = screen.getByRole('button', { name: 'Before' });
  expect(document.activeElement).toBe(before);

  await userEvent.click(button());

  expect(document.activeElement).toBe(before);
  expect(screen.queryByRole('menu')).toBeNull();
});
