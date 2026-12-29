// The field of the person's email address, which Sign in, Create account and Forgot password each draw.

import type { Ref } from 'react';
import { FieldError, InputGroup, Label, TextField } from '../components';
import { say } from './words';

/** What the field takes. */
interface EmailFieldProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  /** Whether the field waits, as while a request is under way. */
  readonly isWaiting: boolean;
  /** The line under the field of what the API refused of it, or `null`. */
  readonly error: string | null;
  /** Whether the field is marked with no line of its own, as where the API refused it with the password together. */
  readonly isInvalid?: boolean;
  /** Whether the field takes focus as it is first drawn. */
  readonly autoFocus: boolean;
  /** The input that the field takes the address in, which a screen moves focus to. */
  readonly inputRef: Ref<HTMLInputElement>;
}

/** The field `Email`, whose placeholder is an example of an address (SIGN_IN-001, SIGN_IN-061, SIGN_IN-067). */
export function EmailField({
  value,
  onChange,
  isWaiting,
  error,
  isInvalid = false,
  autoFocus,
  inputRef,
}: EmailFieldProps) {
  return (
    <TextField
      name="email"
      type="email"
      purpose="email"
      value={value}
      onChange={onChange}
      isWaiting={isWaiting}
      isInvalid={error !== null || isInvalid}
      validationBehavior="aria"
      autoFocus={autoFocus}
    >
      <Label>{say.email}</Label>
      <InputGroup>
        <InputGroup.Input ref={inputRef} placeholder={say.emailExample} />
      </InputGroup>
      {error === null ? null : <FieldError>{error}</FieldError>}
    </TextField>
  );
}
