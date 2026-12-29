// The proof of who the person is through a provider in Confirm it's you: the provider's page in the
// system's browser, the code of the account's authenticator app where it has one, and
// `POST /v1/users/me/sessions/current/reauthenticate/provider` with both (SIGN_IN-088 to SIGN_IN-093).

import { type FormEvent, useEffect, useRef, useState } from 'react';
import type { SignInProvider } from '../contract';
import { type ProviderAnswer, type SendFailure, send, useProviderPage, useWait } from '../shell';
import { useHoldSession, useReadCapabilitiesAgain } from '../startup';
import { asks } from './asks';
import type { CodeKind } from './code_field';
import type { ProofState } from './password_proof';
import type { ProviderLine } from './providers';
import { names, refusedAs } from './refusals';
import { say } from './words';

/** The field of the code of each kind, by its JSON Pointer in the request's body. */
const FIELD = { app: '/second_factor_code', recovery: '/recovery_code' } as const;

/** What a provider's page gave, and the provider. */
interface Came {
  readonly provider: SignInProvider;
  readonly answer: ProviderAnswer;
}

/** Where the proof is, once the provider has sent the person back. */
type Back =
  /** The request with what the page gave alone is under way. */
  | ({ readonly kind: 'confirming' } & Came)
  /** The dialog asks for the code that goes with it. */
  | ({ readonly kind: 'code' } & Came);

/**
 * The line that says why what the page of the provider `name` gave proves nothing, where the dialog says so
 * under the providers' buttons or above its own, or `null` of any other failure.
 */
function lineOf(failure: SendFailure, name: string): ProviderLine | null {
  if (refusedAs(failure, 'auth.wrong_identity')) {
    return { words: say.anotherAccount(name), isAlert: true };
  }
  return refusedAs(failure, 'auth.provider_unavailable')
    ? { words: say.didNotAnswerHere(name), isAlert: true }
    : null;
}

/** Whether `failure` says that what the page gave proves nothing, so that the person has to go there again. */
const provesNothing = (failure: SendFailure): boolean =>
  ['auth.wrong_identity', 'auth.provider_unavailable', 'auth.provider_proof_rejected'].some((code) =>
    refusedAs(failure, code),
  );

/** What the field of the code holds, once the dialog asks for one, and what marks it and gives it focus. */
function useCode() {
  const [kind, setKind] = useState<CodeKind>('app');
  const [typed, type] = useState('');
  const [wrong, setWrong] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  // Focus is on the field once it shows, as the kind of code changes, and after a wrong code: a new object
  // for each, so that each moves it.
  const [focusAt, setFocusAt] = useState({});
  useEffect(() => {
    if (focusAt) {
      field.current?.focus();
    }
  }, [focusAt]);
  /** Asks for a code of the kind that shows, in an empty field, which is marked where the last was wrong. */
  const askFor = (isWrong: boolean): void => {
    type('');
    setWrong(isWrong);
    setFocusAt({});
  };
  return {
    kind,
    typed,
    type,
    wrong,
    field,
    askFor,
    switchTo: (next: CodeKind): void => {
      setKind(next);
      askFor(false);
    },
    /** Takes the mark of a wrong code away. */
    isRight: () => setWrong(false),
    startAnew: () => setKind('app'),
    /** The code as the request holds it. */
    sent: () => (kind === 'app' ? { second_factor_code: typed } : { recovery_code: typed }),
  };
}

/** The state and the requests of the proof through a provider, of an account that has an authenticator app where `app`. */
export function useProviderProof(app: boolean, { working, onWorking, failed }: ProofState) {
  const hold = useHoldSession();
  const readCapabilitiesAgain = useReadCapabilitiesAgain();
  const [opening] = useState(asks.opening);
  const [back, setBack] = useState<Back | null>(null);
  const code = useCode();
  const [line, setLine] = useState<ProviderLine | null>(null);
  const [focusOn, setFocusOn] = useState<string | null>(null);
  const [until, waitOn] = useWait();

  const askForCode = (came: Came, isWrong: boolean): void => {
    setBack({ kind: 'code', ...came });
    code.askFor(isWrong);
  };
  /** Shows what the API answered to the proof of `came`, which held a code where `withCode`. */
  const refused = (failure: SendFailure, came: Came, withCode: boolean): void => {
    if (refusedAs(failure, 'auth.provider_not_found')) {
      // The dialog shows the account's ways again, with the line, once the capabilities say which are left.
      readCapabilitiesAgain(() => {
        onWorking(false);
        setBack(null);
        failed(failure);
      });
      return;
    }
    onWorking(false);
    const isWrong =
      refusedAs(failure, 'auth.wrong_second_factor') || (withCode && names(failure, FIELD[code.kind]));
    if (isWrong || (!withCode && refusedAs(failure, 'auth.second_factor_required'))) {
      askForCode(came, isWrong);
      return;
    }
    if (!withCode || provesNothing(failure)) {
      setBack(null);
    }
    const said = lineOf(failure, came.provider.name);
    if (said !== null) {
      setLine(said);
    } else if (!waitOn(failure)) {
      failed(failure);
    }
  };
  const prove = (came: Came, withCode: boolean): void => {
    onWorking(true);
    failed(null);
    code.isRight();
    const body = { ...came.answer, ...(withCode ? code.sent() : {}) };
    send({ operation: 'POST /v1/users/me/sessions/current/reauthenticate/provider', body }).then(
      (answer) => {
        onWorking(false);
        asks.passed(opening, () => hold(answer.body));
      },
      (failure: SendFailure) => refused(failure, came, withCode),
    );
  };
  const page = useProviderPage({
    came: (answer, provider) => {
      if (!asks.waitsIn(opening)) {
        return;
      }
      const came = { provider, answer };
      if (app) {
        askForCode(came, false);
      } else {
        setBack({ kind: 'confirming', ...came });
        prove(came, false);
      }
    },
    failed: (failure, { name }) => {
      if (failure === 'cancelled') {
        setLine({ words: say.confirmingCancelled(name), isAlert: false });
      } else if (failure === 'unanswered') {
        setLine({ words: say.didNotAnswerHere(name), isAlert: true });
      } else {
        // The line of a failure with no reference to quote.
        failed({ kind: 'undocumented' });
      }
    },
  });
  const open = (provider: SignInProvider): void => {
    failed(null);
    setLine(null);
    code.startAnew();
    setFocusOn(provider.provider);
    page.open(provider);
  };
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    // Whether a webview sends the form at Enter in a field while its button works or waits is the
    // webview's: the form sends nothing then all the same.
    if (back?.kind === 'code' && !working && until === null) {
      prove(back, true);
    }
  };
  return { waitsFor: page.waitsFor, back, code, line, focusOn, until, open, submit };
}
