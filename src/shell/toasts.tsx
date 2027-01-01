// The toasts that the shell shows for the areas (UI-05): the region that holds them, the toast of
// an action that failed, of which the person can fix nothing, with the trace reference and the
// button that copies the whole trace ID, the one toast that says there is no connection, the toast
// of an action that is done, and the toast of something that happened to the person. With them, what
// every button that copies a value does, which says so in place for a while, and shows a toast where the
// copy fails, and what the item of a menu that copies a file's public link does, which goes as it is
// pressed and says so in a toast.

import { useSyncExternalStore } from 'react';
import { formatDate, Icons, Toast, toast } from '../components';
import { copy, copyPublicLink, copySecret, type SendFailure } from './bridge';
import { waitAfter } from './wait';
import { say } from './words';

/** How many characters of a trace ID its trace reference shows, as `Dlg-12-Failures-and-answers.dc.html` draws one. */
export const REFERENCE_LENGTH = 6;

/** How long a button that copied a value says so (UI-05). */
const COPIED_FOR = 2_000;

/** How long the toast of an action that is done shows, while nothing holds it (UI-05). */
const DONE_FOR = 4_000;

/** The key of the toast that says there is no connection, while it shows. */
let noConnection: string | null = null;

/** The button that said last that it copied its value, while it says so, and what hears of a change of that. */
const saying: { copied: Copied | null; readonly listeners: Set<() => void> } = {
  copied: null,
  listeners: new Set(),
};

/** Holds `copied` as the button that says that it copied, or none. */
function holdSaying(copied: Copied | null): void {
  saying.copied = copied;
  for (const listener of saying.listeners) {
    listener();
  }
}

/** Calls `listener` at each change of which button says that it copied. */
function subscribeToSaying(listener: () => void): () => void {
  saying.listeners.add(listener);
  return () => saying.listeners.delete(listener);
}

/**
 * The region that holds the toasts, in the place that the components give it, which the window's
 * composition file draws once, and beside it, out of sight, the status by which a screen reader hears
 * that a button copied its value, which the button says in its own words (UI-10). React Aria hides
 * from a screen reader what stands outside an open dialog, but an element of the attribute by which it
 * knows its own announcer, so the status is heard over a dialog too.
 */
export function Toasts() {
  const copied = useSyncExternalStore(subscribeToSaying, () => saying.copied !== null);
  return (
    <>
      <Toast.Provider />
      <span role="status" data-live-announcer="true" className="sr-only">
        {copied ? say.copied : ''}
      </span>
    </>
  );
}

/**
 * Shows what UI-05 gives `failure` of a request that a control sent, which the area that sent it
 * shows no other way: a toast that stays, whose title is `title`, which names what was tried in
 * the words of the control (SHELL-059), and which says when the person can try again after a
 * refusal of `request.rate_limited` that holds a `Retry-After` (SHELL-064), or the one toast that
 * says there is no connection (SHELL-060). A failure of the kind `answered` shows nothing, but one
 * of `request.feature_disabled`. Where what the person asked for is done all the same, `line` gives the line
 * that says so in the place of each of these, with the trace reference of a refusal, or `null`, also where no
 * answer came, whose toast would say that nothing was changed. Gives back what closes a toast of `title`, and
 * changes nothing where none shows it.
 */
export function toastFailure(
  title: string,
  failure: SendFailure,
  line?: (reference: string | null) => string,
): () => void {
  const until = waitAfter(failure);
  if (until !== null) {
    return failed(title, line?.(null) ?? say.tooManyTries(formatDate(until, 'until')), null);
  }
  switch (failure.kind) {
    case 'refusal': {
      const reference = failure.trace_id.slice(0, REFERENCE_LENGTH);
      return failed(title, line?.(reference) ?? say.quoteReference(reference), failure.trace_id);
    }
    case 'undocumented':
      return failed(title, line?.(null) ?? say.tryAgain, null);
    case 'answered':
      return failure.code === 'request.feature_disabled'
        ? failed(title, line?.(null) ?? say.noLongerAvailable, null)
        : () => undefined;
    case 'no_answer':
      if (line !== undefined) {
        return failed(title, line(null), null);
      }
      if (noConnection === null) {
        noConnection = toast.danger(say.noConnection, {
          description: say.checkConnection,
          indicator: <Icons.WifiOff />,
          timeout: 0,
          onClose: () => {
            noConnection = null;
          },
        });
      }
      return () => undefined;
  }
}

/**
 * Shows a toast that stays until it is closed, with no trace reference, of `title`, which names
 * what was tried, or is the heading that UI-05 gives the toast of a read of the session again that
 * failed, and `line`, of a failure that is no failure of a request that the area sent (SHELL-070).
 * Gives back what closes it.
 */
export function toastFailed(title: string, line: string): () => void {
  return failed(title, line, null);
}

