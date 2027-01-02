// Where focus goes once a button that holds it goes from the page, as `Load more` goes once the
// last page of a list came, and `Try again` with the note that its press takes away (UI-10,
// ADR-0063).

import { type RefObject, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';

/**
 * Whether no element of the page holds focus but its body, which holds it where nothing else does, or `stood`,
 * the dialog that holds it for a control that went from it ({@link useLostFocus}).
 */
const nowhere = (stood: Element | null = null): boolean => {
  const { activeElement } = document;
  return activeElement === null || activeElement === document.body || activeElement === stood;
};

/**
 * The dialog that `element` stands in, a confirmation among them, or `null` where it stands in none,
 * but on the page, or in a toast, which has the role of a confirmation in the region of the toasts.
 */
const dialogOf = (element: Element | null): Element | null =>
  element?.closest('[role="dialog"], [role="alertdialog"]:not([role="region"] *)') ?? null;

/** What finds the dialog, a confirmation among them, or the menu that an element stands in. */
const OVERLAY = '[role="dialog"], [role="alertdialog"], [role="menu"]';

/** The focus that a button of a screen took with it as it went, which the screen holds for the next element. */
export interface LostFocus {
  /** Whether a button went with focus, which no element has held since but the dialog that it stood in, or one in a dialog over where it stood. */
  readonly lost: boolean;
  /** Says that the control goes with the focus that it holds, which stood in the dialog `stood`, or in none. */
  readonly lose: (stood: Element | null) => void;
}

/** Where focus was lost, and where it is meanwhile. */
interface Lost {
  /** The dialog that the button stood in, or `null` for none. */
  readonly stood: Element | null;
  /** The dialog over it that has held focus since, until it has gone, or `null` for none. */
  readonly over: Element | null;
}

/**
 * What the screen that calls this holds of the focus of its buttons that go ({@link useLosesFocus}).
 * After each of its drawings from then on, `give`, where the screen gives one, gives focus to an
 * element, where one shows that takes it, until an element holds it, whoever gave it, and whether
 * the screen is drawn then or not. Where a dialog opened over the screen meanwhile, such as Confirm
 * it's you, and holds it, the focus is still lost, and the screen is drawn again once the dialog has
 * gone and left it to the page's body. A note's or a panel's button takes the focus by itself where
 * it shows ({@link useTakesFocusBack}).
 *
 * Until an element takes it, the dialog that the button stood in holds it, from the turn in which the
 * button goes, so that Esc closes that dialog, where React Aria would give it to another control, or nothing
 * would hold it (SHELL-160, the `shell` spec's Design). Where `ends` is true, as where the screen shows nothing that the focus is for, it stays there, and
 * is lost no more.
 */
export function useLostFocus(give?: () => void, ends = false): LostFocus {
  /** What was lost, or `null` while nothing is. */
  const [held, setHeld] = useState<Lost | null>(null);
  /** Reads which element holds focus, where one does. */
  const look = useCallback(
    () =>
      setHeld((held) => {
        if (held === null || nowhere(held.stood)) {
          return held;
        }
        const over = dialogOf(document.activeElement);
        if (over === null || over === held.stood) {
          return null;
        }
        return over === held.over ? held : { ...held, over };
      }),
    [],
  );
  useLayoutEffect(() => {
    if (held !== null && nowhere(held.stood)) {
      give?.();
      if (nowhere(held.stood)) {
        (held.stood as HTMLElement | null)?.focus();
        if (ends) {
          setHeld(null);
        }
      }
    }
    look();
  });
  const lost = held !== null;
  useLayoutEffect(() => {
    if (lost) {
      document.addEventListener('focusin', look);
      return () => document.removeEventListener('focusin', look);
    }
    return undefined;
  }, [lost, look]);
  const over = held?.over ?? null;
  useLayoutEffect(
    () =>
      over === null ? undefined : onceGone(over, () => setHeld((held) => held && { ...held, over: null })),
    [over],
  );
  const lose = useCallback((stood: Element | null) => setHeld({ stood, over: null }), []);
  // A new object for each change of what is held, so that what is drawn of it is drawn again.
  return useMemo(() => ({ lost: held !== null, lose }), [held, lose]);
}

/**
 * Calls `then` once `dialog` has left the page, in the frame in which React Aria gives focus back to
 * what opened it, after it did, with whether the dialog took the focus with it as it left, or never, once what
 * this gives is called.
 */
function onceGone(dialog: Element, then: (tookFocus: boolean) => void): () => void {
  let frame = 0;
  const left = new MutationObserver(() => {
    if (!dialog.isConnected) {
      left.disconnect();
      const tookFocus = nowhere();
      frame = requestAnimationFrame(() => then(tookFocus));
    }
  });
  left.observe(document.body, { childList: true, subtree: true });
  return () => {
    left.disconnect();
    cancelAnimationFrame(frame);
  };
}

/** What says of each control of {@link useLosesFocus} that it went with the focus that it held, by the control. */
const wentWithFocus = new WeakMap<Element, () => void>();

/**
 * The ref of a button, of a link, or of what holds a field, that is drawn and goes with the component that
 * calls this: it tells `focus` where the control goes while it holds focus, or while a dialog over it does
 * that would give the focus back to it ({@link useGivesFocusBack}).
 */
export function useLosesFocus<Control extends HTMLElement = HTMLButtonElement>({
  lose,
}: LostFocus): RefObject<Control | null> {
  const button = useRef<Control>(null);
  useLayoutEffect(() => {
    const drawn = button.current;
    if (drawn === null) {
      return undefined;
    }
    const stood = dialogOf(drawn);
    wentWithFocus.set(drawn, () => lose(stood));
    // React cleans up before it takes the button from the page, which is when the button still holds focus.
    return () => {
      if (drawn.contains(document.activeElement)) {
        lose(stood);
      }
    };
  }, [lose]);
  return button;
}

/**
 * Has `give` give focus on once the dialog or the menu that is open while `isOpen` has closed, or has
 * gone with what drew it, where the element that `opener` holds as it closes, what opened it, has gone
 * from the page by then, or where `opener` holds none, as of one that is about to go (UI-10). React Aria
 * gives focus back to one that is still there, and otherwise to what it finds, such as a cell of the table
 * that the element stood in, or another control, where what held it as the dialog opened has gone, as the row of the
 * menu from which it was opened, or to nothing, where nothing held it then, as in the frame after another dialog
 * went: what opened the dialog then takes it. A dialog or a menu that the person has opened by
 * then, which holds the focus, keeps it, since a menu closes as its focus is taken, but one that fades out,
 * to which a dialog that closed over it gave the focus back, is waited for. Where one
 * opens again meanwhile, what the close before waited to do is dropped.
 */
export function useGivesFocusOn(isOpen: boolean, opener: RefObject<Element | null>, give: () => void): void {
  const gives = useRef(give);
  useLayoutEffect(() => {
    gives.current = give;
  });
  /** Has what the last close waits to do, once a dialog has faded out, not be done. */
  const drop = useRef<() => void>(() => undefined);
  useLayoutEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    drop.current();
    return () => {
      const opened = opener.current;
      const closes = document.activeElement?.closest(OVERLAY);
      const afterwards = (dialog: Element): void => {
        drop.current = onceGone(dialog, then);
      };
      const then = (tookFocus: boolean): void => {
        const over = document.activeElement?.closest(OVERLAY) ?? null;
        // As React Aria marks an overlay, or what it stands in, while it fades out.
        if (over?.closest('[data-exiting]')) {
          afterwards(over);
        } else if (opened?.isConnected) {
          // Where the menu's row that held the focus as the dialog opened has gone, React Aria gives it to another control.
          if (nowhere() || (tookFocus && over === null)) {
            (opened as HTMLElement).focus();
          }
        } else if (over === null) {
          gives.current();
        }
      };
      if (closes) {
        afterwards(closes);
      } else {
        requestAnimationFrame(() => then(nowhere()));
      }
    };
  }, [isOpen, opener]);
}

