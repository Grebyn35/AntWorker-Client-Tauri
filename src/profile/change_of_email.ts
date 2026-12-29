// What the dialog that changes the account's email address holds and does: its two steps, the requests of
// each, and what it shows of each answer (PROFILE-019 to PROFILE-027).

import { type RefObject, useRef, useState } from 'react';
import {
  type LineFailure,
  type SendFailure,
  send as sendRequest,
  toastDone,
  toastFailure,
  useWait,
} from '../shell';
import { useHoldSession, useUntilSessionEnds } from '../startup';
import { useDrawn } from './drawn';
import { say } from './words';

/** The step that the dialog is at: the new address, or the code that was sent to it. */
type Step = 'address' | 'code';

/** The request of the dialog that is under way: of a code, or of the change with one. */
type Working = 'send' | 'confirm' | null;

/** A field of the dialog. */
interface Field {
  /** What it holds of what the person typed: the field of the address leaves out the spaces around it. */
  readonly typed: string;
  readonly type: (typed: string) => void;
  /** Why the API refused that, or `null`. */
  readonly error: string | null;
  readonly field: RefObject<HTMLInputElement | null>;
}

/** A failure of which the person can fix nothing, with what was tried. */
interface Failed {
  readonly title: string;
  readonly failure: LineFailure;
}

/** The change of the address, as the dialog draws it. */
export interface Change {
  readonly step: Step;
  readonly working: Working;
  /** The failure of the last request, where neither a field's line, a wait nor a toast says it: the line over the buttons does, but of one that ended as `answered` (SHELL-066). */
  readonly failed: Failed | null;
  readonly address: Field;
  readonly code: Field;
  /** The address that the last code was sent to. */
  readonly sentTo: string;
  /** Until when the address that the field of the first step holds takes no more code, or `null`. */
  readonly sendUntil: Date | null;
  /** Until when no more code is tried, or `null`. */
  readonly confirmUntil: Date | null;
  /** Has a code sent: to the address that the field of the first step holds, or another to the one that the last went to. */
  readonly send: () => void;
  /** Changes the address with the code that was typed. */
  readonly confirm: () => void;
  /** Goes back to the first step, whose field holds the address that it held before. */
  readonly toAddress: () => void;
}

/** The code of `failure`, where it is a refusal, or of the general refusal that an area answered. */
function codeOf(failure: SendFailure): string | null {
  return 'code' in failure ? failure.code : null;
}

/** Whether `failure` is a refusal whose field errors name `field`. */
function names(failure: SendFailure, field: string): boolean {
  return (
    failure.kind === 'refusal' &&
    failure.code === 'request.invalid_fields' &&
    (failure.errors ?? []).some((error) => error.field === field)
  );
}

/** Why the API refused the address of `failure`'s request, or `null` where it refused another thing. */
function refusedAddress(failure: SendFailure): string | null {
  if (codeOf(failure) === 'auth.email_in_use') {
    return say.addressInUse;
  }
  return names(failure, '/email') ? say.validEmail : null;
}

/** Why the API refused the code of `failure`'s request, or `null` where it refused another thing. */
function refusedCode(failure: SendFailure): string | null {
  if (codeOf(failure) === 'auth.code_expired') {
    return say.codeRanOut;
  }
  return codeOf(failure) === 'auth.wrong_code' || names(failure, '/code') ? say.wrongCode : null;
}

/** A field of the dialog, with what says why the API refused what it holds, which gives it focus, or takes that away. */
function useField() {
  const [typed, type] = useState('');
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const refused = (why: string): void => {
    setError(why);
    field.current?.focus();
  };
  return { typed, type, error, field, refused, clear: () => setError(null) };
}

/** A request of the dialog: what it is for, what sends it, and what it shows of a failure itself, where it does. */
interface Request {
  readonly as: Exclude<Working, null>;
  /** What was tried, in the words of the control that was pressed. */
  readonly title: string;
  readonly send: () => Promise<void>;
  readonly shows: (failure: SendFailure) => boolean;
}

