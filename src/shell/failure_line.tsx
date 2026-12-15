// The line of a failure in a dialog, of which the person can fix nothing (UI-05): what was tried,
// with the trace reference of a refusal and the button that copies the whole trace ID, which the
// dialog's area draws above the dialog's buttons.

import { useEffect, useMemo } from 'react';
import { Button } from '../components';
import type { SendFailure } from './bridge';
import { Copied, CopyWords, REFERENCE_LENGTH } from './toasts';
import { say } from './words';

/** A failure that the line shows: a refusal, or an answer that the copy of the contract doesn't document. */
export type LineFailure = Extract<SendFailure, { readonly kind: 'refusal' | 'undocumented' }>;

/** What the line takes: `title`, which names what was tried in the words of the control that was pressed, and `failure`. */
export interface FailureLineProps {
  readonly title: string;
  readonly failure: LineFailure;
}

/**
 * The line of `failure`, as an alert, which says `title` and asks the person to try again, with the
 * trace reference of a refusal, and the button `Copy reference` under it (SHELL-066).
 */
export function FailureLine({ title, failure }: FailureLineProps) {
  const traceId = failure.kind === 'refusal' ? failure.trace_id : null;
  const copied = useMemo(
    () => (traceId === null ? null : new Copied(traceId, say.couldntCopyReference)),
    [traceId],
  );
  useEffect(() => () => copied?.end(), [copied]);
  return (
    <div className="flex flex-col items-start gap-2">
      <p role="alert" className="type-meta text-red">
        {traceId === null
          ? say.tryAgainIn(title)
          : say.quoteReferenceIn(title, traceId.slice(0, REFERENCE_LENGTH))}
      </p>
      {copied === null ? null : (
        <Button variant="secondary" size="sm" onPress={copied.press}>
          <CopyWords copied={copied} words={say.copyReference} />
        </Button>
      )}
    </div>
  );
}
