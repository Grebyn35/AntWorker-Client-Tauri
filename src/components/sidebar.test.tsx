import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { draw } from '../../tests/window/draw';
import {
  expectAccessible,
  expectInOrder,
  focusByKeyboard,
  pressByKey,
  tabTo,
  tooltip,
} from '../../tests/window/page';
import { expectFolded, hiddenByTheStylesheet, workspaceSidebar } from '../../tests/window/sidebar';
import { Sidebar } from './index';

afterEach(() => {
  vi.restoreAllMocks();
});

test('components_023_a_press_of_the_collapse_button_folds_the_sidebar_and_the_next_unfolds_it', async () => {
  const changed = vi.fn();
  const { root } = draw(workspaceSidebar({ onCollapsedChange: changed }));
  expectFolded(false);

  await userEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
  expectFolded(true);
  expect(changed).toHaveBeenLastCalledWith(true);
  await expectAccessible(root);

  await userEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }));
  expectFolded(false);
  expect(changed).toHaveBeenLastCalledWith(false);
});

test('components_023_enter_and_space_on_the_collapse_button_fold_and_unfold_the_sidebar', async () => {
  const changed = vi.fn();
  draw(workspaceSidebar({ onCollapsedChange: changed }));
  await pressByKey(screen.getByRole('button', { name: 'Collapse sidebar' }));
  expectFolded(true);
  expect(changed).toHaveBeenLastCalledWith(true);

  await userEvent.keyboard(' ');
  expectFolded(false);
  expect(changed).toHaveBeenLastCalledWith(false);
});

test('components_023_a_sidebar_that_a_screen_holds_folds_and_unfolds_once_the_screen_says_so', async () => {
  const changed = vi.fn();
  const { redraw } = draw(workspaceSidebar({ collapsed: false, onCollapsedChange: changed }));

  await userEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
  expect(changed).toHaveBeenLastCalledWith(true);
  expectFolded(false);

  redraw(workspaceSidebar({ collapsed: true, onCollapsedChange: changed }));
  expectFolded(true);
  await userEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }));
  expect(changed).toHaveBeenLastCalledWith(false);
  expectFolded(true);

  redraw(workspaceSidebar({ collapsed: false, onCollapsedChange: changed }));
  expectFolded(false);
});

test('components_023_a_sidebar_folds_not_by_itself_as_when_the_window_narrows', () => {
  // From the width in which the window opens to its smallest (SHELL-001).
  const width = vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1280);
  draw(workspaceSidebar());

  width.mockReturnValue(1100);
  act(() => {
    window.dispatchEvent(new Event('resize'));
  });

  expectFolded(false);
});

test('components_024_the_collapse_button_is_named_and_shows_its_name_in_a_tooltip_at_once_on_keyboard_focus', async () => {
  const { root } = draw(workspaceSidebar());
  expect(tooltip()).toBeNull();

  await tabTo(screen.getByRole('button', { name: 'Collapse sidebar' }));
  expect(tooltip()).toBe('Collapse sidebar');
  await expectAccessible(root);

  await userEvent.keyboard('{Enter}');
  await focusByKeyboard(screen.getByRole('button', { name: 'Expand sidebar' }));
  expect(tooltip()).toBe('Expand sidebar');
});

/**
 * Hides what `sidebar.css` hides ({@link hiddenByTheStylesheet}), such as the words of the rail. A
 * control of the rail is then named by what names it apart from its words.
 */
function hideWordsAsTheRailDoes(): void {
  const hidden = hiddenByTheStylesheet();
  if (hidden.length === 0) {
    throw new Error('sidebar.css hides nothing of the sidebar that is drawn');
  }
  for (const words of hidden) {
    words.style.visibility = 'hidden';
  }
}

test('components_024_on_the_rail_each_item_is_named_by_its_words_and_shows_them_in_a_tooltip', async () => {
  const { root } = draw(workspaceSidebar({ defaultCollapsed: true }));
  hideWordsAsTheRailDoes();

  await tabTo(screen.getByRole('link', { name: 'Members' }));
  expect(tooltip()).toBe('Members');
  await expectAccessible(root);

  await tabTo(screen.getByRole('link', { name: 'Files' }));
  expect(tooltip()).toBe('Files');
});

test('components_024_an_item_that_shows_its_words_shows_no_tooltip', async () => {
  draw(workspaceSidebar());

  await tabTo(screen.getByRole('link', { name: 'Members' }));

  expect(tooltip()).toBeNull();
});

test('components_024_on_the_rail_the_workspace_shows_its_name_in_a_tooltip_and_is_named_by_it_where_a_screen_names_it_not', async () => {
  draw(workspaceSidebar({ defaultCollapsed: true }));
  hideWordsAsTheRailDoes();
  await tabTo(screen.getByRole('button', { name: 'Acme' }));
  expect(tooltip()).toBe('Acme');

  draw(workspaceSidebar({ defaultCollapsed: true, workspace: 'Acme, switch workspace' }));
  hideWordsAsTheRailDoes();
  await tabTo(screen.getByRole('button', { name: 'Acme, switch workspace' }));
  expect(tooltip()).toBe('Acme');

  draw(workspaceSidebar({ workspace: 'Acme, switch workspace' }));
  await tabTo(screen.getByRole('button', { name: 'Acme, switch workspace' }));
  expect(tooltip()).toBeNull();
});

