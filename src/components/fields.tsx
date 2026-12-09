// The fields whose behavior is the client's beside what HeroUI's parts give: the error of a
// field, which says its words as an alert (UI-10), the group of radios, in which a typed letter
// jumps (UI-10), and the date field, which writes its parts in the order of the device's region
// (UI-12). The other fields are HeroUI's parts as they are, which the area's index file gives.

import {
  type DateFieldProps,
  type FieldErrorProps,
  DateField as HeroDateField,
  FieldError as HeroFieldError,
  RadioGroup as HeroRadioGroup,
  type RadioGroupProps,
} from '@heroui/react';
import { type DateValue, I18nProvider } from 'react-aria-components';
import { dateLocale } from './dates';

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
 * Moves to the first radio of the group whose words start with the letter that was typed, and
 * chooses it, as ↑ and ↓ do (COMPONENTS-010).
 */
function jumpToLetter(this: HTMLDivElement, event: KeyboardEvent): void {
  const letter = event.key.toLocaleLowerCase();
  if (letter.length !== 1 || letter.trim() === '' || event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  const radios = this.querySelectorAll<HTMLInputElement>('input[type="radio"]:not(:disabled)');
  const match = Array.from(radios).find((radio) =>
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
 * A group of radios, of which one is chosen: ↑ and ↓ move through them, and a typed letter
 * jumps to the first one whose words start with it (COMPONENTS-010).
 */
export function RadioGroup(props: Omit<RadioGroupProps, 'ref'>) {
  return <HeroRadioGroup ref={takeLetters} {...props} />;
}

/**
 * A date field, whose parts stand in the order, and with the marks between them, that the
 * device's region gives, as `formatDate` writes a date (COMPONENTS-012). Its parts are HeroUI's:
 * `DateField.Group`, `DateField.Input` and the others.
 */
export function DateField<T extends DateValue>(props: DateFieldProps<T>) {
  return (
    <I18nProvider locale={dateLocale()}>
      <HeroDateField {...props} />
    </I18nProvider>
  );
}
DateField.Root = DateField;
DateField.Group = HeroDateField.Group;
DateField.Input = HeroDateField.Input;
DateField.InputContainer = HeroDateField.InputContainer;
DateField.Segment = HeroDateField.Segment;
DateField.Prefix = HeroDateField.Prefix;
DateField.Suffix = HeroDateField.Suffix;
