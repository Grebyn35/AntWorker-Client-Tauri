import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { draw } from '../../tests/window/draw';
import { expectAccessible } from '../../tests/window/page';
import { Tabs } from './index';

/** The two pages of the workspace's people, as tabs of the variant `secondary`, as the boards draw them. */
const pages = [
  ['members', 'Members', 'The people of the workspace.'],
  ['invitations', 'Invitations', 'The invitations that wait.'],
] as const;

/** The tabs of `pages`, with the first chosen. */
function memberTabs() {
  return (
    <Tabs variant="secondary" defaultSelectedKey="members">
      <Tabs.List aria-label="Members">
        {pages.map(([id, words]) => (
          <Tabs.Tab key={id} id={id}>
            {words}
            <Tabs.Indicator />
          </Tabs.Tab>
        ))}
      </Tabs.List>
      {pages.map(([id, , panel]) => (
        <Tabs.Panel key={id} id={id}>
          {panel}
        </Tabs.Panel>
      ))}
    </Tabs>
  );
}

/** Fails unless the tab named `name` has focus, is the one chosen, and shows its panel alone. */
function expectOn(name: string): void {
  const tab = screen.getByRole('tab', { name });
  expect(document.activeElement).toBe(tab);
  expect(screen.getAllByRole('tab').filter((each) => each.getAttribute('aria-selected') === 'true')).toEqual([
    tab,
  ]);
  expect(screen.getByRole('tabpanel').textContent).toBe(pages.find(([, words]) => words === name)?.[2]);
}

test('components_022_right_and_left_move_to_the_next_tab_and_the_one_before_and_show_its_panel', async () => {
  const { root } = draw(memberTabs());
  await userEvent.tab();
  expectOn('Members');

  await userEvent.keyboard('{ArrowRight}');
  expectOn('Invitations');
  await expectAccessible(root);

  await userEvent.keyboard('{ArrowLeft}');
  expectOn('Members');
});
