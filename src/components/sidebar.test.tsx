import { readFileSync } from 'node:fs';
import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { draw } from '../../tests/window/draw';
import { expectAccessible, tabTo, tooltip } from '../../tests/window/page';
import { Button, Popover, Sidebar } from './index';

/** How a sidebar is held: by a screen, with `collapsed`, or by itself, from `defaultCollapsed`. */
interface Held {
  readonly collapsed?: boolean;
  readonly defaultCollapsed?: boolean;
  readonly onCollapsedChange?: (collapsed: boolean) => void;
  /** The name that the screen gives the workspace's control, where it gives one. */
  readonly workspace?: string;
  /**
   * Whether the action is the screen's own trigger of a popover, which holds the action's label,
   * as the kit's README composes one, in place of `Sidebar.Action`.
   */
  readonly ownAction?: boolean;
}

/** The sidebar of a workspace, as the boards draw it: its control, two items, and its footer. */
function workspaceSidebar({ workspace, ownAction = false, ...held }: Held = {}) {
  return (
    <Sidebar {...held}>
      <Sidebar.Header>
        <Sidebar.Workspace name="Acme" {...(workspace === undefined ? {} : { 'aria-label': workspace })} />
        <Sidebar.CollapseButton />
      </Sidebar.Header>
      <Sidebar.Section aria-label="Workspace">
        <Sidebar.Item icon="Group" href="#members" current={true}>
          Members
        </Sidebar.Item>
        <Sidebar.Item icon="Folder" href="#files">
          Files
        </Sidebar.Item>
      </Sidebar.Section>
      <Sidebar.Spacer />
      <Sidebar.Footer>
        <Sidebar.Account name="Olivia Owner" aria-label="Olivia Owner, account menu" chevron={false} />
        {ownAction ? (
          <Popover>
            <Popover.Trigger className="sidebar__action" aria-label="Notifications, 2 waiting">
              <Sidebar.ActionLabel icon="Bell" count={2} />
            </Popover.Trigger>
            <Popover.Content>
              <Popover.Dialog>Nothing new</Popover.Dialog>
            </Popover.Content>
          </Popover>
        ) : (
          <Sidebar.Action icon="Bell" count={2} aria-label="Notifications, 2 waiting" title="Notifications" />
        )}
      </Sidebar.Footer>
    </Sidebar>
  );
}

/** Fails unless the collapse button says that the sidebar is folded, where `folded`, or unfolded. */
function expectFolded(folded: boolean): void {
  const button = screen.getByRole('button', { name: folded ? 'Expand sidebar' : 'Collapse sidebar' });
  expect(button.getAttribute('aria-expanded')).toBe(folded ? 'false' : 'true');
}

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
  await tabTo(screen.getByRole('button', { name: 'Collapse sidebar' }));

  await userEvent.keyboard('{Enter}');
  expectFolded(true);
  expect(changed).toHaveBeenLastCalledWith(true);

  await userEvent.keyboard(' ');
  expectFolded(false);
  expect(changed).toHaveBeenLastCalledWith(false);
});

test('components_023_a_sidebar_that_a_screen_holds_folds_once_the_screen_says_so', async () => {
  const changed = vi.fn();
  const { redraw } = draw(workspaceSidebar({ collapsed: false, onCollapsedChange: changed }));

  await userEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
  expect(changed).toHaveBeenCalledWith(true);
  expectFolded(false);

  redraw(workspaceSidebar({ collapsed: true, onCollapsedChange: changed }));
  expectFolded(true);
});

test('components_023_a_sidebar_folds_not_by_itself_as_when_the_window_narrows', () => {
  draw(workspaceSidebar());

  vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1100);
  window.dispatchEvent(new Event('resize'));

  expectFolded(false);
});

test('components_024_the_collapse_button_is_named_and_shows_its_name_in_a_tooltip_at_once_on_keyboard_focus', async () => {
  const { root } = draw(workspaceSidebar());
  expect(tooltip()).toBeNull();

  await tabTo(screen.getByRole('button', { name: 'Collapse sidebar' }));
  expect(tooltip()).toBe('Collapse sidebar');
  await expectAccessible(root);

  await userEvent.keyboard('{Enter}');
  await userEvent.tab({ shift: true });
  await userEvent.tab();
  expect(tooltip()).toBe('Expand sidebar');
});

/**
 * Hides what `sidebar.css` hides, as a webview does with the stylesheet, which the page of a window
 * test doesn't apply (TEST-03): each element that a rule of it which sets `visibility: hidden`
 * matches, such as the words of the rail. A control of the rail is then named by what names it
 * apart from its words.
 */
