import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { focusComesBackTo } from '../../tests/window/controls';
import { draw } from '../../tests/window/draw';
import { buttonVariants, Dropdown, Label } from './index';

test('components_049_a_menu_opens_with_focus_on_its_first_row_by_a_pointer_as_by_a_key', async () => {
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
  const button = (): HTMLElement => screen.getByRole('button', { name: 'Actions' });
  const first = () => screen.findByRole('menuitem', { name: 'Rename' });
  await userEvent.click(button());
  expect(document.activeElement).toBe(await first());
  await userEvent.keyboard('{Escape}');
  await focusComesBackTo(button);

  await userEvent.keyboard('{Enter}');

  expect(document.activeElement).toBe(await first());
});
