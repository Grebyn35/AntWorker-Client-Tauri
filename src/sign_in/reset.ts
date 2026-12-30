// What Reset password holds and does: what the person typed, the request that sets the new password,
// the one that asks for another code, and what the screen shows of each answer (SIGN_IN-070 to
// SIGN_IN-076).

import { type FormEvent, type RefObject, useEffect, useRef, useState } from 'react';
import { namesField, refusedAs, type SendFailure, send, toastDone, toastFailure } from '../shell';
import { useCapabilities, useReadCapabilitiesAgain } from '../startup';
import { refusedPassword } from './refusals';
import type { Wait } from './waits';
import { say } from './words';

/** What Reset password takes: the address, the wait of its button, and where it goes. */
export interface ResetProps {
  /** The address that the code was asked for. */
  readonly email: string;
  /** The wait of the button for the address (SIGN_IN-076). */
  readonly wait: Wait;
  /** Goes to the sign-in's form, once the password is set. */
  readonly changed: () => void;
  /** Goes back to the sign-in's form. */
  readonly toSignIn: () => void;
}

/** The code of the second factor that the screen asks for: none, the authenticator app's, or a recovery code. */
type Kind = 'none' | 'app' | 'recovery';

/** The field of the code of each kind but none, by its JSON Pointer in the request's body. */
const FIELD = { app: '/second_factor_code', recovery: '/recovery_code' } as const;

/** The request of the screen that is under way: of the new password, or of another code. */
type Working = 'reset' | 'send' | null;

/** A field of the screen: what it holds, and why the API refused that, or `null`. */
interface Field {
  readonly typed: string;
  readonly type: (typed: string) => void;
  readonly error: string | null;
  readonly refuse: (why: string | null) => void;
  readonly field: RefObject<HTMLInputElement | null>;
}

/** A field that holds nothing yet, of which nothing is refused. */
function useField(): Field {
  const [typed, type] = useState('');
  const [error, refuse] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  return { typed, type, error, refuse, field };
}

/** What the API refused of the request's fields, by the line that says why, or `null`, and the kind of code that then shows. */
interface Refused {
  readonly code: string | null;
  readonly password: string | null;
  readonly second: string | null;
  readonly kind: Kind;
}

/** What the screen shows beside its fields of `failure`, whose request sent `password`, while the field of `kind` shows. */
function refusedFields(failure: SendFailure, password: string, kind: Kind): Refused | null {
  const missing = refusedAs(failure, 'auth.second_factor_missing');
  const invalid = refusedAs(failure, 'auth.invalid_second_factor');
  // The API asks for a second factor of an account that has one, whichever of its codes the screen shows.
  const shown = kind === 'none' && (missing || invalid) ? 'app' : kind;
  const wrong = invalid || (kind !== 'none' && namesField(failure, FIELD[kind]));
  const refused: Refused = {
    code:
      refusedAs(failure, 'auth.invalid_reset_code') || namesField(failure, '/code')
        ? say.wrongResetCode
        : null,
    password: namesField(failure, '/password') ? refusedPassword(password) : null,
    second: wrong ? (shown === 'recovery' ? say.wrongRecoveryCode : say.wrongAppCode) : null,
    kind: shown,
  };
  return missing || (refused.code ?? refused.password ?? refused.second) !== null ? refused : null;
}

/** The state and the requests of Reset password. */
export function useReset({ email, wait, changed }: ResetProps) {
  const terms = useCapabilities().terms_of_service;
  const readCapabilitiesAgain = useReadCapabilitiesAgain();
  const [until, waitOn] = wait;
  const [working, setWorking] = useState<Working>(null);
  const [kind, setKind] = useState<Kind>('none');
  // Whether the API asked for the terms of service to be accepted, as of an account's first password.
  const [accepts, setAccepts] = useState(false);
  const code = useField();
  const password = useField();
  const second = useField();
  // The field that takes focus once it shows: a new object for each time, so that each moves it.
  const [focusOn, setFocusOn] = useState<{ readonly field: RefObject<HTMLInputElement | null> } | null>(null);
  useEffect(() => focusOn?.field.current?.focus(), [focusOn]);

  const refuse = (refused: Omit<Refused, 'kind'>): void => {
    code.refuse(refused.code);
    password.refuse(refused.password);
    second.refuse(refused.second);
  };
  const answered = (failure: SendFailure): void => {
    if (refusedAs(failure, 'auth.terms_version_not_current')) {
      readCapabilitiesAgain(() => {
        setWorking(null);
        setAccepts(true);
      });
      return;
    }
    setWorking(null);
    const fields = refusedFields(failure, password.typed, kind);
    if (fields !== null) {
      refuse(fields);
      setKind(fields.kind);
      if (fields.second !== null) {
        second.type('');
      }
      const first = fields.code !== null ? code : fields.password !== null ? password : second;
      setFocusOn({ field: first.field });
    } else if (!waitOn(failure)) {
      toastFailure(say.couldntResetPassword, failure);
    }
  };
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    // Whether a webview sends the form at Enter in a field while its button works or waits is the
    // webview's: the form sends nothing then all the same.
    if (working !== null || until !== null) {
      return;
    }
    setWorking('reset');
    refuse({ code: null, password: null, second: null });
    const body = {
      email,
      code: code.typed,
      password: password.typed,
      ...(kind === 'app' ? { second_factor_code: second.typed } : {}),
      ...(kind === 'recovery' ? { recovery_code: second.typed } : {}),
      ...(accepts && terms !== null ? { terms_version: terms.version } : {}),
    };
    send({ operation: 'POST /v1/password-resets/confirm', body }).then(() => {
      toastDone(say.passwordChanged, say.signInWithNew);
      changed();
    }, answered);
  };
  const sendAnother = (): void => {
    setWorking('send');
    send({ operation: 'POST /v1/password-resets', body: { email } }).then(
      () => {
        setWorking(null);
        toastDone(say.checkYourEmail, say.anotherCodeSent(email));
      },
      (failure: SendFailure) => {
        setWorking(null);
        toastFailure(say.couldntSendCode, failure);
      },
    );
  };
  const switchKind = (): void => {
    setKind(kind === 'app' ? 'recovery' : 'app');
    second.type('');
    second.refuse(null);
    setFocusOn({ field: second.field });
  };
  return { code, password, second, kind, working, until, accepts, submit, sendAnother, switchKind };
}
