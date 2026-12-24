// The field of a password, with the button that shows what it holds, which Sign in and Confirm it's
// you each draw (SIGN_IN-002).

import { type Ref, useState } from 'react';
import { Button, FieldError, Icons, InputGroup, Label, TextField, Tooltip } from '../components';
import { NO_COPY } from './no_copy';
import { say } from './words';

/** What the field takes. */
export interface PasswordFieldProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  /** Whether the field waits and its button is disabled, as while a request is under way. */
  readonly isWaiting: boolean;
  /** The line under the field of what the API refused of it, or `null`, where it refused nothing. */
  readonly error: string | null;
  /** Whether the field takes focus as it is first drawn. */
  readonly autoFocus: boolean;
  /** The input that the field takes the password in, which a screen moves focus to. */
  readonly inputRef?: Ref<HTMLInputElement>;
}

/**
 * The field `Password`, which hides what it holds until a press of `Show password`, the next of
 * which hides it again, and which gives no copy and no cut of it (SIGN_IN-002).
 */
export function PasswordField({
  value,
  onChange,
  isWaiting,
  error,
  autoFocus,
  inputRef,
}: PasswordFieldProps) {
  const [shown, setShown] = useState(false);
  return (
    <TextField
      name="password"
      type={shown ? 'text' : 'password'}
      value={value}
      onChange={onChange}
      isWaiting={isWaiting}
      isInvalid={error !== null}
      validationBehavior="aria"
      autoFocus={autoFocus}
    >
      <Label>{say.password}</Label>
      <InputGroup>
        <InputGroup.Input
          ref={inputRef}
          // The field gives no copy and no cut of the password, also while it shows (V3.4.3).
          {...NO_COPY}
        />
        <InputGroup.Suffix>
          <Tooltip>
            <Button
              variant="quiet"
              size="sm"
              aria-label={say.showPassword}
              aria-pressed={shown}
              isDisabled={isWaiting}
              onPress={() => setShown(!shown)}
            >
              <Icons.Eye />
            </Button>
            <Tooltip.Content>{say.showPassword}</Tooltip.Content>
          </Tooltip>
        </InputGroup.Suffix>
      </InputGroup>
      {error === null ? null : <FieldError>{error}</FieldError>}
    </TextField>
  );
}