/**
 * The ref of a button that is drawn and goes as {@link useLosesFocus} says, and that takes the
 * focus that `focus` lost once it shows again, at the first drawing at which it isn't disabled and
 * no other element holds focus but the dialog that it stands in: a button that waits takes it (COMPONENTS-040).
 */
export function useTakesFocusBack(focus: LostFocus): RefObject<HTMLButtonElement | null> {
  const button = useLosesFocus(focus);
  useLayoutEffect(() => {
    if (focus.lost && nowhere(dialogOf(button.current))) {
      button.current?.focus();
    }
  });
  return button;
}

/** What a list holds of the focus of its buttons that go ({@link useListFocus}). */
export interface ListFocus {
  /** That of its note's `Try again`, which the note takes, and of what the note can take the place of, such as the button that clears its search or its filter. */
  readonly note: LostFocus;
  /** That of its foot's button, which the foot takes. */
  readonly foot: LostFocus;
  /** The ref of the row that the list says a page added. */
  readonly addedRow: (row: HTMLElement | null) => void;
}

/**
 * What a list holds of the focus of its buttons that go: focus that its foot's button lost goes to
 * the first row that a page added, or the last row where it added none, as the list says which
 * ({@link ListFocus.addedRow}), and where it draws none, to `field`, the list's search
 * field, or its first filter where it has none, or a function that gives focus to its first control, and focus that its note's `Try again` lost, or the button that clears its search or its filter,
 * goes to `field`, each once it shows, and the last two only until `ends` is true, as {@link useLostFocus}
 * says. The foot's is held apart, since a note that takes the rows' place takes back nothing of it.
 */
export function useListFocus(field: RefObject<HTMLElement | null> | (() => void), ends = false): ListFocus {
  const added = useRef<HTMLElement | null>(null);
  const toField = typeof field === 'function' ? field : () => field.current?.focus();
  const note = useLostFocus(toField, ends);
  const foot = useLostFocus(() => {
    if (added.current === null) {
      toField();
    } else {
      // The list stays where the person has scrolled it: React Aria brings the row in sight after a
      // key, and leaves it after a pointer.
      added.current.focus({ preventScroll: true });
    }
  });
  const addedRow = useCallback((row: HTMLElement | null): void => {
    added.current = row;
  }, []);
  return { note, foot, addedRow };
}

/**
 * Has the focus go on once the dialog that is open while `isOpen`, and that opens over whatever holds the
 * focus, has gone, where the control that `held` holds, which held the focus as the dialog opened, has gone
 * from the page by then: to where the control's screen gives the focus of a control that goes
 * ({@link useLosesFocus}).
 */
export function useGivesFocusBack(isOpen: boolean, held: RefObject<Element | null>): void {
  useGivesFocusOn(isOpen, held, () => {
    if (held.current !== null) {
      wentWithFocus.get(held.current)?.();
    }
  });
}
