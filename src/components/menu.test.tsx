import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { closedFading, focusComesBackTo } from '../../tests/window/controls';
import { draw } from '../../tests/window/draw';
import { buttonVariants, Dropdown, Input, Label, Popover, TextField } from './index';

/** The button that opens the menu of {@link drawn}, and its first row. */
const button = (): HTMLElement => screen.getByRole('button', { name: 'Actions' });
const first = () => screen.findByRole('menuitem', { name: 'Rename' });

/** Draws a menu of two rows, `Rename` and `Delete`. */
function drawn(): void {
  draw(
    <Dropdown>
      <Dropdown.Trigger className={buttonVariants()}>Actions</Dropdown.Trigger>
      <Dropdown.Popover>
        <Dropdown.Menu>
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
