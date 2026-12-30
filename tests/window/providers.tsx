// What the window tests of a provider's page share: the providers that a deployment lists, and the pages
// that the window asks the stand-in for the shell to open, each of which waits until the test ends it.

import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import type { Capabilities, SignInProvider } from '../../src/contract';
import type { ProviderAnswer, ProviderFailure } from '../../src/shell';
import { deferred } from './page';
import type { StandInShell } from './shell';
import { capabilities, withTerms } from './start';

/** A provider of `key` and `name`, whose client lists `uris`. */
export const providerOf = (key: string, name: string, uris = ['http://127.0.0.1:47123/callback']) =>
  ({
    provider: key,
    name,
    authorization_endpoint: `https://${key}.example/authorize`,
    scopes: ['openid', 'email'],
    clients: [{ client_id: 'desktop', redirect_uris: uris }],
  }) satisfies SignInProvider;

/** The three providers of the boards. */
export const GITHUB = providerOf('github', 'GitHub');
export const GOOGLE = providerOf('google', 'Google');
export const COMPANY = providerOf('company', 'Company SSO');

/** Capabilities that list the providers of the boards, with no terms, and with the terms of `withTerms`. */
export const withProviders: Capabilities = {
  ...capabilities,
  sign_in_providers: [GITHUB, GOOGLE, COMPANY],
};
/** Capabilities of which this app can ask GitHub alone, since Google has no client of its own. */
export const WITHOUT_GOOGLE: Capabilities = {
  ...capabilities,
  sign_in_providers: [GITHUB, { ...GOOGLE, clients: [] }],
};

export const withProvidersAndTerms: Capabilities = {
  ...withTerms,
  sign_in_providers: withProviders.sign_in_providers,
};

/** What the page of `provider` gives, of the forms that the copy's `ProviderSignInRequest` describes. */
export const answerOf = (provider: string): ProviderAnswer => ({
  provider,
  code: 'a-code',
  code_verifier: 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
  redirect_uri: 'http://127.0.0.1:47123/callback',
});

/** The button `Continue with …` of the provider named `name`. */
export const continueButton = (name = 'GitHub') =>
  screen.getByRole('button', { name: `Continue with ${name}` });

/** The pages that the window asked the shell for, of which each waits until the test ends it. */
export interface Pages {
  /** Has the page that was asked for last give `answer`, GitHub's where none is given. */
  readonly came: (answer?: ProviderAnswer) => Promise<void>;
  /** Has the page that was asked for last end with `failure`. */
  readonly failed: (failure: ProviderFailure) => Promise<void>;
}

/** Has `shell` open each page that the window asks for, once more too, and give each up that it is told to. */
export function pagesOn(shell: StandInShell): Pages {
  const asked: ReturnType<typeof deferred<ProviderAnswer>>[] = [];
  const last = () => {
    const page = asked.at(-1);
    if (page === undefined) {
      throw new Error('the window asked for no page of a provider');
    }
    return page;
  };
  shell.answer('continue_with', () => {
    const page = deferred<ProviderAnswer>();
    asked.push(page);
    return page.promise;
  });
  shell.answer('open_provider_again', () => null);
  shell.answer('give_up_provider', () => null);
  return {
    came: (answer = answerOf('github')) => act(async () => last().resolve(answer)),
    failed: (failure) => act(async () => last().reject(failure)),
  };
}

/** Presses the button of the provider named `name`, and waits until the screen waits for its page. */
export async function providerPressed(name = 'GitHub'): Promise<void> {
  await userEvent.click(continueButton(name));
  await screen.findByText(`Waiting for ${name} in your browser.`);
}
