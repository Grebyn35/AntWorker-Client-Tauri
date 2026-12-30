// The field `Recovery code`, which the two-step code, Confirm it's you and `security`'s dialog that changes
// the password each draw in the place of the code boxes, and Reset password in that of the field of the
// app's code (SIGN_IN-009, SIGN_IN-026, SIGN_IN-073, SECURITY-017).

import type { Ref } from 'react';
import { FieldError, Input, Label, TextField } from '../components';
import { NO_COPY } from './no_copy';
import { say } from './words';

/** What the field takes. */
interface RecoveryCodeFieldProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  /** Whether the field waits, as while a request is under way. */
  readonly isWaiting: boolean;
  /** Whether the API refused the code, which marks the field invalid, with the line under it that says so. */
  readonly wrong: boolean;
  /** The input that the field takes the code in, which a screen moves focus to. */
  readonly inputRef: Ref<HTMLInputElement>;
}

/**
 * The field `Recovery code`, whose placeholder is the form of a recovery code, with the line of a
 * wrong one under it where `wrong`, and which gives no copy and no cut of what it holds
 * (SIGN_IN-009, SIGN_IN-026, ADR-0046).
 */
export function RecoveryCodeField({ value, onChange, isWaiting, wrong, inputRef }: RecoveryCodeFieldProps) {
  return (
    <TextField
      name="recovery_code"
      purpose="one-time-code"
      value={value}
      onChange={onChange}
      isWaiting={isWaiting}
      isInvalid={wrong}
      validationBehavior="aria"
    >
      <Label>{say.recoveryCode}</Label>
      <Input ref={inputRef} placeholder={say.recoveryCodeForm} {...NO_COPY} />
      {wrong ? <FieldError>{say.wrongRecoveryCode}</FieldError> : null}
    </TextField>
  );
}
