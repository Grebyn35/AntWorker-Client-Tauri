// The note of what a screen couldn't read, of which the person can fix nothing but by trying
// again (UI-08): what couldn't be read, why, as far as the failure says, with the trace reference
// of a refusal and the button that copies the whole trace ID, or, while the `Retry-After` of a
// refusal of `request.rate_limited` runs, when the person can try again, and the button that tries
// again, which an area draws in the place of what it couldn't read.

import { useEffect, useMemo, useState } from 'react';
import { Button, EmptyState, formatDate, Icons } from '../components';
import type { SendFailure } from './bridge';
import { type LostFocus, useLosesFocus, useTakesFocusBack } from './focus';
import { Copied, CopyWords, REFERENCE_LENGTH } from './toasts';
import { waitAfter } from './wait';
import { say } from './words';

/**
 * What the note takes: `title`, which names what couldn't be read, the failure, what a press of
 * `Try again` does, whether `Try again` is disabled, as while another request of the area's screen
 * is under way, and what the area's screen holds of the focus of the button that went, which the note
 * takes the place of: its own `Try again`, which goes with the note that its press takes away, or
 * another that stood where the note comes (`useLostFocus`, and the note's of `useListFocus` of a list).
 */
interface FailureNoteProps {
  readonly title: string;
  readonly failure: SendFailure;
  readonly onTryAgain: () => void;
  readonly isDisabled?: boolean;
  readonly focus: LostFocus;
}

/**
 * The time until which `Try again` waits after `failure`, a refusal of `request.rate_limited` that
 * gave a `Retry-After`, or `null` where it waits for none: the note draws itself again each second
 * while it waits, so that its line says how far off the time is, and once the time has come, it
 * waits no more (SHELL-069).
 */
function useWaitAfter(failure: SendFailure): Date | null {
  const until = useMemo(() => waitAfter(failure), [failure]);
  const [, tick] = useState(0);
  const left = until === null ? 0 : until.getTime() - Date.now();
  useEffect(() => {
    if (left <= 0) {
      return;
    }
    const next = setTimeout(() => tick((ticks) => ticks + 1), Math.min(left, 1_000));
    return () => clearTimeout(next);
  });
  return left > 0 ? until : null;
}

/** The line of the note of `failure`, which waits until `until` where it is not `null` (SHELL-069). */
function lineOf(failure: SendFailure, until: Date | null): string {
  if (until !== null) {
    return say.tooManyTries(formatDate(until, 'until'));
  }
  switch (failure.kind) {
    case 'refusal':
      return say.keepsFailing(failure.trace_id.slice(0, REFERENCE_LENGTH));
    case 'no_answer':
      return say.checkConnectionToLoad;
    default:
      return say.tryAgainAlone;
  }
}

/** The button that copies the reference, of which `copied` says whether it was, and which tells `focus` where it goes with the focus, as `Try again` does (SHELL-102). */
function CopyReference({ copied, focus }: { readonly copied: Copied; readonly focus: LostFocus }) {
  return (
    <Button ref={useLosesFocus(focus)} variant="secondary" size="sm" onPress={copied.press}>
      <CopyWords copied={copied} words={say.copyReference} />
    </Button>
  );
}

/**
 * The note of `failure`: its title and its line, as an alert, `Try again`, and the button
 * `Copy reference` beside it, where `failure` is a refusal, which gave a trace ID, but for a
 * refusal of `request.rate_limited` that holds a `Retry-After`, until the end of the `Retry-After`
 * (SHELL-069). `Try again` takes the focus that `focus` says a button lost as the note took its
 * place, which a list says of its note's buttons, and of what the note can take the place of, and not of
 * `Load more` (SHELL-102).
 */
export function FailureNote({ title, failure, onTryAgain, isDisabled = false, focus }: FailureNoteProps) {
  const until = useWaitAfter(failure);
  const again = useTakesFocusBack(focus);
  const traceId = failure.kind === 'refusal' ? failure.trace_id : null;
  const copied = useMemo(
    () => (traceId === null ? null : new Copied(traceId, say.couldntCopyReference)),
    [traceId],
  );
  useEffect(() => () => copied?.end(), [copied]);
  return (
    <EmptyState>
      <span
        aria-hidden="true"
        className="mb-2 inline-flex size-10 items-center justify-center rounded-card bg-inset text-ink-2 shadow-hairline"
      >
        <Icons.WarningTriangle />
      </span>
      <span role="alert" className="flex flex-col items-center">
        <span className="type-label-strong text-ink">{title}</span>
        <span>{lineOf(failure, until)}</span>
      </span>
      <span className="mt-3 flex gap-2">
        <Button
          ref={again}
          variant="secondary"
          size="sm"
          isWaiting={until !== null}
          isDisabled={isDisabled}
          onPress={onTryAgain}
        >
          {say.tryAgainButton}
        </Button>
        {copied === null || until !== null ? null : <CopyReference copied={copied} focus={focus} />}
      </span>
    </EmptyState>
  );
}
