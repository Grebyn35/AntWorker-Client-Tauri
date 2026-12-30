import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { failuresOfEachKind, TOO_MANY } from '../../tests/window/answers';
import {
  closedFading,
  expectDisabled,
  expectNoPressTaken,
  expectWaiting,
  expectWorking,
  focusComesBackTo,
} from '../../tests/window/controls';
import { copyAndCut, rangeOf } from '../../tests/window/copy';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectAccessible, expectInOrder, toastOf } from '../../tests/window/page';
import { expectToastOf } from '../../tests/window/profile';
import { PROOF, PROVE, PROVED, WRONG_CODE } from '../../tests/window/proof';
import {
  BY_PASSWORD,
  button,
  CODES,
  CODES_READ,
  CONFIRM_SETUP,
  dialog,
  dialogs,
  FACTORS,
  factorsRead,
  givesTheProofUp,
  isGone,
  leaves,
  NO_APP,
  OTHER_SETUP,
  OTHER_SETUP_READ,
  presses,
  requestsSent,
  SETUP,
  SETUP_READ,
  START_SETUP,
  savesTheCodes,
  securityShown,
  WAYS,
  WITH_APP,
  waysRead,
} from '../../tests/window/security';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { fieldErrors, labeledInput, refusal } from '../../tests/window/sign_in';
import { QrCode } from '../components';
import type { SetupResponse } from '../contract';

const SET_UP = 'Set up authenticator app';
const REPLACE = 'Replace authenticator app';
const SAVE = 'Save your recovery codes';

/** The words of the key of {@link SETUP}, as the dialog writes it. */
const KEY = 'JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP';

/** What the dialog says as alerts, in their order. */
const alertsOf = (of: string): (string | null)[] =>
  within(dialog(of))
    .queryAllByRole('alert')
    .map(({ textContent }) => textContent);

/** The line of a setup that ran out. */
const HAS_RUN_OUT = 'This setup has run out: one lasts 15 minutes. Start again to get a new code to scan.';

/** The refusal of a setup that ran out. */
const RAN_OUT = refusal(422, 'auth.setup_expired');

/** The code boxes of the dialog `of`. */
const boxes = (of: string): HTMLInputElement => labeledInput('Code from the app', dialog(of));

/** Opens the dialog that sets up an app, or that replaces one where `replaces`, on a stand-in that answers the app's code `replies`. */
async function scanning(replies: readonly Reply[] = [], replaces = false): Promise<StandInShell> {
  const shell = await securityShown({
    factors: [factorsRead(replaces ? WITH_APP : NO_APP), { kind: 'waits' }],
  });
  shell.replies(START_SETUP, SETUP_READ, OTHER_SETUP_READ);
  shell.replies(CONFIRM_SETUP, ...replies);
  await presses(replaces ? REPLACE : 'Set up');
  const title = replaces ? REPLACE : SET_UP;
  await waitFor(() => expect(document.activeElement).toBe(boxes(title)));
  return shell;
}

/** The name of the picture of the code to scan. */
const QR = 'QR code to scan with your authenticator app';

/** Fails unless the code to scan that `open` shows is that of `setup`. */
function expectCodeOf(open: HTMLElement, { uri }: SetupResponse): void {
  const picture = within(open).getByRole('img', { name: QR });
  const drawn = picture.querySelector('path')?.getAttribute('d') ?? '';
  expect(drawn).not.toBe('');
  expect(renderToStaticMarkup(<QrCode value={uri} size={132} />)).toContain(`d="${drawn}"`);
}

/** Types a code and presses Enter, which sends it. */
const sendsCode = () => userEvent.keyboard('482915{Enter}');

/** The codes that the window sent `shell`. */
const sent = (shell: StandInShell) => shell.requestsOf(CONFIRM_SETUP);

test('security_027_the_dialog_shows_the_setup_to_scan_with_focus_on_the_code_boxes', async () => {
  for (const [replaces, title, line, act] of [
    [
      false,
      SET_UP,
      'Scan the code with your authenticator app, then enter the 6-digit code it shows.',
      'Turn on',
    ],
    [
      true,
      REPLACE,
      'Scan the code with the new app, then enter the 6-digit code it shows. The old app stops working then, and you get new recovery codes.',
      'Replace app',
    ],
  ] as const) {
    await scanning([], replaces);

    const open = dialog(title);
    expectInOrder(
      within(open).getByRole('heading', { name: title }),
      within(open).getByText(line),
      within(open).getByRole('img', { name: QR }),
      within(open).getByText(KEY),
      dialogs(title, 'Copy key'),
      boxes(title),
      dialogs(title, 'Cancel'),
      dialogs(title, act),
    );
    expectCodeOf(open, SETUP);
    expect(boxes(title).getAttribute('aria-invalid')).not.toBe('true');
    expect(within(open).queryByRole('alert')).toBeNull();
    await expectAccessible(open);
    undrawAndRemoveStandInShell();
  }
});

