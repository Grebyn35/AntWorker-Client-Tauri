import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { expect, test, vi } from 'vitest';
import { draw, undraw } from '../../tests/window/draw';
import { expectIcon, type Held, workspaceSidebar } from '../../tests/window/sidebar';
import { Button, Icons, initialsOf, Sidebar } from './index';

/**
 * The names of the footer's controls, or their words where they have no name, in the order in
 * which Tab reaches them from the page's start, until it leaves the footer.
 */
async function footerStops(): Promise<string[]> {
  const footer = screen.getByRole('button', { name: 'Olivia Owner, account menu' }).parentElement;
  const stops: string[] = [];
  for (let stop = 0; stop < 20; stop += 1) {
    await userEvent.tab();
    const held = document.activeElement;
    if (held !== null && footer?.contains(held)) {
      stops.push(held.getAttribute('aria-label') ?? held.textContent ?? '');
    } else if (stops.length > 0) {
      break;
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
 * A sidebar whose footer holds the account and a part of the screen's own, which holds the action
 * where `withAction`, and a button `Help` of the screen's own.
 */
function footerWithOwnPart(withAction: boolean) {
  return (
    <Sidebar defaultCollapsed={true}>
      <Sidebar.Footer>
        <Sidebar.Account key="account" name="Olivia Owner" aria-label="Olivia Owner, account menu" />
        <div key="tools">
          {withAction ? <Sidebar.Action icon="Bell" aria-label="Notifications" /> : null}
          <button type="button">Help</button>
        </div>
      </Sidebar.Footer>
    </Sidebar>
  );
}

test('components_030_on_the_rail_a_part_of_the_footer_that_holds_the_action_no_more_stands_where_the_screen_puts_it', async () => {
  const { redraw } = draw(footerWithOwnPart(true));
  expect(await footerStops()).toEqual(['Notifications', 'Help', 'Olivia Owner, account menu']);
  (document.activeElement as HTMLElement | null)?.blur();

  redraw(footerWithOwnPart(false));

  expect(await footerStops()).toEqual(['Olivia Owner, account menu', 'Help']);
});

test('components_030_on_the_rail_tab_reaches_an_action_that_holds_a_screen_s_own_icon_before_the_account', async () => {
  draw(
    <Sidebar defaultCollapsed={true}>
      <Sidebar.Footer>
        <Sidebar.Account key="account" name="Olivia Owner" aria-label="Olivia Owner, account menu" />
        <Sidebar.Action key="action" aria-label="Notifications">
          <Icons.Bell />
        </Sidebar.Action>
      </Sidebar.Footer>
    </Sidebar>,
  );

  expect(await footerStops()).toEqual(['Notifications', 'Olivia Owner, account menu']);
});

/** The sidebar's controls that a press reaches, each given `pressed` as `onPress`, and `clicked` as `onClick` where it is given. */
function pressedSidebar(pressed: () => void, clicked?: () => void) {
  const handlers = { onPress: pressed, ...(clicked === undefined ? {} : { onClick: clicked }) };
  return (
    <Sidebar>
      <Sidebar.Header>
        <Sidebar.Workspace name="Acme" {...handlers} />
      </Sidebar.Header>
      <Sidebar.Section aria-label="Workspace">
        <Sidebar.Item icon="Group" {...handlers}>
          Members
        </Sidebar.Item>
      </Sidebar.Section>
      <Sidebar.Footer>
        <Sidebar.Account key="account" name="Olivia Owner" {...handlers} />
        <Sidebar.Action key="action" icon="Bell" aria-label="Notifications" {...handlers} />
      </Sidebar.Footer>
    </Sidebar>
  );
}

/** The sidebar's controls of `pressedSidebar`, each with the name that it has there. */
function pressedControls(): HTMLElement[] {
  return [
    screen.getByRole('button', { name: 'Acme' }),
    screen.getByRole('button', { name: 'Members' }),
    screen.getByRole('button', { name: /Olivia Owner/ }),
    screen.getByRole('button', { name: 'Notifications' }),
  ];
}

test('components_035_a_press_of_the_workspace_s_control_an_item_the_account_s_control_or_the_action_calls_its_on_press', async () => {
  const pressed = vi.fn();
  draw(pressedSidebar(pressed));

  for (const [at, control] of pressedControls().entries()) {
    await userEvent.click(control);
    expect(pressed).toHaveBeenCalledTimes(at + 1);
  }
});

test('components_035_a_press_of_a_control_of_the_sidebar_given_on_click_calls_it_in_the_place_of_on_press', async () => {
  const pressed = vi.fn();
  const clicked = vi.fn();
  draw(pressedSidebar(pressed, clicked));

  for (const [at, control] of pressedControls().entries()) {
    await userEvent.click(control);
    expect(clicked).toHaveBeenCalledTimes(at + 1);
  }
  expect(pressed).not.toHaveBeenCalled();
});

/** A sidebar of an item `Members` and the action, each with the count `count`. */
function countedSidebar(count: ReactNode) {
  return (
    <Sidebar>
      <Sidebar.Section aria-label="Workspace">
        <Sidebar.Item icon="Group" count={count}>
          Members
        </Sidebar.Item>
      </Sidebar.Section>
      <Sidebar.Footer>
        <Sidebar.Action key="action" icon="Bell" aria-label="Notifications" count={count} />
      </Sidebar.Footer>
    </Sidebar>
  );
}

/** The badge of the action's count, which has no role, by the class that the sidebar gives it (TEST-06). */
function actionBadge(): Element | null {
  return screen.getByRole('button', { name: 'Notifications' }).querySelector('.sidebar__badge');
}

test('components_036_an_item_shows_its_count_at_the_end_of_its_row_and_the_action_its_count_on_its_icon', async () => {
  draw(countedSidebar(12));

  expect(screen.getByRole('button', { name: /Members/ }).textContent).toBe('Members12');
  expect(actionBadge()?.textContent).toBe('12');
});

test('components_036_the_action_shows_no_badge_of_a_count_that_is_absent_empty_or_0', () => {
  const { redraw } = draw(countedSidebar(undefined));
  expect(actionBadge()).toBeNull();

  for (const count of [null, '', 0, '0']) {
    redraw(countedSidebar(count));
    expect(actionBadge(), JSON.stringify(count)).toBeNull();
  }
  redraw(countedSidebar(0));
  expect(screen.getByRole('button', { name: /Members/ }).textContent).toBe('Members0');
});

test('components_036_an_item_and_an_action_that_a_screen_gives_no_icon_show_their_count_too_and_an_action_that_stands_in_no_footer', () => {
  draw(
    <Sidebar>
      <Sidebar.Header>
        <Sidebar.Action icon="Bell" aria-label="In the header" count={3} />
      </Sidebar.Header>
      <Sidebar.Section aria-label="Workspace">
        <Sidebar.Item count={4}>Members</Sidebar.Item>
      </Sidebar.Section>
      <Sidebar.Footer>
        <Sidebar.Action key="action" aria-label="With no icon" count={5} />
      </Sidebar.Footer>
    </Sidebar>,
  );

  const names = ['In the header', /Members/, 'With no icon'];
  expect(names.map((name) => screen.getByRole('button', { name }).textContent)).toEqual([
    '3',
    'Members4',
    '5',
  ]);
});

test('components_038_the_workspace_s_tile_shows_the_first_letter_of_its_name_and_the_account_s_avatar_the_first_letters_of_the_first_two_words_of_the_person_s_name', () => {
  draw(
    <Sidebar>
      <Sidebar.Header>
        <Sidebar.Workspace name=" acme labs" aria-label="Acme Labs" />
      </Sidebar.Header>
      <Sidebar.Footer>
        <Sidebar.Account key="account" name=" ada  king lovelace" aria-label="Ada King Lovelace" />
      </Sidebar.Footer>
    </Sidebar>,
  );

  expect(screen.getByRole('button', { name: 'Acme Labs' }).textContent).toBe('A acme labs');
  expect(screen.getByRole('button', { name: 'Ada King Lovelace' }).textContent).toBe('AK ada  king lovelace');
  expect(initialsOf(' ada  king lovelace')).toBe('AK');
});

test('components_038_a_letter_with_a_mark_an_emoji_and_a_letter_of_two_code_units_show_whole', () => {
  for (const [name, tile, initials] of [
    // An e and a combining acute accent, an astronaut of three code points, a flag of two, and a
    // small letter of Deseret, of two UTF-16 units, whose capital is of two as well.
    ['e\u0301cole 1', 'E\u0301', 'E\u03011'],
    ['👩\u200d🚀 crew', '👩\u200d🚀', '👩\u200d🚀C'],
    ['team 🇸🇪', 'T', 'T🇸🇪'],
    ['3M', '3', '3'],
    ['𐐨 one', '𐐀', '𐐀O'],
  ] as const) {
    draw(
      <Sidebar>
        <Sidebar.Header>
          <Sidebar.Workspace name={name} aria-label="The workspace" />
        </Sidebar.Header>
        <Sidebar.Footer>
          <Sidebar.Account key="account" name={name} aria-label="The account" />
        </Sidebar.Footer>
      </Sidebar>,
    );

    expect(screen.getByRole('button', { name: 'The workspace' }).textContent).toBe(`${tile}${name}`);
    expect(screen.getByRole('button', { name: 'The account' }).textContent).toBe(`${initials}${name}`);
    undraw();
  }
});

test('components_038_of_a_name_of_whitespace_alone_the_tile_and_the_avatar_show_no_letter', () => {
  draw(
    <Sidebar>
      <Sidebar.Header>
        <Sidebar.Workspace name=" " aria-label="The workspace" />
      </Sidebar.Header>
      <Sidebar.Footer>
        <Sidebar.Account key="account" name=" " aria-label="The account" />
      </Sidebar.Footer>
    </Sidebar>,
  );

  expect(screen.getByRole('button', { name: 'The workspace' }).textContent).toBe(' ');
  expect(screen.getByRole('button', { name: 'The account' }).textContent).toBe(' ');
});

test('components_038_the_workspace_s_tile_and_the_account_s_avatar_show_the_letters_that_a_screen_gives_them', () => {
  draw(
    <Sidebar>
      <Sidebar.Header>
        <Sidebar.Workspace name="Acme Labs" monogram="L" aria-label="Acme Labs" />
      </Sidebar.Header>
      <Sidebar.Footer>
        <Sidebar.Account key="account" name="Ada Lovelace" initials="AA" aria-label="Ada Lovelace" />
      </Sidebar.Footer>
    </Sidebar>,
  );

  expect(screen.getByRole('button', { name: 'Acme Labs' }).textContent).toBe('LAcme Labs');
  expect(screen.getByRole('button', { name: 'Ada Lovelace' }).textContent).toBe('AAAda Lovelace');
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
  draw(sidebarWithLines());

  const waits = screen.getByText('Reconnecting').parentElement as HTMLElement;
  const offers = screen.getByText('Update ready').parentElement as HTMLElement;
  expect(Array.from(waits.children, (part) => part.textContent)).toEqual(['', 'Reconnecting']);
  expect(within(waits).getByRole('status', { hidden: true }).closest('[aria-hidden="true"]')).not.toBeNull();
  expect(within(waits).queryByRole('status')).toBeNull();
  const [icon, words, control] = Array.from(offers.children);
  expect(offers.children).toHaveLength(3);
  expect(icon?.getAttribute('aria-hidden')).toBe('true');
  expectIcon(icon, 'ArrowUpCircle');
  expect(within(offers).queryByRole('status', { hidden: true })).toBeNull();
  expect(words?.textContent).toBe('Update ready');
  expect(control).toBe(within(offers).getByRole('button', { name: 'Restart' }));
});

test('components_034_on_the_rail_a_line_holds_its_spinner_or_its_icon_alone', async () => {
  draw(sidebarWithLines({ defaultCollapsed: true }));

  const [waits, offers] = linesOnTheRail();
  expect(waits.children).toHaveLength(1);
  expect(within(waits).getByRole('status', { hidden: true })).toBeDefined();
  expect(waits.textContent).toBe('');
  expect(offers.children).toHaveLength(1);
  expectIcon(offers.querySelector('[aria-hidden="true"]'), 'ArrowUpCircle');
  expect(offers.textContent).toBe('');
  expect(within(offers).queryByRole('button')).toBeNull();
});
