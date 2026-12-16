// The recovery codes that the confirmation of a setup answers, which Set up authenticator shows once,
// as `Screen-09-Set-up-authenticator.dc.html` draws them in its state "Recovery codes", until their
// own button moves on (ADR-0042).

import { useEffect, useRef, useState } from 'react';
import { Button } from '../components';
import { CopyButton, toastFailed } from '../shell';
import { type ReadAgainEnd, useReadSessionAgain } from '../startup';
import { useNoCopy } from './no_copy';
import { Panel } from './panel';
import { say } from './words';

/** What the codes take: the codes that the API answered, and what moves on once the person has saved them. */
interface RecoveryCodesProps {
  readonly codes: readonly string[];
  readonly onMovedOn: () => void;
}

/**
 * The heading, the line, each of `codes` in the answer's order, `Copy all codes`, which takes focus,
 * and `I have saved them`, whose press reads the session again and calls `onMovedOn` once the read
 * has ended, but where it failed (SIGN_IN-037 to SIGN_IN-039). The page cancels a copy of the list
 * (SIGN_IN-046).
 */
export function RecoveryCodes({ codes, onMovedOn }: RecoveryCodesProps) {
  const readAgain = useReadSessionAgain();
  const [moving, setMoving] = useState(false);
  const buttons = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  useNoCopy(list);
  useEffect(() => {
    buttons.current?.querySelector('button')?.focus();
  }, []);
  const ended = (end: ReadAgainEnd): void => {
    if (end === 'unread') {
      setMoving(false);
      toastFailed(say.cantReachServer, say.checkConnection);
      return;
    }
    onMovedOn();
  };
  const movedOn = (): void => {
    if (!moving) {
      setMoving(true);
      readAgain(ended);
    }
  };
  return (
    <Panel>
      <div className="flex flex-col gap-2">
        <h1 className="type-title">{say.saveRecoveryCodes}</h1>
        <p className="type-body text-ink-2">{say.recoveryCodesOnce}</p>
      </div>
      <ul
        ref={list}
        className="type-code grid gap-1.5 rounded-card bg-inset px-4 py-3.5 text-ink shadow-hairline"
      >
        {codes.map((code, at) => (
          // The codes keep the answer's order, and two of them may be the same.
          <li key={String(at)}>{code}</li>
        ))}
      </ul>
      <div ref={buttons} className="flex flex-col gap-2">
        <CopyButton value={codes.join('\n')} secret failedTitle={say.couldntCopyCodes}>
          {say.copyAllCodes}
        </CopyButton>
        <Button variant="primary" isPending={moving} onPress={movedOn}>
          {say.savedThem}
        </Button>
      </div>
    </Panel>
  );
}
