// The dialog that changes the password, `Dlg-04-Passwords.dc.html`, by the current one, and by a code of the
// account's authenticator app or a recovery code where it has an app, `POST /v1/users/me/password/change`
// (SECURITY-017 to SECURITY-021).

import { type RefObject, useEffect, useRef, useState } from 'react';
import { useOpening } from '../components';
import type { SecondFactorsResponse } from '../contract';
import {
  DialogForm,
  DialogFrame,
  type LostFocus,
  namesField,
  refusedAs,
  type SendFailure,
  send,
  toastDone,
  useLosesFocus,
  useLostFocus,
  useRequests,
} from '../shell';
import { CodeField, type CodeKind, PasswordField, refusedPassword } from '../sign_in';
import { useHoldSession } from '../startup';
import { say } from './words';

/** What the dialog takes. */
interface ChangePasswordProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** The account's second factors, as the page holds them, or `null` while it holds none: the dialog asks for the code of an app among them. */
  readonly factors: SecondFactorsResponse | null;
}

/** The dialog, of which each opening draws one of its own. */
export function ChangePassword(props: ChangePasswordProps) {
  return <Dialog key={useOpening(props.isOpen)} {...props} />;
}

/** What the API refused of the fields: the lines under the two passwords, and whether the code was wrong. */
interface Refused {
  readonly current: string | null;
  readonly next: string | null;
  readonly code: boolean;
}

/** Nothing refused. */
const NONE: Refused = { current: null, next: null, code: false };

/** What the API refused, by `failure`, of the fields, of which `next` holds the new password. */
function refusedOf(failure: SendFailure, next: string): Refused {
  return {
    current: refusedAs(failure, 'auth.wrong_password')
      ? say.wrongPassword
      : namesField(failure, '/current_password')
        ? say.yourCurrentPassword
        : null,
    next: namesField(failure, '/password') ? refusedPassword(next) : null,
    code:
      refusedAs(failure, 'auth.wrong_second_factor') ||
      namesField(failure, '/code') ||
      namesField(failure, '/recovery_code'),
  };
}

/** The fields of the dialog, and what each holds and shows. */
function useFields(factors: SecondFactorsResponse | null) {
  const hasApp = factors !== null && factors.totp !== null;
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [code, setCode] = useState('');
  const [kind, setKind] = useState<CodeKind>('app');
  // The API asks for a code of an account whose app the page doesn't know of, as where its read failed.
  const [asked, setAsked] = useState(false);
  const [refused, setRefused] = useState(NONE);
  // Each read of the second factors gives an object of its own, and says whether there is an app: where there
  // is none, the field of the code goes, with all that it held.
  const [read, setRead] = useState(factors);
  if (read !== factors) {
    setRead(factors);
    setAsked(false);
    if (!hasApp) {
      setKind('app');
      setCode('');
      setRefused({ ...refused, code: false });
    }
  }
  const refs: Readonly<Record<keyof Refused, RefObject<HTMLInputElement | null>>> = {
    current: useRef<HTMLInputElement>(null),
    next: useRef<HTMLInputElement>(null),
    code: useRef<HTMLInputElement>(null),
  };
  // Focus moves to the field that an answer names, or to that of the code that a link shows, once it is
  // drawn: a new object for each, so that each moves it.
  const [focusOn, setFocusOn] = useState<{ readonly field: keyof Refused } | null>(null);
  const field = useRef(refs);
  useEffect(() => {
    if (focusOn !== null) {
      field.current[focusOn.field].current?.focus();
    }
  }, [focusOn]);
  const asksCode = hasApp || asked;
  /** Shows what the API refused of the fields, and gives whether it refused one, or asked for a code. */
  const shows = (failure: SendFailure): boolean => {
    // Read as the answer comes: the field may have gone since the press, with an app that another device removed.
    const isAsked = refs.code.current === null && refusedAs(failure, 'auth.second_factor_required');
    const now = refusedOf(failure, next);
    const first = isAsked ? 'code' : (['current', 'next', 'code'] as const).find((each) => now[each]);
    if (first === undefined) {
      return false;
    }
    setRefused(now);
    if (isAsked || now.code) {
      setAsked(true);
      setCode('');
    }
    setFocusOn({ field: first });
    return true;
  };
  const switchTo = (kind: CodeKind): void => {
    setKind(kind);
    setCode('');
    setRefused({ ...refused, code: false });
    setFocusOn({ field: 'code' });
  };
  /** What the request holds of the fields. */
  const body = (): { current_password: string; password: string; code?: string; recovery_code?: string } => ({
    current_password: current,
    password: next,
    ...(asksCode ? (kind === 'app' ? { code } : { recovery_code: code }) : {}),
  });
  return {
    current,
    setCurrent,
    next,
    setNext,
    code,
    setCode,
    kind,
    switchTo,
    asksCode,
    refused,
    forget: () => setRefused(NONE),
    refs,
    shows,
    body,
  };
}

/** The field of the code, which tells `focus` where it goes while the focus is in it, as with an app that another device removed. */
function CodeOfApp({ fields, isWaiting, focus }: CodeOfAppProps) {
  return (
    <div ref={useLosesFocus<HTMLDivElement>(focus)} className="contents">
      <CodeField
        kind={fields.kind}
        code={fields.code}
        onCode={fields.setCode}
        wrong={fields.refused.code}
        isWaiting={isWaiting}
        fieldRef={fields.refs.code}
        onSwitch={fields.switchTo}
      />
    </div>
  );
}

/** What {@link CodeOfApp} takes. */
interface CodeOfAppProps {
  readonly fields: ReturnType<typeof useFields>;
  readonly isWaiting: boolean;
  readonly focus: LostFocus;
}

/** One opening of the dialog. */
function Dialog({ isOpen, onClose, factors }: ChangePasswordProps) {
  const hold = useHoldSession();
  const requests = useRequests(isOpen);
  const fields = useFields(factors);
  const focus = useLostFocus(() => fields.refs.current.current?.focus());
  const change = (): void =>
    requests.sends({
      title: say.couldntChangePassword,
      send: async () => {
        fields.forget();
        const answer = await send({ operation: 'POST /v1/users/me/password/change', body: fields.body() });
        onClose();
        toastDone(say.passwordChanged, say.othersWereSignedOut);
        hold(answer.body);
      },
      shows: fields.shows,
    });
  const { refused, refs } = fields;
  return (
    <DialogFrame isOpen={isOpen} onClose={onClose} isHeld={requests.working}>
      <DialogForm
        icon="Lock"
        title={say.changePassword}
        line={say.othersAreSignedOut}
        requests={requests}
        submit={say.changePassword}
        onSubmit={change}
      >
        <PasswordField
          kind="current"
          value={fields.current}
          onChange={fields.setCurrent}
          isWaiting={requests.working}
          error={refused.current}
          autoFocus
          inputRef={refs.current}
        />
        <PasswordField
          kind="new"
          value={fields.next}
          onChange={fields.setNext}
          isWaiting={requests.working}
          error={refused.next}
          autoFocus={false}
          inputRef={refs.next}
        />
        {fields.asksCode ? <CodeOfApp fields={fields} isWaiting={requests.working} focus={focus} /> : null}
      </DialogForm>
    </DialogFrame>
  );
}
