// The fields whose behavior is the client's beside what HeroUI's parts give: the error of a
// field, which says its words as an alert (UI-10), and the group of radios, in which a typed
// letter jumps (UI-10). The search field is `search-field.tsx`'s, and the other fields are
// HeroUI's parts as they are, which the area's index file gives.

import {
  type FieldErrorProps,
  FieldError as HeroFieldError,
  RadioGroup as HeroRadioGroup,
  type RadioGroupProps,
} from '@heroui/react';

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
