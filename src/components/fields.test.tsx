import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, type ReactElement, type ReactNode } from 'react';
import { expect, test, vi } from 'vitest';
import { moveClock, personWithClock } from '../../tests/window/clock';
import { expectWaiting, pressByKey } from '../../tests/window/controls';
import { draw } from '../../tests/window/draw';
import { dateParts, startDate } from '../../tests/window/locale';
import { codeBoxesNamed, expectAccessible } from '../../tests/window/page';
import { codeBoxesOf } from '../../tests/window/typing';
import {
  Button,
  Checkbox,
  FieldError,
  followRegion,
  Icons,
  Input,
  InputOTP,
  Label,
  Radio,
  RadioGroup,
  TextField,
} from './index';

const error = 'Your name was changed on another device while you were typing.';

/** A field of a name, invalid or not, with the words of its error. */
function nameField(invalid: boolean) {
  return (
    <TextField purpose="name" isInvalid={invalid} defaultValue="Olivia Owner">
      <Label>Your name</Label>
      <Input />
      <FieldError>{error}</FieldError>
    </TextField>
  );
}

test('components_007_an_invalid_field_says_the_words_of_its_error_as_an_alert', async () => {
  draw(nameField(true));

  expect(screen.getByRole('alert').textContent).toBe(error);
});

test('components_007_a_valid_field_shows_no_words_of_its_error', async () => {
  draw(nameField(false));

  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.queryByText(error)).toBeNull();
});

test('components_054_a_field_says_what_of_the_person_s_own_it_takes_and_one_that_takes_nothing_of_theirs_says_none', async () => {
  const purposes = ['name', 'email', 'current-password', 'new-password', 'one-time-code', null] as const;
  draw(
    purposes.map((purpose) => (
      <TextField key={purpose} purpose={purpose}>
        <Label>{`Field ${purpose}`}</Label>
        <Input />
      </TextField>
    )),
  );

  for (const purpose of purposes) {
    const field = screen.getByLabelText(`Field ${purpose}`);
    expect(field.getAttribute('autocomplete')).toBe(purpose);
  }
});

test('components_008_enter_in_a_field_sends_the_form_that_it_is_in_once', async () => {
  const sent = vi.fn((event: SubmitEvent) => event.preventDefault());
  draw(
    <form aria-label="Sign in" onSubmit={(event) => sent(event.nativeEvent as SubmitEvent)}>
      <TextField purpose={null}>
        <Label>Email</Label>
        <Input />
      </TextField>
      <Button type="submit" variant="primary">
        Sign in
      </Button>
    </form>,
  );
  await userEvent.click(screen.getByRole('textbox', { name: 'Email' }));

  await userEvent.keyboard('owner@example.com{Enter}');

  expect(sent).toHaveBeenCalledTimes(1);
});

/** A checkbox with its words, as the boards mount one. */
function summaryCheckbox() {
  return (
    <Checkbox>
      <Checkbox.Content>
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
        Weekly summary
      </Checkbox.Content>
    </Checkbox>
  );
}

/** Whether the checkbox or the radio named `name` is chosen, as a screen reader reads it. */
function chosen(role: 'checkbox' | 'radio', name: string): boolean {
  const control = screen.getByRole(role, { name });
  return control instanceof HTMLInputElement && control.checked;
}

test('components_009_each_click_flips_a_checkbox', async () => {
  const { root } = draw(summaryCheckbox());

  await userEvent.click(screen.getByText('Weekly summary'));
  expect(chosen('checkbox', 'Weekly summary')).toBe(true);
  await expectAccessible(root);

  await userEvent.click(screen.getByText('Weekly summary'));
  expect(chosen('checkbox', 'Weekly summary')).toBe(false);
});

test('components_009_each_space_flips_a_checkbox_that_has_focus', async () => {
  draw(summaryCheckbox());

  await pressByKey(screen.getByRole('checkbox', { name: 'Weekly summary' }), ' ');
  expect(chosen('checkbox', 'Weekly summary')).toBe(true);

  await userEvent.keyboard(' ');
  expect(chosen('checkbox', 'Weekly summary')).toBe(false);
});

/**
 * The radios of a role, one for each of the words of `roles`, which follow `icon` where it is given,
 * with the radio of `chosen` chosen, or none where it isn't given.
 */