test('components_024_the_action_is_named_by_its_aria_label_and_shows_its_title_in_a_tooltip', async () => {
  const { root } = draw(workspaceSidebar());

  await tabTo(screen.getByRole('button', { name: 'Notifications, 2 waiting' }));

  expect(tooltip()).toBe('Notifications');
  await expectAccessible(root);
});

test('components_024_an_action_with_no_title_shows_its_aria_label_in_a_tooltip', async () => {
  draw(
    <Sidebar>
      <Sidebar.Footer>
        <Sidebar.Action icon="Bell" aria-label="Notifications" />
      </Sidebar.Footer>
    </Sidebar>,
  );

  await tabTo(screen.getByRole('button', { name: 'Notifications' }));

  expect(tooltip()).toBe('Notifications');
});

test('components_024_an_action_that_a_screen_names_by_its_title_alone_is_named_by_it_and_shows_it_in_a_tooltip', async () => {
  draw(
    <Sidebar>
      <Sidebar.Footer>
        <Sidebar.Action icon="Bell" title="Notifications" />
      </Sidebar.Footer>
    </Sidebar>,
  );

  await tabTo(screen.getByRole('button', { name: 'Notifications' }));

  expect(tooltip()).toBe('Notifications');
});

test('components_024_an_action_that_a_screen_names_by_another_element_keeps_that_name_and_shows_its_title', async () => {
  draw(
    <Sidebar>
      <span id="waiting">What waits for you</span>
      <Sidebar.Footer>
        <Sidebar.Action icon="Bell" aria-labelledby="waiting" title="Notifications" />
      </Sidebar.Footer>
    </Sidebar>,
  );

  await tabTo(screen.getByRole('button', { name: 'What waits for you' }));

  expect(tooltip()).toBe('Notifications');
});

test('components_024_the_collapse_button_that_a_screen_names_shows_that_name_in_its_tooltip', async () => {
  draw(
    <Sidebar>
      <Sidebar.Header>
        <Sidebar.CollapseButton aria-label="Fold the sidebar" />
      </Sidebar.Header>
    </Sidebar>,
  );

  await tabTo(screen.getByRole('button', { name: 'Fold the sidebar' }));

  expect(tooltip()).toBe('Fold the sidebar');
});

test('components_024_a_title_that_a_screen_gives_a_control_is_its_tooltip_wherever_the_sidebar_is', async () => {
  draw(
    <Sidebar>
      <Sidebar.Header>
        <Sidebar.Workspace name="Acme" title="Switch workspace" />
        <Sidebar.CollapseButton title="Fold" />
      </Sidebar.Header>
      <Sidebar.Section aria-label="Workspace">
        <Sidebar.Item icon="Group" href="#members" title="The people of Acme">
          Members
        </Sidebar.Item>
      </Sidebar.Section>
      <Sidebar.Footer>
        <Sidebar.Account name="Olivia Owner" title="Your account" chevron={false} />
      </Sidebar.Footer>
    </Sidebar>,
  );

  await tabTo(screen.getByRole('button', { name: 'Acme' }));
  expect(tooltip()).toBe('Switch workspace');

  await tabTo(screen.getByRole('button', { name: 'Collapse sidebar' }));
  expect(tooltip()).toBe('Fold');

  await tabTo(screen.getByRole('link', { name: 'Members' }));
  expect(tooltip()).toBe('The people of Acme');

  await tabTo(screen.getByRole('button', { name: /Olivia Owner/ }));
  expect(tooltip()).toBe('Your account');
});

test('components_024_on_the_rail_the_controls_that_a_screen_names_or_gives_what_they_show_keep_those_names_and_an_item_whose_words_are_no_text_shows_no_tooltip', async () => {
  draw(
    <Sidebar defaultCollapsed={true}>
      <Sidebar.Header>
        <Sidebar.Workspace name="Acme">
          <span>Our place</span>
        </Sidebar.Workspace>
      </Sidebar.Header>
      <Sidebar.Section aria-label="Workspace">
        <Sidebar.Item icon="Group" href="#members" aria-label="Members of Acme">
          Members
        </Sidebar.Item>
        <Sidebar.Item icon="Folder" href="#files" aria-label="Files">
          <strong>Files</strong>
        </Sidebar.Item>
      </Sidebar.Section>
      <Sidebar.Footer>
        <Sidebar.Account name="Olivia Owner" aria-label="Olivia Owner, account menu" chevron={false} />
        <Sidebar.Account name="Omar Admin">
          <span>Your place</span>
        </Sidebar.Account>
      </Sidebar.Footer>
    </Sidebar>,
  );
  hideWordsAsTheRailDoes();

  await tabTo(screen.getByRole('button', { name: 'Our place' }));
  expect(tooltip()).toBe('Acme');

  await tabTo(screen.getByRole('link', { name: 'Members of Acme' }));
  expect(tooltip()).toBe('Members');

  await tabTo(screen.getByRole('link', { name: 'Files' }));
  expect(tooltip()).toBeNull();

  await tabTo(screen.getByRole('button', { name: 'Olivia Owner, account menu' }));
  expect(tooltip()).toBe('Olivia Owner');

  // A workspace's control and an account that a screen gives what they show are named by that,
  // and not by the name, which their tooltips show.
  await tabTo(screen.getByRole('button', { name: 'Your place' }));
  expect(tooltip()).toBe('Omar Admin');
});

