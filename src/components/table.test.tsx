import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { aFrameDrawn, focusComesBackTo } from '../../tests/window/controls';
import { draw, undraw } from '../../tests/window/draw';
import { buttonVariants, Dropdown, Label, Table } from './index';

/** A menu of the actions `Rename` and `Delete`, which the button `Actions for <name>` opens. */
function actionsMenu(name: string) {
  return (
    <Dropdown>
      <Dropdown.Trigger className={buttonVariants()} aria-label={`Actions for ${name}`}>
        Actions
      </Dropdown.Trigger>
      <Dropdown.Popover>
        <Dropdown.Menu>
          {['Rename', 'Delete'].map((words) => (
            <Dropdown.Item key={words} id={words} textValue={words}>
              <Label>{words}</Label>
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

/**
 * A table of the files `names`, between the buttons `Before` and `After`: each row has the disabled
 * button `Share` and the menu of its actions, but those of `without`, which have no control.
 */
function filesTable(names: readonly string[], without: readonly string[] = []) {
  return (
    <>
      <button type="button">Before</button>
      <Table>
        <Table.Content aria-label="Files">
          <Table.Header>
            <Table.Column isRowHeader={true}>Name</Table.Column>
            <Table.Column>Actions</Table.Column>
          </Table.Header>
          <Table.Body>
            {names.map((name) => (
              <Table.Row key={name} id={name} textValue={name}>
                <Table.Cell>{name}</Table.Cell>
                <Table.Cell>
                  {without.includes(name) ? (
                    'None'
                  ) : (
                    <>
                      <button type="button" disabled={true}>
                        Share
                      </button>
                      {actionsMenu(name)}
                    </>
                  )}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Content>
      </Table>
      <button type="button">After</button>
    </>
  );
}

/** What has focus: a row, by its name, or a button, by its name. */
function focused(): string {
  const element = document.activeElement;
  const row = element?.getAttribute('role') === 'row';
  return row ? `row ${element.getAttribute('aria-label') ?? element.textContent}` : nameOf(element);
}

/** The name of the button `element`, or its words. */
function nameOf(element: Element | null): string {
  return element?.getAttribute('aria-label') ?? element?.textContent ?? '';
}

/** What has focus after each of `count` presses of Tab, or of Shift+Tab where `shift` is true. */
async function walked(count: number, shift = false): Promise<string[]> {
  const stops: string[] = [];
  for (let press = 0; press < count; press += 1) {
    await userEvent.tab({ shift });
    stops.push(focused());
  }
  return stops;
}

/** The button that opens the menu of the file `name`. */
const menuOf = (name: string) => screen.getByRole('button', { name: `Actions for ${name}` });

test('components_047_tab_walks_from_the_first_row_to_each_control_of_the_rows_and_out_and_shift_tab_back', async () => {
  draw(filesTable(['report', 'logo', 'notes']));
  act(() => screen.getByRole('button', { name: 'Before' }).focus());

  expect(await walked(4)).toEqual([
    expect.stringMatching(/^row report/),
    'Actions for report',
    'Actions for logo',
    'Actions for notes',
  ]);
  expect(await walked(4, true)).toEqual([
    'Actions for logo',
    'Actions for report',
    expect.stringMatching(/^row report/),
    'Before',
  ]);
  await walked(4);
  expect(await walked(1)).toEqual(['After']);
});

test('components_047_shift_tab_from_the_first_control_goes_to_its_own_row_under_one_that_holds_none', async () => {
  draw(filesTable(['budget', 'report'], ['budget']));
  act(() => screen.getByRole('button', { name: 'Before' }).focus());
  expect(await walked(2)).toEqual([expect.stringMatching(/^row budget/), 'Actions for report']);

  expect(await walked(1, true)).toEqual([expect.stringMatching(/^row report/)]);
});

test('components_047_from_a_row_that_the_arrows_reached_tab_goes_to_its_own_control', async () => {
  draw(filesTable(['report', 'logo', 'notes']));
  act(() => screen.getByRole('button', { name: 'Before' }).focus());
  await userEvent.tab();
  await userEvent.keyboard('{ArrowDown}');

  expect(await walked(2)).toEqual(['Actions for logo', 'Actions for notes']);
});

test('components_047_from_a_row_under_the_first_shift_tab_goes_to_the_control_of_the_row_above', async () => {
  draw(filesTable(['report', 'logo']));
  act(() => screen.getByRole('button', { name: 'Before' }).focus());
  await userEvent.tab();
  await userEvent.keyboard('{ArrowDown}');
  expect(focused()).toMatch(/^row logo/);

  expect(await walked(2, true)).toEqual(['Actions for report', expect.stringMatching(/^row report/)]);
});

test('components_047_tab_stops_at_a_link_a_field_and_what_has_the_role_of_a_button_in_a_row_too', async () => {
  draw(
    <Table>
      <Table.Content aria-label="Files">
        <Table.Header>
          <Table.Column isRowHeader={true}>Name</Table.Column>
        </Table.Header>
        <Table.Body>
          <Table.Row id="report" textValue="report">
            <Table.Cell>
              {/* biome-ignore lint/a11y/useSemanticElements: what the table finds by its role */}
              <span role="button" tabIndex={0}>
                Share
              </span>
              <a href="https://example.com/">Open</a>
              <input aria-label="Rename" />
              <button type="button">Delete</button>
            </Table.Cell>
          </Table.Row>
        </Table.Body>
      </Table.Content>
    </Table>,
  );
  await userEvent.tab();
  expect(focused()).toMatch(/^row/);

  expect(await walked(4)).toEqual(['Share', 'Open', 'Rename', 'Delete']);
});

test('components_047_a_table_whose_rows_hold_no_control_is_one_stop', async () => {
  draw(filesTable(['report', 'logo'], ['report', 'logo']));
  act(() => screen.getByRole('button', { name: 'Before' }).focus());

  expect(await walked(2)).toEqual([expect.stringMatching(/^row report/), 'After']);
  expect(await walked(2, true)).toEqual([expect.stringMatching(/^row report/), 'Before']);
});

test('components_047_shift_tab_comes_into_the_rows_at_a_row_that_had_the_focus_last_and_that_no_control_follows', async () => {
  draw(filesTable(['report', 'logo'], ['logo']));
  act(() => screen.getByRole('button', { name: 'Before' }).focus());
  await userEvent.tab();
  await userEvent.keyboard('{ArrowDown}');
  act(() => screen.getByRole('button', { name: 'After' }).focus());

  expect(await walked(2, true)).toEqual([expect.stringMatching(/^row logo/), 'Actions for report']);
});

test('components_048_focus_comes_back_to_the_control_of_a_row_whose_menu_closes', async () => {
  draw(filesTable(['report', 'logo']));
  await userEvent.click(menuOf('logo'));
  await screen.findByRole('menu');

  await userEvent.keyboard('{Escape}');

  await focusComesBackTo(() => menuOf('logo'));
});

test('components_048_focus_comes_back_so_too_where_tab_went_to_the_control_and_a_key_opened_the_menu', async () => {
  draw(filesTable(['report', 'logo', 'notes']));
  act(() => screen.getByRole('button', { name: 'Before' }).focus());
  expect((await walked(3)).at(-1)).toBe('Actions for logo');
  await userEvent.keyboard('{Enter}');
  await screen.findByRole('menu');

  await userEvent.keyboard('{Escape}');

  await focusComesBackTo(() => menuOf('logo'));
  await aFrameDrawn();
  await aFrameDrawn();
  expect(focused()).toBe('Actions for logo');
});

test('components_057_a_control_keeps_the_focus_as_another_row_goes', async () => {
  const drawn = draw(filesTable(['report', 'logo', 'notes']));
  act(() => screen.getByRole('button', { name: 'Before' }).focus());
  await walked(3);

  drawn.redraw(filesTable(['logo', 'notes']));
  await aFrameDrawn();

  expect(focused()).toBe('Actions for logo');
});

test('components_057_what_took_the_focus_as_a_control_went_keeps_it_as_rows_go', async () => {
  const drawn = draw(filesTable(['report', 'logo', 'notes']));
  act(() => screen.getByRole('button', { name: 'Before' }).focus());
  await walked(3);
  drawn.redraw(filesTable(['report', 'logo', 'notes'], ['logo']));
  act(() => screen.getByRole('button', { name: 'After' }).focus());

  drawn.redraw(filesTable(['report', 'notes']));
  await aFrameDrawn();

  expect(focused()).toBe('After');
});

test('components_047_shift_tab_comes_into_the_rows_at_the_last_control_whatever_had_the_focus_before', async () => {
  for (const stops of [0, 1, 2, 4]) {
    draw(filesTable(['report', 'logo', 'notes']));
    act(() => screen.getByRole('button', { name: 'Before' }).focus());
    await walked(stops);

    act(() => screen.getByRole('button', { name: 'After' }).focus());

    expect(await walked(2, true)).toEqual(['Actions for notes', 'Actions for logo']);
    undraw();
  }
});

test('components_057_a_table_that_has_gone_hears_no_more_of_the_focus', () => {
  draw(filesTable(['report']));
  const table = screen.getByRole('grid');
  const told = vi.fn();
  undraw();
  table.addEventListener('focusout', told);
  draw(<button type="button">Elsewhere</button>);

  act(() => screen.getByRole('button', { name: 'Elsewhere' }).focus());

  expect(told).not.toHaveBeenCalled();
});