function roleRadios(roles: readonly string[], chosen?: string, icon?: ReactNode) {
  return (
    <RadioGroup name="role" {...(chosen === undefined ? {} : { defaultValue: chosen })}>
      <Label>Role</Label>
      {roles.map((words) => (
        <Radio key={words} value={words}>
          <Radio.Content>
            <Radio.Control>
              <Radio.Indicator />
            </Radio.Control>
            {icon === undefined ? null : <>{icon} </>}
            {words}
          </Radio.Content>
        </Radio>
      ))}
    </RadioGroup>
  );
}

/** The roles of the dialog that invites someone. */
const ROLES = ['Admin', 'Member', 'Viewer'];

/** Roles whose words share their first letters, and one that holds a letter not at its start. */
const SHARED_LETTERS = ['Admin', 'Commenter', 'Member', 'Moderator', 'Viewer'];

/** Fails unless the radio named `name` has focus and is the one chosen. */
function expectOnAndChosen(name: string): void {
  expect(document.activeElement).toBe(screen.getByRole('radio', { name }));
  expect(
    screen.getAllByRole('radio').filter((radio) => radio instanceof HTMLInputElement && radio.checked),
  ).toEqual([screen.getByRole('radio', { name })]);
}

test('components_010_down_and_up_move_to_the_next_radio_and_the_one_before_and_choose_it', async () => {
  draw(roleRadios(ROLES, 'Member'));
  await userEvent.tab();
  expectOnAndChosen('Member');

  await userEvent.keyboard('{ArrowDown}');
  expectOnAndChosen('Viewer');

  await userEvent.keyboard('{ArrowUp}');
  expectOnAndChosen('Member');
});

test('components_010_space_chooses_the_radio_that_has_focus', async () => {
  draw(roleRadios(ROLES));
  await userEvent.tab();
  expect(chosen('radio', 'Admin')).toBe(false);

  await userEvent.keyboard(' ');

  expectOnAndChosen('Admin');
});

test('components_010_a_typed_letter_moves_to_the_next_radio_whose_words_start_with_it_and_chooses_it', async () => {
  draw(roleRadios(SHARED_LETTERS, 'Admin'));
  await userEvent.tab();
  expectOnAndChosen('Admin');

  await userEvent.keyboard('m');
  expectOnAndChosen('Member');

  await userEvent.keyboard('m');
  expectOnAndChosen('Moderator');
});

test('components_010_a_typed_letter_with_no_radio_after_the_one_with_focus_moves_to_the_first_whose_words_start_with_it', async () => {
  draw(roleRadios(SHARED_LETTERS, 'Admin'));
  await userEvent.tab();
  await userEvent.keyboard('m');
  await userEvent.keyboard('m');
  expectOnAndChosen('Moderator');

  await userEvent.keyboard('M');
  expectOnAndChosen('Member');

  await userEvent.keyboard('V');
  await userEvent.keyboard('a');
  expectOnAndChosen('Admin');
});

test('components_010_a_typed_letter_moves_to_a_radio_whose_words_follow_an_icon', async () => {
  draw(roleRadios(ROLES, 'Admin', <Icons.User />));
  await userEvent.tab();

  await userEvent.keyboard('v');

  expectOnAndChosen('Viewer');
});

test('components_010_a_letter_typed_with_ctrl_command_or_alt_or_one_that_starts_no_radio_s_words_moves_nothing', async () => {
  draw(roleRadios(SHARED_LETTERS, 'Admin'));
  await userEvent.tab();

  for (const keys of ['{Control>}m{/Control}', '{Meta>}m{/Meta}', '{Alt>}m{/Alt}', 'z']) {
    await userEvent.keyboard(keys);
    expectOnAndChosen('Admin');
  }
});

test('components_010_tab_which_types_no_letter_chooses_no_radio_whose_words_start_with_its_name', async () => {
  draw(
    <>
      {roleRadios(['Admin', 'Tablet'], 'Admin')}
      <Button>Save</Button>
    </>,
  );
  await userEvent.tab();
  expectOnAndChosen('Admin');

  await userEvent.tab();

  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Save' }));
  expect(chosen('radio', 'Admin')).toBe(true);
});

