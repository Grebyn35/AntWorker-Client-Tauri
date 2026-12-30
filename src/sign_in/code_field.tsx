// The field of a code that proves who the person is, in Confirm it's you and in `security`'s Change password:
// the code boxes of the authenticator app's code, or the field of a recovery code, with the link that shows the
// other.

import { type Ref, useId } from 'react';
import { InputOTP, Label, Link } from '../components';
import { RecoveryCodeField } from './recovery_code_field';
import { say } from './words';

/** What a code is: the authenticator app's, or one of the recovery codes. */
export type CodeKind = 'app' | 'recovery';

/** What the field of a code takes. */
interface CodeFieldProps {
  readonly kind: CodeKind;
  readonly code: string;
  readonly onCode: (code: string) => void;
  /** Whether the API refused the code. */
  readonly wrong: boolean;
  /**
   * Whether the field waits and the link is disabled: while the dialog's request is under way, and, in
   * Confirm it's you, while `Continue` waits after `request.rate_limited` (SIGN_IN-024, SIGN_IN-028).
   */
  readonly isWaiting: boolean;
  readonly fieldRef: Ref<HTMLInputElement>;
  readonly onSwitch: (kind: CodeKind) => void;
}

/**
 * The code boxes of the authenticator app's code, or the field of a recovery code, with the link
 * that shows the other (SIGN_IN-026), and the line of a code that the API refused (SIGN_IN-027).
 */
export function CodeField({ kind, code, onCode, wrong, isWaiting, fieldRef, onSwitch }: CodeFieldProps) {
  const labelId = useId();
  const errorId = useId();
  return (
    <div className="flex flex-col gap-2">
      {kind === 'app' ? (
        <div className="flex flex-col gap-2">
          <Label id={labelId}>{say.appCode}</Label>
          <InputOTP
            ref={fieldRef}
            maxLength={6}
            value={code}
            onChange={onCode}
            isWaiting={isWaiting}
            isInvalid={wrong}
            aria-labelledby={labelId}
            // HeroUI marks the boxes invalid for the eye alone: a screen reader hears the field so,
            // with the line that says why.
            aria-invalid={wrong}
            aria-describedby={wrong ? errorId : undefined}
          >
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
          {wrong ? (
            <p id={errorId} role="alert" className="type-meta text-red">
              {say.wrongAppCode}
            </p>
          ) : null}
        </div>
      ) : (
        <RecoveryCodeField
          value={code}
          onChange={onCode}
          isWaiting={isWaiting}
          wrong={wrong}
          inputRef={fieldRef}
        />
      )}
      <div>
        <Link isDisabled={isWaiting} onPress={() => onSwitch(kind === 'app' ? 'recovery' : 'app')}>
          {kind === 'app' ? say.useRecoveryCode : say.useApp}
        </Link>
      </div>
    </div>
  );
}