function hideWordsAsTheRailDoes(): void {
  // The window tests run from the repository's root, as `just test` starts them.
  const rail = readFileSync('src/components/sidebar.css', 'utf8');
  const rules = rail.replaceAll(/\/\*[\s\S]*?\*\//g, '');
  let count = 0;
  for (const [, selector] of rules.matchAll(/([^{}]+)\{[^{}]*visibility:\s*hidden[^{}]*\}/g)) {
    for (const hidden of document.querySelectorAll<HTMLElement>(selector?.trim() ?? '')) {
      hidden.style.visibility = 'hidden';
      count += 1;
    }
  }
  if (count === 0) {
    throw new Error('sidebar.css hides nothing of the sidebar that is drawn');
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

/** The names of the footer's controls in the order in which Tab reaches them, from the page's start. */
async function footerStops(): Promise<string[]> {
  const footer = screen.getByRole('button', { name: 'Olivia Owner, account menu' }).parentElement;
  const stops: string[] = [];
  for (let stop = 0; stop < 20 && stops.length < 2; stop += 1) {
    await userEvent.tab();
    const held = document.activeElement;
    if (held !== null && footer?.contains(held)) {
      stops.push(held.getAttribute('aria-label') ?? '');
    }
  }
  return stops;
}

test('components_030_on_the_rail_tab_reaches_the_action_which_stands_above_the_account_before_the_account', async () => {
  draw(workspaceSidebar({ defaultCollapsed: true }));

  expect(await footerStops()).toEqual(['Notifications, 2 waiting', 'Olivia Owner, account menu']);
});

test('components_030_on_the_unfolded_sidebar_tab_reaches_the_account_before_the_action_beside_it', async () => {
  draw(workspaceSidebar());

  expect(await footerStops()).toEqual(['Olivia Owner, account menu', 'Notifications, 2 waiting']);
});

test('components_030_on_the_rail_tab_reaches_a_screen_s_own_trigger_that_holds_the_action_s_label_before_the_account', async () => {
  draw(workspaceSidebar({ defaultCollapsed: true, ownAction: true }));

  expect(await footerStops()).toEqual(['Notifications, 2 waiting', 'Olivia Owner, account menu']);
});

test('components_030_on_the_unfolded_sidebar_tab_reaches_the_account_before_a_screen_s_own_trigger_of_the_action', async () => {
  draw(workspaceSidebar({ ownAction: true }));

  expect(await footerStops()).toEqual(['Olivia Owner, account menu', 'Notifications, 2 waiting']);
});

/**
 * A sidebar with two lines above its footer: one of an icon, its words and a button, and one of
 * something under way, with no icon.
 */
function sidebarWithLines(held: Held = {}) {
  return (
    <Sidebar {...held}>
      <Sidebar.Spacer />
      <Sidebar.Line words="Reconnecting" />
      <Sidebar.Line icon="ArrowUpCircle" words="Update ready" control={<Button size="sm">Restart</Button>} />
      <Sidebar.Footer>
        <Sidebar.Account name="Olivia Owner" aria-label="Olivia Owner, account menu" chevron={false} />
      </Sidebar.Footer>
    </Sidebar>
  );
}

/**
 * The sidebar's lines on the rail, the one of something under way and the one of an icon, which
 * hold no words there, by the class that the component gives them (TEST-06).
 */
function linesOnTheRail(): [HTMLElement, HTMLElement] {
  const [waits, offers, ...more] = Array.from(document.querySelectorAll<HTMLElement>('.sidebar__line'));
  if (waits === undefined || offers === undefined || more.length > 0) {
    throw new Error('the sidebar holds no two lines');
  }
  return [waits, offers];
}

test('components_034_a_line_holds_its_spinner_or_its_icon_hidden_from_a_screen_reader_then_its_words_and_its_control', async () => {
  const { root } = draw(sidebarWithLines());

  const waits = screen.getByText('Reconnecting').parentElement as HTMLElement;
  const offers = screen.getByText('Update ready').parentElement as HTMLElement;
  expect(Array.from(waits.children, (part) => part.textContent)).toEqual(['', 'Reconnecting']);
  expect(within(waits).getByRole('status', { hidden: true }).closest('[aria-hidden="true"]')).not.toBeNull();
  expect(within(waits).queryByRole('status')).toBeNull();
  const [icon, words, control] = Array.from(offers.children);
  expect(offers.children).toHaveLength(3);
  expect(icon?.getAttribute('aria-hidden')).toBe('true');
  expect(icon?.querySelector('svg')).not.toBeNull();
  expect(within(offers).queryByRole('status', { hidden: true })).toBeNull();
  expect(words?.textContent).toBe('Update ready');
  expect(control).toBe(within(offers).getByRole('button', { name: 'Restart' }));
  await expectAccessible(root);
});

test('components_034_on_the_rail_a_line_holds_its_spinner_or_its_icon_alone', async () => {
  const { root } = draw(sidebarWithLines({ defaultCollapsed: true }));

  const [waits, offers] = linesOnTheRail();
  expect(waits.children).toHaveLength(1);
  expect(within(waits).getByRole('status', { hidden: true })).toBeDefined();
  expect(waits.textContent).toBe('');
  expect(offers.children).toHaveLength(1);
  expect(offers.querySelector('[aria-hidden="true"] svg')).not.toBeNull();
  expect(offers.textContent).toBe('');
  expect(within(offers).queryByRole('button')).toBeNull();
  await expectAccessible(root);
});