/** Six code boxes, in two groups of three, as the boards draw the two-step code, which wait where `waits` says so. */
function codeBoxes(waits: { readonly isWaiting?: boolean } = {}) {
  return (
    <InputOTP maxLength={6} aria-label="Two-step code" {...waits}>
      <InputOTP.Group>
        <InputOTP.Slot index={0} />
        <InputOTP.Slot index={1} />
        <InputOTP.Slot index={2} />
      </InputOTP.Group>
      <InputOTP.Separator />
      <InputOTP.Group>
        <InputOTP.Slot index={3} />
        <InputOTP.Slot index={4} />
        <InputOTP.Slot index={5} />
      </InputOTP.Group>
    </InputOTP>
  );
}

/**
 * The code that the boxes' input takes, the character that each box shows, an empty text where it
 * shows none, and which boxes the keys are on, counted from 0, by the `data-active` that a box's look
 * follows.
 */
function codeState(): { code: string; shown: (string | null)[]; on: number[] } {
  const input = codeBoxesNamed('Two-step code');
  const boxes = codeBoxesOf(input);
  return {
    code: input.value,
    shown: boxes.map((box) => box.textContent),
    on: boxes.flatMap((box, at) => (box.getAttribute('data-active') === 'true' ? [at] : [])),
  };
}

/**
 * Presses `keys` in the code boxes, and sends the page the event `selectionchange`, which the boxes
 * follow: a webview sends it as the caret of a field moves, and the page of a window test doesn't
 * (TEST-03). `person` presses them, where it is given.
 */
async function pressInBoxes(
  keys: string,
  person: { readonly keyboard: (keys: string) => Promise<unknown> } = userEvent,
): Promise<void> {
  await person.keyboard(keys);
  act(() => {
    document.dispatchEvent(new Event('selectionchange'));
  });
}

test('components_011_a_typed_character_fills_the_box_that_has_focus_and_moves_to_the_next', async () => {
  const { root } = draw(codeBoxes());
  await expectAccessible(root);
  await userEvent.tab();

  await pressInBoxes('4');

  expect(codeState()).toEqual({ code: '4', shown: ['4', '', '', '', '', ''], on: [1] });
});

test('components_011_left_and_right_move_between_the_boxes', async () => {
  draw(codeBoxes());
  await userEvent.tab();
  await pressInBoxes('421');

  await pressInBoxes('{ArrowLeft}');
  expect(codeState()).toEqual({ code: '421', shown: ['4', '2', '1', '', '', ''], on: [2] });

  await pressInBoxes('{ArrowRight}');
  expect(codeState()).toEqual({ code: '421', shown: ['4', '2', '1', '', '', ''], on: [3] });
});

test('components_011_a_pasted_code_fills_all_six_boxes_at_once', async () => {
  draw(codeBoxes());
  await userEvent.tab();

  await userEvent.paste('421337');

  expect(codeState()).toMatchObject({ code: '421337', shown: ['4', '2', '1', '3', '3', '7'] });
});

test('components_011_a_pasted_code_fills_all_six_boxes_without_the_whitespace_around_it_or_in_it', async () => {
  // The contract's codes take U+0085 as whitespace too, which `\s` doesn't.
  for (const pasted of ['421 337', ' 421337', '421337\n', '\u0085\t421\u00a0337 ']) {
    draw(codeBoxes());
    await userEvent.tab();

    await userEvent.paste(pasted);

    expect(codeState().code, JSON.stringify(pasted)).toBe('421337');
  }
});

test('components_011_backspace_in_an_empty_box_clears_the_box_before_it_and_moves_to_it', async () => {
  draw(codeBoxes());
  await userEvent.tab();
  await pressInBoxes('421');

  await pressInBoxes('{Backspace}');

  expect(codeState()).toEqual({ code: '42', shown: ['4', '2', '', '', '', ''], on: [2] });
});

test('components_011_backspace_in_a_box_that_holds_the_last_character_clears_it_and_stays_on_it', async () => {
  for (const [typed, code, shown, on] of [
    ['421337', '42133', ['4', '2', '1', '3', '3', ''], 5],
    ['421{ArrowLeft}', '42', ['4', '2', '', '', '', ''], 2],
  ] as const) {
    draw(codeBoxes());
    await userEvent.tab();
    await pressInBoxes(typed);
    expect(codeState().on).toEqual([on]);

    await pressInBoxes('{Backspace}');

    expect(codeState()).toEqual({ code, shown, on: [on] });
  }
});

