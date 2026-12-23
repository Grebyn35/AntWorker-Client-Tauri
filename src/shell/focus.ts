// Where focus goes once a button that holds it goes from the page, as `Load more` goes once the
// last page of a list came, and `Try again` with the note that its press takes away (UI-10,
// ADR-0063).

import { type RefObject, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';

/** Whether no element of the page holds focus but its body, which holds it where nothing else does. */
const nowhere = (): boolean => document.activeElement === null || document.activeElement === document.body;

/** The focus that a button of a screen took with it as it went, which the screen holds for the next element. */
export interface LostFocus {
  /** Whether a button went with focus, and the screen was drawn with focus on no element since. */
  readonly lost: boolean;
  /** Says that a button goes with the focus that it holds. */
  readonly lose: () => void;
}

/**
 * What the screen that calls this holds of the focus of its buttons that go ({@link useLosesFocus}).
 * After each of its drawings from then on, `give` gives focus to an element, where one shows that
 * takes it, until an element holds it, whoever gave it. A screen that gives focus by itself, or
 * whose button takes it back ({@link useTakesFocusBack}), gives no `give`.
 */
export function useLostFocus(give?: () => void): LostFocus {
  const [lost, setLost] = useState(false);
  useLayoutEffect(() => {
    if (lost && nowhere()) {
      give?.();
    }
    if (lost && !nowhere()) {
      setLost(false);
    }
  });
  const lose = useCallback(() => setLost(true), []);
  return useMemo(() => ({ lost, lose }), [lost, lose]);
}

/**
 * The ref of a button that is drawn and goes with the component that calls this: it tells `focus`
 * where the button goes while it holds focus.
 */
export function useLosesFocus({ lose }: LostFocus): RefObject<HTMLButtonElement | null> {
  const button = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const drawn = button.current;
    // React cleans up before it takes the button from the page, which is when the button still holds focus.
    return () => {
      if (drawn === document.activeElement) {
        lose();
      }
    };
  }, [lose]);
  return button;
}

/**
 * The ref of a button that is drawn and goes as {@link useLosesFocus} says, and that takes the
 * focus that `focus` lost once it shows again, at the first drawing at which it isn't disabled: a
 * button that waits takes it (COMPONENTS-040).
 */
export function useTakesFocusBack(focus: LostFocus): RefObject<HTMLButtonElement | null> {
  const button = useLosesFocus(focus);
  useLayoutEffect(() => {
    if (focus.lost && nowhere()) {
      button.current?.focus();
    }
  });
  return button;
}

/** What a list holds of the focus of its buttons that go ({@link useListFocus}). */
export interface ListFocus {
  /** That of its note's `Try again`, which the note takes. */
  readonly note: LostFocus;
  /** That of its foot's button, which the foot takes. */
  readonly foot: LostFocus;
  /** The ref of the row that the list says a page added. */
  readonly addedRow: (row: HTMLElement | null) => void;
}

/**
 * What a list holds of the focus of its buttons that go: focus that its foot's button lost goes to
 * the row that a page added, where the list draws one, and otherwise to `field`, the list's search
 * field, and focus that its note's `Try again` lost goes to `field`, each once it shows. The two are
 * held apart, since a note that takes the rows' place takes back only what a note lost.
 */
export function useListFocus(field: RefObject<HTMLElement | null>): ListFocus {
  const added = useRef<HTMLElement | null>(null);
  const note = useLostFocus(() => field.current?.focus());
  const foot = useLostFocus(() => {
    if (added.current === null) {
      field.current?.focus();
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