test('components_024_a_collapse_button_that_a_screen_names_by_another_element_keeps_that_name_and_shows_its_title', async () => {
  draw(
    <Sidebar>
      <span id="fold-words">Fold the panel</span>
      <Sidebar.Header>
        <Sidebar.CollapseButton aria-labelledby="fold-words" title="Fold" />
      </Sidebar.Header>
    </Sidebar>,
  );

  await tabTo(screen.getByRole('button', { name: 'Fold the panel' }));

  expect(tooltip()).toBe('Fold');
});

test('components_024_on_the_rail_a_title_that_a_screen_gives_is_the_tooltip_in_the_place_of_the_words', async () => {
  draw(
    <Sidebar defaultCollapsed={true}>
      <Sidebar.Header>
        <Sidebar.Workspace name="Acme" title="Switch workspace" />
      </Sidebar.Header>
      <Sidebar.Section aria-label="Workspace">
        <Sidebar.Item icon="Group" href="#members" title="The people of Acme">
          Members
        </Sidebar.Item>
      </Sidebar.Section>
      <Sidebar.Footer>
        <Sidebar.Account name="Olivia Owner" title="Your account" chevron={false} />
      </Sidebar.Footer>
    </Sidebar>,
  );
  hideWordsAsTheRailDoes();

  await tabTo(screen.getByRole('button', { name: 'Acme' }));
  expect(tooltip()).toBe('Switch workspace');

  await tabTo(screen.getByRole('link', { name: 'Members' }));
  expect(tooltip()).toBe('The people of Acme');

  await tabTo(screen.getByRole('button', { name: 'Olivia Owner' }));
  expect(tooltip()).toBe('Your account');
});

test('components_024_on_the_rail_the_account_shows_its_name_in_a_tooltip_and_is_named_by_it_where_a_screen_names_it_not', async () => {
  draw(
    <Sidebar defaultCollapsed={true}>
      <Sidebar.Footer>
        <Sidebar.Account name="Olivia Owner" chevron={false} />
      </Sidebar.Footer>
    </Sidebar>,
  );
  hideWordsAsTheRailDoes();

  await tabTo(screen.getByRole('button', { name: 'Olivia Owner' }));

  expect(tooltip()).toBe('Olivia Owner');
});

test('components_024_the_account_that_shows_its_name_shows_no_tooltip', async () => {
  draw(
    <Sidebar>
      <Sidebar.Footer>
        <Sidebar.Account name="Olivia Owner" chevron={false} />
      </Sidebar.Footer>
    </Sidebar>,
  );

  await tabTo(screen.getByRole('button', { name: /Olivia Owner/ }));

  expect(tooltip()).toBeNull();
});

test('components_037_a_section_with_a_label_or_a_name_is_a_navigation_named_by_its_name_or_by_its_label_of_text_which_a_screen_reader_doesn_t_hear', () => {
  draw(
    <Sidebar>
      <Sidebar.Section label="Workspace" aria-label="This workspace">
        <Sidebar.Item icon="Group">Members</Sidebar.Item>
      </Sidebar.Section>
      <Sidebar.Section label="Superadmin">
        <Sidebar.Item icon="Group">Workspaces</Sidebar.Item>
      </Sidebar.Section>
      <Sidebar.Section aria-label="The fork's own pages">
        <Sidebar.Item icon="Group">Reports</Sidebar.Item>
      </Sidebar.Section>
      <Sidebar.Section label={<span>Pinned</span>}>
        <Sidebar.Item icon="Group">Files</Sidebar.Item>
      </Sidebar.Section>
      <Sidebar.Section>
        <Sidebar.Item icon="Group">Settings</Sidebar.Item>
      </Sidebar.Section>
    </Sidebar>,
  );

  const sections = screen.getAllByRole('navigation');
  expect(sections.map((section) => section.getAttribute('aria-label'))).toEqual([
    'This workspace',
    'Superadmin',
    "The fork's own pages",
    null,
  ]);
  for (const [words, row] of [
    ['Workspace', 'Members'],
    ['Superadmin', 'Workspaces'],
    ['Pinned', 'Files'],
  ] as const) {
    const label = screen.getByText(words);
    expect(label.closest('[aria-hidden="true"]'), words).not.toBeNull();
    expectInOrder(label, screen.getByRole('button', { name: row }));
  }
  expect(screen.getByRole('button', { name: 'Settings' }).closest('nav')).toBeNull();
});