test('security_027_the_key_is_copied_as_a_secret_by_its_button_alone', async () => {
  const shell = await scanning();
  shell.answer('copy_secret', () => null);

  await userEvent.click(dialogs(SET_UP, 'Copy key'));

  expect(shell.inputsOf('copy_secret')).toEqual([{ text: SETUP.secret }]);
  expect(copyAndCut(rangeOf(within(dialog(SET_UP)).getByText(KEY)))).toEqual({ copy: true, cut: true });
});

test('security_027_cancel_and_esc_close_the_dialog_and_a_press_outside_it_doesnt', async () => {
  const shell = await scanning();
  for (const close of [
    () => userEvent.click(dialogs(SET_UP, 'Cancel')),
    () => userEvent.keyboard('{Escape}'),
  ]) {
    await userEvent.keyboard('48');
    await userEvent.click(document.querySelector('.modal__backdrop') as Element);
    // The press took the focus, which React Aria gives back in the next frame.
    await waitFor(() => expect(document.activeElement).toBe(boxes(SET_UP)));
    expect(boxes(SET_UP).value).toBe('48');

    await close();

    await isGone(SET_UP);
    await focusComesBackTo(() => button('Set up'));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await presses('Set up');
    await waitFor(() => expect(document.activeElement).toBe(boxes(SET_UP)));
    expect(boxes(SET_UP).value).toBe('');
    // Each opening shows the setup that its own press started.
    expectCodeOf(dialog(SET_UP), OTHER_SETUP);
  }
  expect(sent(shell)).toEqual([]);
  expect(shell.requestsOf(FACTORS)).toHaveLength(1);
});

