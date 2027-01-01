import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, useState } from 'react';
import { expect, test } from 'vitest';
import { expectInOrder, expectStillBars } from '../../tests/window/page';
import { WITH_ALL } from '../../tests/window/settings';
import { shellTakingLines } from '../../tests/window/shell';
import { capabilities, read, signedIn, startedOn } from '../../tests/window/start';
import type { Capabilities } from '../contract';
import { NoWorkspace } from './index';

/** Has the other area have read what it gives the page. */
let reads: () => void;

/** What another area gives the page: nothing but that it reads, and then its line, and a section of a button that gives focus on. */
const Invites = ({
  giveFocus,
  children,
}: Parameters<Required<Parameters<typeof NoWorkspace>[0]>['withInvitations']>[0]) => {
  const [hasRead, setHasRead] = useState(false);
  reads = () => setHasRead(true);
  return children(
    hasRead
      ? {
          reading: false,
          line: 'Two ways on.',
          section: (
            <button type="button" onClick={giveFocus}>
              The other way
            </button>
          ),
        }
      : { reading: true, line: null, section: <p>Reading</p> },
  );
};

/** Draws the page of a deployment that offers `offered`, with {@link Invites}, beside an element that looks as the workspace's control. */
async function drawn(offered: Capabilities): Promise<void> {
  startedOn(
    shellTakingLines(),
    [read(offered)],
    [signedIn],
    <>
      <button type="button" className="sidebar__workspace">
        No workspace
      </button>
      <NoWorkspace went="Acme" onCreated={() => undefined} withInvitations={Invites} />
    </>,
  );
  await screen.findByRole('heading', { name: "You're not in a workspace" });
}

test('workspaces_058_while_another_area_reads_its_ways_on_a_bar_stands_for_the_line_and_nothing_is_offered', async () => {
  await drawn(WITH_ALL);

  const title = screen.getByRole('heading', { name: "You're not in a workspace" });
  expectStillBars(title.parentElement as Element);
  const bar = title.parentElement?.querySelector('.skeleton') as Element;
  expectInOrder(title, bar, screen.getByText('Reading'));
  expect(screen.getByText('You no longer have access to Acme.')).toBeDefined();
  expect(screen.queryByText('Create one to get started.')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Create workspace' })).toBeNull();
  expect(screen.getByText('Reading')).toBeDefined();
});

test('workspaces_058_its_line_stands_in_the_place_of_the_pages_own_and_its_section_under_create_workspace', async () => {
  await drawn(WITH_ALL);

  act(() => reads());

  const way = screen.getByRole('button', { name: 'The other way' });
  expectInOrder(
    screen.getByText('Two ways on.'),
    screen.getByRole('button', { name: 'Create workspace' }),
    way,
  );
  expect(screen.queryByText('Create one to get started.')).toBeNull();
  await userEvent.click(way);
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'No workspace' }));
});

test('workspaces_058_where_nobody_may_create_one_its_line_stands_in_the_place_of_whom_to_ask', async () => {
  await drawn(capabilities);

  act(() => reads());

  expect(screen.getByText('Two ways on.')).toBeDefined();
  expect(screen.queryByText('Ask the person who runs this to add you to a workspace.')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Create workspace' })).toBeNull();
});
