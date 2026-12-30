// The field of a password, with the button that shows what it holds, which Sign in, Create account,
// Reset password and Confirm it's you each draw (SIGN_IN-002), and `security`'s two dialogs of a password.

import { type Ref, useState } from 'react';
import { Button, Description, FieldError, Icons, InputGroup, Label, TextField, Tooltip } from '../components';
import { NO_COPY } from './no_copy';
import { say } from './words';

/**
 * Which password the field takes: `held`, the one that the person has, or `current`, the same beside a new
 * one, and `chosen`, one that they choose where they have none, or `new`, one in the place of another.
 */
type PasswordKind = 'held' | 'current' | 'chosen' | 'new';

/** How the label names the password of each kind, and whether the person chooses it here, under which a line says how long one is. */
const KINDS: Readonly<Record<PasswordKind, { readonly label: string; readonly isChosen: boolean }>> = {
  held: { label: say.password, isChosen: false },
  current: { label: say.currentPassword, isChosen: false },
  chosen: { label: say.password, isChosen: true },
  new: { label: say.newPassword, isChosen: true },
};

/** What the field takes. */
interface PasswordFieldProps {
  readonly kind: PasswordKind;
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
 * The field of a password, named by its `kind`, which hides what it holds until a press of `Show password`,
 * the next of which hides it again, and which gives no copy and no cut of it (SIGN_IN-002). One that the
 * person chooses says under it how long a password is, until the API refuses it (SIGN_IN-061, SIGN_IN-070).
 */
export function PasswordField({
  kind,
  value,
  onChange,
  isWaiting,
  error,
  autoFocus,
  inputRef,
}: PasswordFieldProps) {
  const [shown, setShown] = useState(false);
  const { label, isChosen } = KINDS[kind];
  return (
    <TextField
      name="password"
      purpose={isChosen ? 'new-password' : 'current-password'}
      type={shown ? 'text' : 'password'}
      value={value}
      onChange={onChange}
      isWaiting={isWaiting}
      isInvalid={error !== null}
      validationBehavior="aria"
      autoFocus={autoFocus}
    >
      <Label>{label}</Label>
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
      {isChosen && error === null ? <Description>{say.atLeast8}</Description> : null}
      {error === null ? null : <FieldError>{error}</FieldError>}
    </TextField>
  );
}