test('security_028_a_press_and_enter_send_the_code_and_nothing_goes_or_closes_meanwhile', async () => {
  for (const press of [
    () => userEvent.click(dialogs(SET_UP, 'Turn on')),
    () => userEvent.keyboard('{Enter}'),
  ]) {
    const shell = await scanning([{ kind: 'waits' }]);
    await userEvent.keyboard('4829');

    await press();

    expect(sent(shell)).toEqual([{ operation: CONFIRM_SETUP, body: { code: '4829' } }]);
    expectWorking(dialogs(SET_UP, 'Turn on'), true);
    expectWaiting(boxes(SET_UP), true);
    expectDisabled(dialogs(SET_UP, 'Cancel'), true);
    await expectNoPressTaken(userEvent.setup(), dialogs(SET_UP, 'Turn on'), () => sent(shell).length, 1);
    await userEvent.keyboard('{Escape}');
    await settled();
    expect(dialog(SET_UP)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('security_028_once_the_app_is_on_the_dialog_shows_its_codes_and_the_second_factors_are_read_again', async () => {
  const shell = await scanning([CODES_READ]);

  await sendsCode();

  await screen.findByRole('dialog', { name: SAVE });
  expect(screen.queryByText(KEY)).toBeNull();
  await requestsSent(shell, FACTORS, 2);
});

test('security_029_a_wrong_code_is_said_under_the_boxes_which_are_emptied_and_the_setup_stays', async () => {
  for (const failure of [refusal(422, 'auth.wrong_code'), fieldErrors('/code')]) {
    const shell = await scanning([failure, { kind: 'waits' }]);

    await sendsCode();

    const said = await within(dialog(SET_UP)).findByText(WRONG_CODE);
    expect(said.getAttribute('role')).toBe('alert');
    expect(boxes(SET_UP).value).toBe('');
    expect(boxes(SET_UP).getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(boxes(SET_UP));
    expect(within(dialog(SET_UP)).getByText(KEY)).toBeDefined();
    await userEvent.keyboard('4');
    expect(within(dialog(SET_UP)).getByText(WRONG_CODE)).toBeDefined();
    await userEvent.keyboard('{Backspace}');
    await sendsCode();
    expect(sent(shell)).toHaveLength(2);
    expect(within(dialog(SET_UP)).queryByText(WRONG_CODE)).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('security_029_a_wrong_code_that_a_press_of_the_button_sent_gives_the_boxes_the_focus_too', async () => {
  await scanning([refusal(422, 'auth.wrong_code')]);
  await userEvent.keyboard('482915');

  await userEvent.click(dialogs(SET_UP, 'Turn on'));

  await within(dialog(SET_UP)).findByText(WRONG_CODE);
  expect(document.activeElement).toBe(boxes(SET_UP));
});

test('security_030_a_setup_that_ran_out_gives_way_to_start_again_which_shows_a_new_one', async () => {
  const shell = await scanning([RAN_OUT]);
  await sendsCode();

  await waitFor(() => expect(document.activeElement).toBe(dialogs(SET_UP, 'Start again')));
  const line = within(dialog(SET_UP)).getByText(HAS_RUN_OUT);
  expectInOrder(
    within(dialog(SET_UP)).getByRole('heading', { name: SET_UP }),
    line,
    dialogs(SET_UP, 'Cancel'),
    dialogs(SET_UP, 'Start again'),
  );
  expect(within(dialog(SET_UP)).queryByText(KEY)).toBeNull();
  // A screen reader hears why the setup went, and no other failure is said.
  expect(alertsOf(SET_UP)).toEqual([HAS_RUN_OUT]);
  shell.replies(START_SETUP, { kind: 'waits' });
  await userEvent.click(dialogs(SET_UP, 'Start again'));
  expect(shell.requestsOf(START_SETUP)).toHaveLength(2);
  expectWorking(dialogs(SET_UP, 'Start again'), true);
  expectDisabled(dialogs(SET_UP, 'Cancel'), true);
  await userEvent.keyboard('{Escape}');
  await settled();
  await act(async () => shell.answerWaiting(START_SETUP, OTHER_SETUP_READ));

  expect(await within(dialog(SET_UP)).findByText('KRSX G5CT MVRX EZLU KRSX G5CT MVRX EZLU')).toBeDefined();
  expectCodeOf(dialog(SET_UP), OTHER_SETUP);
  await waitFor(() => expect(document.activeElement).toBe(boxes(SET_UP)));
  expect(boxes(SET_UP).value).toBe('');
  shell.replies(CONFIRM_SETUP, { kind: 'waits' });
  await sendsCode();
  expect(sent(shell)).toHaveLength(2);
});

test('security_030_an_app_that_was_to_replace_another_is_named_so_once_its_setup_ran_out_too', async () => {
  await scanning([RAN_OUT], true);

  await sendsCode();

  await waitFor(() => expect(document.activeElement).toBe(dialogs(REPLACE, 'Start again')));
  await userEvent.click(dialogs(REPLACE, 'Start again'));
  expect(await within(dialog(REPLACE)).findByRole('button', { name: 'Replace app' })).toBeDefined();
});

test('security_030_start_again_waits_under_the_proof_that_the_api_asks_for', async () => {
  const shell = await scanning([RAN_OUT]);
  await sendsCode();
  await waitFor(() => expect(document.activeElement).toBe(dialogs(SET_UP, 'Start again')));
  shell.replies(START_SETUP, PROOF);
  const [cancel, again] = [dialogs(SET_UP, 'Cancel'), dialogs(SET_UP, 'Start again')];

  await userEvent.click(again);

  await screen.findByRole('dialog', { name: "Confirm it's you" });
  expectWorking(again, true);
  expectDisabled(cancel, true);
  await givesTheProofUp();
  expectWorking(dialogs(SET_UP, 'Start again'), false);
  expect(alertsOf(SET_UP)).toEqual([HAS_RUN_OUT]);
  await waitFor(() => expect(document.activeElement).toBe(dialogs(SET_UP, 'Start again')));
});

test('security_030_the_new_setup_has_the_focus_on_its_code_boxes_also_where_it_comes_with_the_proof', async () => {
  for (const fades of [false, true]) {
    const shell = await scanning([RAN_OUT]);
    await sendsCode();
    await waitFor(() => expect(document.activeElement).toBe(dialogs(SET_UP, 'Start again')));
    shell.replies(START_SETUP, PROOF, OTHER_SETUP_READ);
    shell.replies(PROVE, PROVED);
    shell.replies(WAYS, waysRead(BY_PASSWORD));
    shell.replies(FACTORS, factorsRead(NO_APP));
    await userEvent.click(dialogs(SET_UP, 'Start again'));
    const proof = await screen.findByRole('dialog', { name: "Confirm it's you" });
    const field = await within(proof).findByLabelText('Password');
    const proves = () => userEvent.type(field, 'a password{Enter}');

    if (fades) {
      const endTheFade = await closedFading(proves);
      await waitFor(() => expect(boxes(SET_UP)).toBeDefined());
      await endTheFade();
    } else {
      await proves();
    }

    await waitFor(() => expect(screen.queryByRole('dialog', { name: "Confirm it's you" })).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(boxes(SET_UP)));
    undrawAndRemoveStandInShell();
  }
});

test('security_031_another_failure_of_the_code_is_said_above_the_buttons_by_what_was_tried', async () => {
  for (const [replaces, title, said] of [
    [false, SET_UP, "Couldn't turn on two-step verification"],
    [true, REPLACE, "Couldn't replace the app"],
  ] as const) {
    for (const failure of failuresOfEachKind('request.email_unverified')) {
      await scanning([failure], replaces);

      await sendsCode();

      if (failure.kind === 'no_answer' || failure.kind === 'answered') {
        await expectToastOf(failure, said);
        expect(within(dialog(title)).queryByRole('alert')).toBeNull();
      } else {
        const line = await within(dialog(title)).findByRole('alert');
        expect(line.textContent?.startsWith(`${said}. Try again`)).toBe(true);
        expectInOrder(boxes(title), line, dialogs(title, 'Cancel'));
      }
      expect(boxes(title).value).toBe('482915');
      undrawAndRemoveStandInShell();
    }
  }
});

test('security_031_a_failure_of_start_again_is_said_so_too_and_too_many_tries_have_the_button_wait', async () => {
  const shell = await scanning([RAN_OUT]);
  await sendsCode();
  await waitFor(() => expect(document.activeElement).toBe(dialogs(SET_UP, 'Start again')));
  shell.replies(START_SETUP, { kind: 'undocumented' }, TOO_MANY);

  await userEvent.click(dialogs(SET_UP, 'Start again'));

  await waitFor(() =>
    expect(alertsOf(SET_UP)).toEqual([HAS_RUN_OUT, "Couldn't start the setup. Try again."]),
  );
  await userEvent.click(dialogs(SET_UP, 'Start again'));
  expect(
    await within(dialog(SET_UP)).findByText('Too many tries. You can try again in 12 minutes.'),
  ).toBeDefined();
  expectWaiting(dialogs(SET_UP, 'Start again'), true);
  undrawAndRemoveStandInShell();
  await scanning([TOO_MANY]);
  await sendsCode();
  await within(dialog(SET_UP)).findByText('Too many tries. You can try again in 12 minutes.');
  expectWaiting(dialogs(SET_UP, 'Turn on'), true);
});

test('security_032_an_app_that_is_on_once_the_person_left_the_page_is_said_and_its_codes_show_nowhere', async () => {
  for (const [replaces, title] of [
    [false, 'Two-step verification is on'],
    [true, 'Authenticator app replaced'],
  ] as const) {
    const shell = await scanning([{ kind: 'waits' }], replaces);
    await sendsCode();
    await leaves();

    await act(async () => shell.answerWaiting(CONFIRM_SETUP, CODES_READ));

    await waitFor(() => expect(toastOf(title)).toBeDefined());
    expect(screen.queryByRole('dialog')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('security_032_only_their_own_button_closes_the_codes_and_a_toast_says_what_was_done', async () => {
  for (const [replaces, title] of [
    [false, 'Two-step verification is on'],
    [true, 'Authenticator app replaced'],
  ] as const) {
    const shell = await scanning([CODES_READ], replaces);
    await sendsCode();
    await screen.findByRole('dialog', { name: SAVE });
    await act(async () => shell.answerWaiting(FACTORS, factorsRead(WITH_APP)));
    const open = dialog(SAVE);
    expectInOrder(
      within(open).getByRole('heading', { name: SAVE }),
      within(open).getByText(
        'Each code signs you in once if you lose your app. They are shown only now, so keep them somewhere safe.',
      ),
      within(open).getByRole('list'),
      dialogs(SAVE, 'Copy all codes'),
      dialogs(SAVE, 'I have saved them'),
    );
    expect(
      within(open)
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent),
    ).toEqual(CODES);
    await expectAccessible(open);
    shell.answer('copy_secret', () => null);
    await userEvent.click(dialogs(SAVE, 'Copy all codes'));
    expect(shell.inputsOf('copy_secret')).toEqual([{ text: CODES.join('\n') }]);
    expect(copyAndCut(rangeOf(within(open).getByRole('list')))).toEqual({ copy: true, cut: true });

    await savesTheCodes();

    const toast = toastOf(title);
    expect(within(toast).queryAllByText('Sign-in now asks for a code from your app.')).toHaveLength(
      replaces ? 0 : 1,
    );
    await focusComesBackTo(() => button(REPLACE));
    await userEvent.click(within(toast).getByRole('button', { name: 'Close' }));
    undrawAndRemoveStandInShell();
  }
});
