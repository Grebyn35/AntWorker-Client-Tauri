// What a person sees of an authenticator app's setup and of the recovery codes that come with it, in Set up
// authenticator (`Screen-09-Set-up-authenticator.dc.html`) and in `security`'s dialogs of the same
// (`Dlg-05-Authenticator-app.dc.html`): the setup to scan, the code boxes of the app's code, and the list of
// the codes, each of the two secrets with the button that copies it.

import { type ReactNode, type Ref, useEffect, useId, useRef } from 'react';
import { Label, QrCode } from '../components';
import type { SetupResponse } from '../contract';
import { CopyButton, namesField, refusedAs, type SendFailure } from '../shell';
import { CodeBoxes } from './code_boxes';
import { useNoCopy } from './no_copy';
import { say } from './words';

/** The key, in groups of 4 characters, as the board writes it. */
const grouped = (secret: string): string => secret.match(/.{1,4}/gu)?.join(' ') ?? '';

/**
 * The setup that the API answered: the QR code of its `uri`, and its key, with `Copy key`, for an app that
 * can't scan (SIGN_IN-034, SIGN_IN-035). The element that holds them all is guarded by `useNoCopy`, so the
 * page cancels each copy and each cut where a range of the selection intersects it (SIGN_IN-046).
 */
export function SetupToScan({ uri, secret }: Pick<SetupResponse, 'uri' | 'secret'>) {
  const key = useRef<HTMLDivElement>(null);
  useNoCopy(key);
  return (
    <div ref={key} className="flex items-center gap-4">
      <QrCode value={uri} size={132} aria-label={say.qrToScan} />
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="type-meta text-ink-2">{say.cantScan}</p>
        <span className="type-code wrap-anywhere text-ink">{grouped(secret)}</span>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <CopyButton value={secret} secret failedTitle={say.couldntCopyKey} size="sm">
            {say.copyKey}
          </CopyButton>
        </div>
      </div>
    </div>
  );
}

/** What the code boxes of the setup take. */
interface SetupCodeProps {
  readonly code: string;
  readonly onCode: (code: string) => void;
  readonly isWaiting: boolean;
  /** Whether the API refused the last code, as {@link refusesTheCode} says. */
  readonly isWrong: boolean;
  /** The reference that takes the boxes' input, through which the setup gives it focus. */
  readonly field: Ref<HTMLInputElement>;
}

/** The six code boxes `Code from the app`, with the line of a wrong one under them (SIGN_IN-034, SIGN_IN-040). */
export function SetupCode({ code, onCode, isWaiting, isWrong, field }: SetupCodeProps) {
  const labelId = useId();
  return (
    <div className="flex flex-col gap-2">
      <Label id={labelId}>{say.codeFromApp}</Label>
      <CodeBoxes
        code={code}
        onCode={onCode}
        isWaiting={isWaiting}
        error={isWrong ? say.wrongAppCode : null}
        labelledBy={labelId}
        field={field}
      />
    </div>
  );
}

/** Whether `failure`, of a setup's confirmation, refuses the code that was typed (SIGN_IN-040). */
export function refusesTheCode(failure: SendFailure): boolean {
  return refusedAs(failure, 'auth.wrong_code') || namesField(failure, '/code');
}

/** What the list of the recovery codes takes: the codes, and what stands right under `Copy all codes`, where anything does. */
interface CodesToSaveProps {
  readonly codes: readonly string[];
  readonly children?: ReactNode;
}

/**
 * The recovery `codes`, each as it was answered, in the answer's order, and `Copy all codes`, which takes
 * focus as it shows (SIGN_IN-037, SIGN_IN-038), over `children`. The page cancels a copy of the list
 * (SIGN_IN-046).
 */
export function CodesToSave({ codes, children }: CodesToSaveProps) {
  const list = useRef<HTMLUListElement>(null);
  useNoCopy(list);
  const copy = useRef<HTMLDivElement>(null);
  useEffect(() => {
    copy.current?.querySelector('button')?.focus();
  }, []);
  return (
    <>
      <ul
        ref={list}
        className="type-code grid gap-1.5 rounded-card bg-inset px-4 py-3.5 text-ink shadow-hairline"
      >
        {codes.map((code, at) => (
          // The codes keep the answer's order, and two of them may be the same.
          <li key={String(at)}>{code}</li>
        ))}
      </ul>
      <div ref={copy} className="flex flex-col gap-2">
        <CopyButton value={codes.join('\n')} secret failedTitle={say.couldntCopyCodes}>
          {say.copyAllCodes}
        </CopyButton>
        {children}
      </div>
    </>
  );
}
