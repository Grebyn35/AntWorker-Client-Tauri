import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, useState } from 'react';
import { expect, test } from 'vitest';
import { expectWaiting } from '../../tests/window/controls';
import { draw, settled } from '../../tests/window/draw';
import { deferred } from '../../tests/window/page';
import {
  answerOf,
  COMPANY,
  GITHUB,
  GOOGLE,
  type Pages,
  pagesOn,
  providerOf,
} from '../../tests/window/providers';
import { shellTakingLines } from '../../tests/window/shell';
import { capabilities } from '../../tests/window/start';
import { Icons } from '../components';
import type { SignInProvider } from '../contract';
import { InTheBrowser, OpenAgain, ProviderIcon, usableProviders, useProviderPage } from './index';

test('shell_147_a_provider_is_usable_where_a_client_lists_a_loopback_address_of_ip', () => {
  const usable = [
    'http://127.0.0.1:47123/callback',
    'http://127.10.20.30:1',
    'http://[::1]:65535/a?b=c',
    'HTTP://127.0.0.1:47123/callback',
    'http://127.0.0.1/callback',
    'http://127.0.0.1:80/callback',
    'http://127.0.0.1:/callback',
    'http://[::1]',
  ];
  const others = [
    'https://127.0.0.1:47123/callback',
    'xhttp://127.0.0.1:47123/callback',
    'http://127.0.0.1:0/callback',
    'http://me@127.0.0.1:47123/callback',
    'http://:secret@127.0.0.1:47123/callback',
    'http://127.0.0.1:47123/callback#here',
    'http://localhost:47123/callback',
    'http://localhost/callback',
    'http:127.0.0.1:47123/callback',
    'http:///127.0.0.1:47123/callback',
    'http://127.0.0.1\\callback',
    'http://127.0.0.01:47123/callback',
    'http://127.0.0.256:47123/callback',
    'http://127.0.0.1:65536/callback',
    'http://127.1:47123/callback',
    'http://[0::1]:47123/callback',
    'http://127.0.0.1:47123/callback#',
    'http://127.0.0.1.example:47123/callback',
    'http://128.0.0.1:47123/callback',
    'http://[::2]:47123/callback',
    'app.example:/callback',
    'https://app.example/callback',
    '',
  ];
  const listed = [...usable, ...others].map((uri) => providerOf('p', uri, [uri]));
  const none = { ...GOOGLE, clients: [] };
  const second = {
    ...COMPANY,
    clients: [...others.map((uri) => client([uri])), client([...others, usable[0] as string])],
  };

  const given = usableProviders({ ...capabilities, sign_in_providers: [none, ...listed, second] });

  expect(given.map(({ name }) => name)).toEqual([...usable, 'Company SSO']);
});

/** A client of a provider that lists `uris`. */
const client = (uris: string[]) => ({ client_id: 'c', redirect_uris: uris });

/** What the page of a provider told the part of the window that opened it. */
let told: unknown[] = [];

/** A part of the window that opens the pages of GitHub and of Google, and gives the one that waits up. */
function Opening({ tells }: { readonly tells: string }) {
  const page = useProviderPage({
    came: (answer, provider) => told.push([tells, 'came', answer, provider.name]),
    failed: (failure, provider) => told.push([tells, failure, provider.name]),
  });
  return (
    <>
      {[GITHUB, GOOGLE].map((provider: SignInProvider) => (
        <button key={provider.name} type="button" onClick={() => page.open(provider)}>
          {provider.name}
        </button>
      ))}
      <button type="button" onClick={page.giveUp}>
        Give up
      </button>
      <p>{page.waitsFor === null ? 'Waits for none' : `Waits for ${page.waitsFor.name}`}</p>
    </>
  );
}