/** The requests of the dialog that `isOpen`, one at a time, and what became of the last. */
function useRequests(isOpen: boolean, onClose: () => void) {
  const drawn = useDrawn(isOpen);
  const [working, setWorking] = useState<Working>(null);
  const [failed, setFailed] = useState<Failed | null>(null);
  const sends = ({ as, title, send, shows }: Request): void => {
    setWorking(as);
    setFailed(null);
    send().then(
      () => setWorking(null),
      (failure: SendFailure) => {
        setWorking(null);
        if (codeOf(failure) === 'request.feature_disabled') {
          // The dialog goes with the feature, so a toast says it (UI-04, UI-05).
          onClose();
          toastFailure(title, failure);
        } else if (failure.kind === 'no_answer' || !drawn.current) {
          toastFailure(title, failure);
        } else if (!shows(failure)) {
          setFailed({ title, failure });
        }
      },
    );
  };
  return { working, failed, sends, forget: () => setFailed(null) };
}

/** What the dialog takes. */
interface Takes {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onChanged?: (email: string) => void;
}

/** The change of the address by the dialog that `isOpen`, which `onClose` closes, and which gives `onChanged` the new address. */
export function useChange({ isOpen, onClose, onChanged }: Takes): Change {
  const holdSession = useHoldSession();
  const untilSessionEnds = useUntilSessionEnds();
  const { working, failed, sends, forget } = useRequests(isOpen, onClose);
  const [step, setStep] = useState<Step>('address');
  const [sentTo, setSentTo] = useState('');
  const address = useField();
  const code = useField();
  // An address takes no more codes for a while, and another does. It is told by what the first step's field
  // holds, at the second step too: the API answers the address in a form of its own.
  const [sendUntil, sendWaitsOn] = useWait(address.typed);
  const [confirmUntil, confirmWaitsOn] = useWait();

  /** Shows that the API refused the address, on the step of its field, where it did. */
  const showsAddress = (failure: SendFailure): boolean => {
    const why = refusedAddress(failure);
    if (why !== null) {
      setStep('address');
      address.refused(why);
    }
    return why !== null;
  };
  const askForCode = async (): Promise<void> => {
    const to = step === 'address' ? address.typed : sentTo;
    const { body } = await sendRequest({ operation: 'POST /v1/users/me/email/change', body: { email: to } });
    setSentTo(body.email);
    code.type('');
    code.clear();
    if (step === 'code') {
      toastDone(say.newCodeSent, say.useNewestEmail);
    }
    setStep('code');
  };
  const send = (): void => {
    if (working !== null || sendUntil !== null) {
      return;
    }
    address.clear();
    const shows = (failure: SendFailure): boolean => sendWaitsOn(failure) || showsAddress(failure);
    sends({ as: 'send', title: say.couldntSendCode, send: askForCode, shows });
  };
  const change = async (): Promise<void> => {
    const body = { email: sentTo, code: code.typed };
    const answer = await sendRequest({ operation: 'POST /v1/users/me/email/change/confirm', body });
    // The toast names the address, so it goes with the session that the change was of (ARCH-13).
    untilSessionEnds(toastDone(say.emailChanged, say.nowSignInWith(sentTo)));
    onClose();
    onChanged?.(sentTo);
    holdSession(answer.body);
  };
  const confirm = (): void => {
    if (working !== null || confirmUntil !== null) {
      return;
    }
    code.clear();
    const shows = (failure: SendFailure): boolean => {
      const why = refusedCode(failure);
      if (why !== null) {
        code.refused(why);
      }
      return why !== null || confirmWaitsOn(failure) || showsAddress(failure);
    };
    sends({ as: 'confirm', title: say.couldntChangeEmail, send: change, shows });
  };
  const toAddress = (): void => {
    forget();
    setStep('address');
  };
  return { step, working, failed, address, code, sentTo, sendUntil, confirmUntil, send, confirm, toAddress };
}
