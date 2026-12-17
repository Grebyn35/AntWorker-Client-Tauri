// The line of a failure in a dialog, of which the person can fix nothing (UI-05), which the
// dialog's area draws above the dialog's buttons: what was tried, with the trace reference of a
// refusal and the button that copies the whole trace ID, or with the line of a failure of the kind
// `answered` that holds `request.feature_disabled`.

import { useEffect, useMemo } from 'react';
import { Button } from '../components';
import type { SendFailure } from './bridge';
import { Copied, CopyWords, REFERENCE_LENGTH } from './toasts';
import { say } from './words';

/**
 * A failure that the line takes: a refusal, an answer that the copy of the contract doesn't
 * document, and a failure of the kind `answered`, of which it shows one that holds
 * `request.feature_disabled` alone.
 */
export type LineFailure = Extract<SendFailure, { readonly kind: 'refusal' | 'undocumented' | 'answered' }>;

/** What the line takes: `title`, which names what was tried in the words of the control that was pressed, and `failure`. */
export interface FailureLineProps {
  readonly title: string;
  readonly failure: LineFailure;
}

/** What the line says of `failure`, which starts with `title`, or `null` where it shows none (SHELL-066). */
function lineOf(title: string, failure: LineFailure): string | null {
  switch (failure.kind) {
    case 'refusal':
      return say.quoteReferenceIn(title, failure.trace_id.slice(0, REFERENCE_LENGTH));
    case 'undocumented':
      return say.tryAgainIn(title);
    case 'answered':
      return failure.code === 'request.feature_disabled' ? say.noLongerAvailableIn(title) : null;
  }
}

/**
 * The line of `failure`, as an alert, which says `title` and asks the person to try again, with the
 * trace reference of a refusal, and the button `Copy reference` under it, or says that the
 * deployment turned off what was tried, where `failure` is of the kind `answered` and holds
 * `request.feature_disabled`. A failure of the kind `answered` that holds another code shows no
 * line (SHELL-066).
 */
export function FailureLine({ title, failure }: FailureLineProps) {
  const traceId = failure.kind === 'refusal' ? failure.trace_id : null;
  const copied = useMemo(
    () => (traceId === null ? null : new Copied(traceId, say.couldntCopyReference)),
    [traceId],
  );
  useEffect(() => () => copied?.end(), [copied]);
  const line = lineOf(title, failure);
  if (line === null) {
    return null;
  }
  return (
    <div className="flex flex-col items-start gap-2">
      <p role="alert" className="type-meta text-red">
        {line}
      </p>
      {copied === null ? null : (
        <Button variant="secondary" size="sm" onPress={copied.press}>
          <CopyWords copied={copied} words={say.copyReference} />
        </Button>
      )}
    </div>
  );
}