/** Draws {@link Opening}, inside what a press of `Go` takes it from, and what `Again` draws anew. */
function Holding() {
  const [drawn, setDrawn] = useState(1);
  return (
    <>
      {drawn === 0 ? null : <Opening tells={`drawing ${drawn}`} />}
      <button type="button" onClick={() => setDrawn(0)}>
        Go
      </button>
      <button type="button" onClick={() => setDrawn(2)}>
        Again
      </button>
    </>
  );
}

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));

/** Draws {@link Holding} on a stand-in for the shell that opens pages, and presses `GitHub`. */
async function opening(): Promise<{
  readonly shell: ReturnType<typeof shellTakingLines>;
  readonly pages: Pages;
}> {
  told = [];
  const shell = shellTakingLines();
  const pages = pagesOn(shell);
  draw(<Holding />);
  expect(screen.getByText('Waits for none')).toBeDefined();
  await press('GitHub');
  expect(screen.getByText('Waits for GitHub')).toBeDefined();
  return { shell, pages };
}

test('shell_148_the_page_is_asked_for_by_the_provider_s_key_with_the_words_that_the_browser_shows_after_it', async () => {
  const { shell } = await opening();

  expect(shell.inputsOf('continue_with')).toEqual([
    {
      provider: 'github',
      page: { language: 'en', title: 'Go back to the app', line: 'You can close this page.' },
    },
  ]);
});

test('shell_148_what_the_page_gives_or_why_it_gives_nothing_is_told_once_to_the_latest_drawing', async () => {
  const { shell, pages } = await opening();
  await press('Again');
  await pages.came();
  expect(told).toEqual([['drawing 2', 'came', answerOf('github'), 'GitHub']]);
  expect(screen.getByText('Waits for none')).toBeDefined();

  await press('Google');
  await pages.failed('cancelled');
  expect(told.slice(1)).toEqual([['drawing 2', 'cancelled', 'Google']]);
  expect(screen.getByText('Waits for none')).toBeDefined();
  await press('Go');
  expect(shell.inputsOf('give_up_provider')).toEqual([]);
});

test('shell_148_a_page_that_is_given_up_tells_nothing_whatever_the_shell_says_of_it_then', async () => {
  for (const ends of [(pages: Pages) => pages.failed('given_up'), (pages: Pages) => pages.came()]) {
    const { shell, pages } = await opening();

    await press('Give up');
    expect(screen.getByText('Waits for none')).toBeDefined();
    expect(shell.inputsOf('give_up_provider')).toHaveLength(1);
    await ends(pages);

    expect(told).toEqual([]);
    await press('Give up');
    expect(shell.inputsOf('give_up_provider')).toHaveLength(1);
  }
});

test('shell_148_a_page_in_whose_place_another_opened_tells_nothing', async () => {
  const shell = shellTakingLines();
  const first = deferred<unknown>();
  told = [];
  draw(<Holding />);
  shell.answer('continue_with', () => first.promise);
  await press('GitHub');
  const pages = pagesOn(shell);
  await press('Google');

  await act(async () => first.reject('given_up'));
  expect(told).toEqual([]);
  expect(screen.getByText('Waits for Google')).toBeDefined();
  await pages.came(answerOf('google'));

  expect(told).toEqual([['drawing 1', 'came', answerOf('google'), 'Google']]);
});

test('shell_148_a_page_in_whose_place_another_part_of_the_window_opened_one_tells_nothing_and_waits_no_more', async () => {
  const shell = shellTakingLines();
  const first = deferred<unknown>();
  told = [];
  draw(
    <>
      <Opening tells="one" />
      <Opening tells="another" />
    </>,
  );
  shell.answer('continue_with', () => first.promise);
  await userEvent.click(screen.getAllByRole('button', { name: 'GitHub' })[0] as HTMLElement);
  const pages = pagesOn(shell);
  await userEvent.click(screen.getAllByRole('button', { name: 'Google' })[1] as HTMLElement);

  await act(async () => first.reject('given_up'));

  expect(told).toEqual([]);
  expect(screen.getAllByText(/^Waits for/).map((says) => says.textContent)).toEqual([
    'Waits for none',
    'Waits for Google',
  ]);
  await pages.came(answerOf('google'));
  expect(told).toEqual([['another', 'came', answerOf('google'), 'Google']]);
});