/**
 * Shows a toast that stays until it is closed, of something that happened to the person (UI-05):
 * `title`, which says what happened, with `line` under it and the icon of information
 * (SHELL-084). Gives back what closes it, for the area that showed it.
 */
export function toastNews(title: string, line: string): () => void {
  const key = toast(title, { description: line, timeout: 0 });
  return () => toast.close(key);
}

/**
 * Has the shell copy the public link of the file whose `content_url` is `content_url`, and says so with
 * a toast, as of any action of a menu that is done, or that it failed (SHELL-136).
 */
export function copyLink(contentUrl: string): void {
  copyPublicLink(contentUrl).then(
    () => toastDone(say.linkCopied),
    () => toastFailed(say.couldntCopyLink, say.tryAgain),
  );
}

/** A button of a toast: its words, and what its press does. */
interface ToastAction {
  readonly words: string;
  readonly onPress: () => void;
}

/**
 * Shows the toast of an action that is done, of which nothing is left to do (UI-05): `title`, which
 * names what was done, with `line` under it, where one is given, and the button of `action`, where one
 * is. It leaves by itself once {@link DONE_FOR} has passed, counted as the region of the toasts counts it
 * (COMPONENTS-033), or once it is closed, but one with a button stays until it is closed, since the
 * button is nowhere else (SHELL-065). Gives back what closes it.
 */
export function toastDone(title: string, line?: string, action?: ToastAction): () => void {
  const key = toast.success(title, {
    ...(line === undefined ? {} : { description: line }),
    ...(action === undefined
      ? {}
      : {
          actionProps: {
            children: action.words,
            onPress: action.onPress,
            variant: 'secondary',
            size: 'sm',
          },
        }),
    timeout: action === undefined ? DONE_FOR : 0,
  });
  return () => toast.close(key);
}

/**
 * Shows a toast that stays until it is closed, of `title` and `line`, with the button that copies
 * `traceId` where it is given (SHELL-059, SHELL-061). Gives back what closes it.
 */
function failed(title: string, line: string, traceId: string | null): () => void {
  if (traceId === null) {
    const key = toast.danger(title, { description: line, timeout: 0 });
    return () => toast.close(key);
  }
  const copied = new Copied(traceId, say.couldntCopyReference);
  const key = toast.danger(title, {
    description: line,
    timeout: 0,
    actionProps: {
      children: <CopyWords copied={copied} words={say.copyReference} />,
      onPress: copied.press,
      variant: 'secondary',
      size: 'sm',
    },
    onClose: copied.end,
  });
  return () => toast.close(key);
}

/**
 * Whether one button that copies a value says that it copied it, which it says for
 * {@link COPIED_FOR} after each copy, and the press that copies it, as a secret where `secret` is
 * true (SHELL-071), which shows the toast of `failedTitle` where the copy fails: the button of a
 * toast, of a line of a failure in a dialog, of a note of what couldn't be read, and `CopyButton`
 * (SHELL-061, SHELL-066, SHELL-068, SHELL-069).
 */
export class Copied {
  private copied = false;
  private gone = false;
  private readonly listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly value: string,
    private readonly failedTitle: string,
    private readonly secret = false,
  ) {}

  /** Asks the shell to copy the value, and says so for {@link COPIED_FOR} once it has, but where the button has gone since. */
  readonly press = (): void => {
    (this.secret ? copySecret : copy)(this.value).then(
      () => {
        if (this.gone) {
          return;
        }
        clearTimeout(this.timer);
        this.set(true);
        this.timer = setTimeout(() => this.set(false), COPIED_FOR);
      },
      () => failed(this.failedTitle, say.tryAgain, null),
    );
  };

  /** Calls `listener` at each change of whether the button says that it copied. */
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Whether the button says that it copied. */
  readonly snapshot = (): boolean => this.copied;

  /** Ends the wait after a copy, as the toast or the line goes, and what a screen reader hears of it. */
  readonly end = (): void => {
    this.gone = true;
    clearTimeout(this.timer);
    if (saying.copied === this) {
      holdSaying(null);
    }
  };

  private set(copied: boolean): void {
    this.copied = copied;
    if (copied) {
      holdSaying(this);
    } else if (saying.copied === this) {
      holdSaying(null);
    }
    for (const listener of this.listeners) {
      listener();
    }
  }
}

/** The words of a button that copies a value, `words`, with their icon: `Copied` while it says that it copied. */
export function CopyWords({ copied, words }: { readonly copied: Copied; readonly words: string }) {
  const done = useSyncExternalStore(copied.subscribe, copied.snapshot);
  return done ? (
    <>
      <Icons.Check />
      {say.copied}
    </>
  ) : (
    <>
      <Icons.Copy />
      {words}
    </>
  );
}
