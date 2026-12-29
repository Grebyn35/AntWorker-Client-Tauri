// The fields whose behavior is the client's beside what HeroUI's parts give: the text field and
// the code boxes, which keep their focus while they wait (UI-10, ADR-0066), the error of a field,
// which says its words as an alert (UI-10), and the group of radios, in which a typed letter jumps
// (UI-10). The search field is `search-field.tsx`'s, and the other fields are HeroUI's parts as
// they are, which the area's index file gives.

import {
  type FieldErrorProps,
  FieldError as HeroFieldError,
  InputOTP as HeroInputOtp,
  type InputOTPProps as HeroInputOtpProps,
  RadioGroup as HeroRadioGroup,
  TextField as HeroTextField,
  type TextFieldProps as HeroTextFieldProps,
  type RadioGroupProps,
} from '@heroui/react';
import { type ReactNode, useContext } from 'react';
import { InputContext } from 'react-aria-components';

/**
 * What of the person's own a text field takes (UI-14), as HTML's `autocomplete` names it: their name,
 * an email address of theirs, the password that they have, one that they choose, or a code that proves
 * who they are, which works once.
 */
type Purpose = 'name' | 'email' | 'current-password' | 'new-password' | 'one-time-code';

/** What a text field takes: HeroUI's properties, with what it holds as elements, its purpose, and whether it waits. */
interface TextFieldProps extends Omit<HeroTextFieldProps, 'children' | 'isReadOnly' | 'autoComplete'> {
  readonly children: ReactNode;
  /** What of the person's own the field takes, or `null` where it takes nothing of theirs, as a workspace's name is. */
  readonly purpose: Purpose | null;
  /** Whether the field waits, as while the request of its form is under way: until then, it takes no letter. */
  readonly isWaiting?: boolean;
}

/**
 * What a text field holds, whose box says that it takes no letter where `isWaiting`: React Aria
 * gives a field's box what it is by `InputContext`, and has no property for this.
 */
function FieldParts({ isWaiting, children }: { readonly isWaiting: boolean; readonly children: ReactNode }) {
  const box = useContext(InputContext);
  return <InputContext value={isWaiting ? { ...box, 'aria-disabled': true } : box}>{children}</InputContext>;
}

/**
 * A text field, which holds its label, its box, its description and its error together
 * (COMPONENTS-007, COMPONENTS-008), and whose box says its `purpose` (COMPONENTS-054). While `isWaiting` holds, it takes no letter, with the look of a
 * field that is disabled, but keeps the focus and the words that it has, and a screen reader hears
 * it as a field that takes none (COMPONENTS-042).
 */
export function TextField({ isWaiting = false, purpose, children, ...props }: TextFieldProps) {
  return (
    <HeroTextField
      {...props}
      {...(purpose === null ? {} : { autoComplete: purpose })}
      isReadOnly={isWaiting}
      {...(isWaiting ? { 'data-waiting': true } : {})}
    >
      <FieldParts isWaiting={isWaiting}>{children}</FieldParts>
    </HeroTextField>
  );
}
TextField.Root = TextField;

/** What the code boxes take: HeroUI's properties, and whether they wait. */
interface InputOtpProps extends Omit<HeroInputOtpProps, 'readOnly' | 'aria-disabled'> {
  /** Whether the boxes wait, as while the request of their form is under way: until then, they take no character. */
  readonly isWaiting?: boolean;
}

/** `pasted` with no whitespace, that of the contract's codes, which is `\s` and U+0085. */
const withoutWhitespace = (pasted: string): string => pasted.replace(/[\s\u0085]/g, '');

/**
 * The boxes of a code, one for each of its characters, which take a typed character and a paste of
 * the whole code, without its whitespace (COMPONENTS-011). While `isWaiting` holds, they wait as a
 * text field does (COMPONENTS-042).
 */
// biome-ignore lint/style/useNamingConvention: the kit's name, which its previews and the boards read
export function InputOTP({ isWaiting = false, ...props }: InputOtpProps) {
  return (
    <HeroInputOtp
      {...props}
      readOnly={isWaiting}
      aria-disabled={isWaiting || undefined}
      // With `pasteTransformer`, input-otp puts a paste into the boxes itself, also into ones that
      // are `readOnly`.
      {...(isWaiting ? {} : { pasteTransformer: withoutWhitespace })}
    />
  );
}
InputOTP.Root = InputOTP;
InputOTP.Group = HeroInputOtp.Group;
InputOTP.Slot = HeroInputOtp.Slot;
InputOTP.Separator = HeroInputOtp.Separator;

/**
 * The words of a field's error, which the field shows while it is invalid, as an alert, so that
 * a screen reader says them as they appear (COMPONENTS-007).
 */
export function FieldError({ children, ...props }: FieldErrorProps) {
  return (
    <HeroFieldError {...props}>
      {(validation) => (
        <span role="alert">{typeof children === 'function' ? children(validation) : children}</span>
      )}
    </HeroFieldError>
  );
}

/**
 * Moves to the next radio of the group, after the one that has focus, whose words start with the
 * letter that was typed, a key of one character with neither Ctrl, ⌘ nor Alt, or else to the first
 * such radio of the group, and chooses it, as ↑ and ↓ do, as React Aria's menus and lists move at a
 * letter typed alone (COMPONENTS-010).
 */
function jumpToLetter(this: HTMLDivElement, event: KeyboardEvent): void {
  const letter = event.key.toLocaleLowerCase();
  if (letter.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  const radios = Array.from(this.querySelectorAll<HTMLInputElement>('input[type="radio"]:not(:disabled)'));
  const active = document.activeElement;
  const focused = active instanceof HTMLInputElement ? radios.indexOf(active) : -1;
  const match = [...radios.slice(focused + 1), ...radios.slice(0, focused + 1)].find((radio) =>
    (radio.closest('label')?.textContent ?? '').trim().toLocaleLowerCase().startsWith(letter),
  );
  if (match !== undefined) {
    match.focus();
    match.click();
  }
}

/** Has `group` take the typed letters of `jumpToLetter`, until React lets go of it. */
function takeLetters(group: HTMLDivElement): () => void {
  group.addEventListener('keydown', jumpToLetter);
  return () => group.removeEventListener('keydown', jumpToLetter);
}

/**
 * A group of radios, of which one is chosen: ↑ and ↓ move through them, and a typed letter moves
 * to the next one whose words start with it, round to the first (COMPONENTS-010).
 */
export function RadioGroup(props: Omit<RadioGroupProps, 'ref'>) {
  return <HeroRadioGroup ref={takeLetters} {...props} />;
}