test('components_011_backspace_in_a_box_with_characters_after_it_moves_them_one_box_back_and_moves_to_the_box_before_or_stays_on_the_first', async () => {
  // For 50 milliseconds after the code changes, input-otp's timers read where the caret is: one that
  // came between an arrow and its `selectionchange` would leave the keys on their box, so the test
  // moves the clock past them.
  const person = personWithClock();
  draw(codeBoxes());
  await person.tab();
  await pressInBoxes('421337', person);
  moveClock(50);
  await pressInBoxes('{ArrowLeft}', person);
  await pressInBoxes('{ArrowLeft}', person);
  expect(codeState().on).toEqual([3]);

  await pressInBoxes('{Backspace}', person);
  expect(codeState()).toEqual({ code: '42137', shown: ['4', '2', '1', '3', '7', ''], on: [2] });
  await pressInBoxes('{Backspace}', person);
  await pressInBoxes('{Backspace}', person);
  expect(codeState()).toEqual({ code: '437', shown: ['4', '3', '7', '', '', ''], on: [0] });

  await pressInBoxes('{Backspace}', person);
  expect(codeState()).toEqual({ code: '37', shown: ['3', '7', '', '', '', ''], on: [0] });
});

/** The field of an email address, which waits where `waiting`. */
function emailField(waiting: boolean) {
  return (
    <TextField purpose={null} isWaiting={waiting}>
      <Label>Email</Label>
      <Input />
    </TextField>
  );
}

test('components_042_a_field_of_which_nothing_says_that_it_waits_takes_letters', async () => {
  draw(
    <TextField purpose={null}>
      <Label>Email</Label>
      <Input />
    </TextField>,
  );
  await userEvent.tab();

  await userEvent.keyboard('7');

  const field = screen.getByRole('textbox', { name: 'Email' }) as HTMLInputElement;
  expect(field.value).toBe('7');
  expectWaiting(field, false);
});

/**
 * Fails unless the field that `field` draws, whose input `input` finds, and in which `typed` is
 * typed first, keeps its focus and `typed` while it waits, where a letter, Backspace and a paste
 * come, and takes a letter once its wait has ended.
 */
async function expectToWait(
  field: (waiting: boolean) => ReactElement,
  input: () => HTMLInputElement,
  typed: string,
): Promise<void> {
  const { root, redraw } = draw(field(false));
  await userEvent.tab();
  await userEvent.keyboard(typed);
  const element = input();

  redraw(field(true));
  await userEvent.keyboard('7{Backspace}');
  await userEvent.paste('1');

  expectWaiting(element, true);
  expect(element.value).toBe(typed);
  expect(document.activeElement).toBe(element);
  await expectAccessible(root);

  redraw(field(false));
  expect(document.activeElement).toBe(element);
  await userEvent.keyboard('7');
  expectWaiting(element, false);
  expect(element.value).toBe(`${typed}7`);
}

test('components_042_a_text_field_keeps_its_focus_and_its_words_while_it_waits_and_takes_a_letter_after', async () => {
  const email = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Email' });

  await expectToWait(emailField, email, 'owner');
});

test('components_042_the_code_boxes_keep_their_focus_and_the_code_while_they_wait_and_take_a_letter_after', async () => {
  await expectToWait(
    (isWaiting) => codeBoxes({ isWaiting }),
    () => codeBoxesNamed('Two-step code'),
    '421',
  );
});

test('components_042_tab_gives_a_field_that_waits_focus', async () => {
  draw(
    <>
      {emailField(true)}
      {codeBoxes({ isWaiting: true })}
    </>,
  );

  await userEvent.tab();
  expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Email' }));
  await userEvent.tab();
  expect(document.activeElement).toBe(codeBoxesNamed('Two-step code'));
});

test('components_012_a_date_field_writes_its_parts_in_the_order_of_the_device_s_region', async () => {
  followRegion('SE');
  const { root } = draw(startDate());
  expect(dateParts()).toEqual(['year, ', 'month, ', 'day, ']);
  await expectAccessible(root);

  followRegion('US');
  draw(startDate());
  expect(dateParts()).toEqual(['month, ', 'day, ', 'year, ']);
});
