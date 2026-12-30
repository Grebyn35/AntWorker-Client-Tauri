// The six code boxes of a code that a screen sends, with the line under them that says why the API
// refused the last one, which Verify your email draws, and the setup of an authenticator app, on its screen
// and in `security`'s dialog.

import { type Ref, useId } from 'react';
import { InputOTP } from '../components';

/**
 * What the code boxes take: the code, what is given each change of it, whether they wait, the line
 * of the code that the API refused, what names them, and the reference that takes their input.
 */
interface CodeBoxesProps {
  readonly code: string;
  readonly onCode: (code: string) => void;
  readonly isWaiting: boolean;
  /** The line that says why the API refused the last code, or `null` while it refused none. */
  readonly error: string | null;
  /** The ID of what names the boxes. */
  readonly labelledBy: string;
  /** The reference that takes the boxes' input, through which the screen gives it focus. */
  readonly field: Ref<HTMLInputElement>;
}

/**
 * The six code boxes, and the line under them, as an alert, that says why the API refused the
 * last code, which the boxes point to (SIGN_IN-017, SIGN_IN-040).
 */
export function CodeBoxes({ code, onCode, isWaiting, error, labelledBy, field }: CodeBoxesProps) {
  const errorId = useId();
  return (
    <div className="flex flex-col gap-2">
      <InputOTP
        ref={field}
        maxLength={6}
        value={code}
        onChange={onCode}
        isWaiting={isWaiting}
        isInvalid={error !== null}
        aria-labelledby={labelledBy}
        // HeroUI marks the boxes invalid for the eye alone: a screen reader hears the field so,
        // with the line that says why.
        aria-invalid={error !== null}
        aria-describedby={error === null ? undefined : errorId}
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
      {error === null ? null : (
        <p id={errorId} role="alert" className="type-meta text-red">
          {error}
        </p>
      )}
    </div>
  );
}
