import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { draw } from '../../tests/window/draw';
import { expectAccessible } from '../../tests/window/page';
import { type Reply, removeStandInShell, StandInShell } from '../../tests/window/shell';
import type { Capabilities } from '../contract';
import { Start, useCapabilities } from './index';

afterEach(removeStandInShell);

/** Capabilities that the copy of the contract documents, with the feature `email` on. */
const capabilities: Capabilities = {
  features: { email: true },
  sign_in_providers: [],
  terms_of_service: null,
};

/** The answer of 200 to `GET /v1/capabilities` that gives `given`. */
const read = (given: Capabilities = capabilities) => ({
  kind: 'success' as const,
  status: 200,
  body: given,
});

/** What the start draws once it has read the capabilities: whether the feature `email` is on. */
function Next() {
  return <p>{useCapabilities().features.email ? 'Email is on' : 'Email is off'}</p>;
}

/** Draws the start, with `Next` after it, on a stand-in for the shell that gives the reads of the capabilities `replies`. */
function started(...replies: Reply[]) {
  const shell = new StandInShell();
  shell.replies('GET /v1/capabilities', ...replies);
  const { root } = draw(
    <Start>
      <Next />
    </Start>,
  );
  return { shell, root };
}

/** Fails unless the page shows the panel that says the server can't be reached, and nothing of the spinner. */
async function expectUnreachable(root: HTMLElement): Promise<void> {
  expect(await screen.findByRole('heading', { name: "Can't reach the server" })).toBeDefined();
  expect(screen.getByText('Check your connection, then try again.')).toBeDefined();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeDefined();
  expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
  await expectAccessible(root);
}

test('startup_001_the_start_reads_the_capabilities_and_shows_the_spinner_until_the_read_ends', async () => {
  const { shell, root } = started({ kind: 'waits' });

  await shell.sentTimes('send', 1);
  expect(shell.requestsOf('GET /v1/capabilities')).toEqual([{ operation: 'GET /v1/capabilities' }]);
  expect(screen.getByRole('status', { name: 'Starting' })).toBeDefined();
  expect(screen.queryByRole('heading')).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.queryByText('Email is on')).toBeNull();
  await expectAccessible(root);

  await act(async () => shell.answerWaiting('GET /v1/capabilities', read()));

  await screen.findByText('Email is on');
  expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
});

test('startup_002_a_refusal_of_the_read_shows_the_panel_that_says_the_server_can_t_be_reached', async () => {
  const { root } = started({ kind: 'refusal', status: 500, code: 'request.internal_error' });

  await expectUnreachable(root);
  expect(screen.queryByText('Email is on')).toBeNull();
});

test('startup_002_a_refusal_of_another_status_shows_the_panel_too', async () => {
  const { root } = started({ kind: 'refusal', status: 429, code: 'request.rate_limited', retry_after: 60 });

  await expectUnreachable(root);
});

test('startup_002_a_read_with_no_answer_shows_the_panel', async () => {
  const { root } = started({ kind: 'no_answer' });

  await expectUnreachable(root);
});

test('startup_002_an_answer_that_the_copy_doesn_t_document_shows_the_panel', async () => {
  const { root } = started({ kind: 'undocumented' });

  await expectUnreachable(root);
});

test('startup_003_try_again_reads_the_capabilities_again_and_shows_the_spinner_until_the_read_ends', async () => {
  const { shell } = started({ kind: 'no_answer' }, { kind: 'waits' });
  await screen.findByRole('heading', { name: "Can't reach the server" });

  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  await shell.sentTimes('send', 2);
  expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2);
  expect(screen.getByRole('status', { name: 'Starting' })).toBeDefined();
  expect(screen.queryByRole('heading')).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();

  await act(async () => shell.answerWaiting('GET /v1/capabilities', read()));

  await screen.findByText('Email is on');
  expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
});

test('startup_003_a_try_again_that_fails_shows_the_panel_again_whose_button_reads_once_more', async () => {
  const { shell, root } = started(
    { kind: 'no_answer' },
    { kind: 'refusal', status: 503, code: 'request.unavailable' },
    read(),
  );
  await screen.findByRole('heading', { name: "Can't reach the server" });

  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await shell.sentTimes('send', 2);
  await expectUnreachable(root);

  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await screen.findByText('Email is on');
  expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(3);
});

test('startup_004_what_the_start_draws_once_it_has_read_the_capabilities_reads_those_that_it_read', async () => {
  const { shell } = started(read({ ...capabilities, features: { email: false } }));

  await screen.findByText('Email is off');
  expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
  expect(screen.queryByRole('heading', { name: "Can't reach the server" })).toBeNull();
  await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(1));
});

test('startup_004_what_the_start_draws_reads_a_feature_that_is_on_where_the_read_gave_it_on', async () => {
  started(read());

  await screen.findByText('Email is on');
});