test('shell_148_the_page_is_given_up_as_the_part_that_opened_it_goes_and_a_failure_of_that_is_a_line_of_the_log', async () => {
  const { shell, pages } = await opening();
  shell.answer('give_up_provider', () => Promise.reject('no'));

  await press('Go');

  expect(shell.inputsOf('give_up_provider')).toHaveLength(1);
  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'error', event: 'provider.not_given_up', values: {} },
    }),
  );
  await pages.came();
  await settled();
  expect(told).toEqual([]);
});

test('shell_148_the_status_says_which_provider_the_app_waits_for_or_what_it_is_given', () => {
  draw(
    <>
      <InTheBrowser provider={GITHUB} />
      <InTheBrowser provider={GITHUB} words="Signing you in" />
    </>,
  );

  const statuses = screen.getAllByRole('status');
  expect(statuses.map((status) => status.textContent)).toEqual([
    'Waiting for GitHub in your browser.',
    'Signing you in',
  ]);
  for (const status of statuses) {
    expect(status.querySelectorAll('.spinner')).toHaveLength(1);
  }
});

test('shell_148_the_link_opens_the_page_once_more_and_says_where_that_fails_and_takes_no_press_while_it_waits', async () => {
  const shell = shellTakingLines();
  pagesOn(shell);
  let failures = 0;
  const failed = () => {
    failures += 1;
  };
  let presses = 0;
  const pressed = () => {
    presses += 1;
  };
  const { redraw } = draw(<OpenAgain isWaiting={false} pressed={pressed} failed={failed} />);
  const link = () => screen.getByRole('link', { name: 'Open the browser again' });

  await userEvent.click(link());
  expect(shell.inputsOf('open_provider_again')).toHaveLength(1);
  expect(failures).toBe(0);
  shell.answer('open_provider_again', () => Promise.reject('not_opened'));
  await userEvent.click(link());
  await waitFor(() => expect(failures).toBe(1));
  expect(presses).toBe(2);

  redraw(<OpenAgain isWaiting={true} failed={failed} />);
  await userEvent.click(link());
  expectWaiting(link(), true);
  expect(shell.inputsOf('open_provider_again')).toHaveLength(2);
});

test('shell_148_a_press_that_opened_nothing_tells_nothing_once_the_link_has_gone', async () => {
  const shell = shellTakingLines();
  const opens = deferred<null>();
  shell.answer('open_provider_again', () => opens.promise);
  let failures = 0;
  const failed = () => {
    failures += 1;
  };
  const { redraw } = draw(<OpenAgain isWaiting={false} failed={failed} />);
  await userEvent.click(screen.getByRole('link', { name: 'Open the browser again' }));

  redraw(<p>The form</p>);
  await act(async () => opens.reject('not_opened'));

  expect(failures).toBe(0);
});

test('shell_147_a_provider_shows_its_own_icon_where_the_kit_has_one_and_a_key_otherwise', () => {
  const { root } = draw(
    [GITHUB, GOOGLE, COMPANY, providerOf('gitlab', 'GitLab')].map((provider) => (
      <ProviderIcon key={provider.name} provider={provider} />
    )),
  );

  const drawnIn = (element: Element) =>
    Array.from(element.querySelectorAll('svg'), (icon) =>
      Array.from(icon.querySelectorAll('path'), (path) => path.getAttribute('d')).join(),
    );
  const icons = drawnIn(root);
  const { root: marks } = draw(
    <>
      <Icons.Github />
      <Icons.Google />
      <Icons.Key />
      <Icons.Key />
    </>,
  );
  expect(icons).toEqual(drawnIn(marks));
  expect(new Set(icons).size).toBe(3);
});
