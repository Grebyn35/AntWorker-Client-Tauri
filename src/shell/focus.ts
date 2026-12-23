// Where focus goes once a button that holds it goes from the page, as `Load more` goes once the
// last page of a list came, and `Try again` with the note that its press takes away (UI-10,
// ADR-0063).

import { type RefObject, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';

/** Whether no element of the page holds focus but its body, which holds it where nothing else does. */
const nowhere = (): boolean => document.activeElement === null || document.activeElement === document.body;

/** The dialog that `element` stands in, or `null` where it stands in none, but on the page. */
const dialogOf = (element: Element | null): Element | null => element?.closest('[role="dialog"]') ?? null;

/** The focus that a button of a screen took with it as it went, which the screen holds for the next element. */
export interface LostFocus {
  /** Whether a button went with focus, which no element of where it stood has held since. */
  readonly lost: boolean;
  /** Says that `button` goes with the focus that it holds. */
  readonly lose: (button: Element) => void;
  /** Says that an element of the screen has taken the focus. */
  readonly found: () => void;
}

/**
 * What the screen that calls this holds of the focus of its buttons that go ({@link useLosesFocus}).
 * After each of its drawings from then on, `give`, where the screen gives one, gives focus to an
 * element, where one shows that takes it, until an element holds it, whoever gave it. Where a
 * dialog opened over the screen meanwhile, such as Confirm it's you, and holds it, the focus is
 * still lost, since the dialog leaves it to the page's body as it closes. A note's or a panel's
 * button takes the focus by itself where it shows ({@link useTakesFocusBack}).
 */
export function useLostFocus(give?: () => void): LostFocus {
  /** The dialog that the button stood in, or `null` for none, while the focus is lost. */
  const [stood, setStood] = useState<{ readonly dialog: Element | null } | null>(null);
  useLayoutEffect(() => {
    if (stood !== null && nowhere()) {
      give?.();
    }
    if (stood !== null && !nowhere()) {
      const over = dialogOf(document.activeElement);
      if (over === null || over === stood.dialog) {
        setStood(null);
      }
    }
  });
  const lose = useCallback((button: Element) => setStood({ dialog: dialogOf(button) }), []);
  const found = useCallback(() => setStood(null), []);
  const lost = stood !== null;
  return useMemo(() => ({ lost, lose, found }), [lost, lose, found]);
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
      if (drawn !== null && drawn === document.activeElement) {
        lose(drawn);
      }
    };
  }, [lose]);
  return button;
}

/**
 * The ref of a button that is drawn and goes as {@link useLosesFocus} says, and that takes the
 * focus that `focus` lost once it shows again, at the first drawing at which it isn't disabled: a
 * button that waits takes it (COMPONENTS-040). It says so to `focus`, whose screen may be drawn
 * no more than the button, as the start is not where the panel is of what it draws.
 */
export function useTakesFocusBack(focus: LostFocus): RefObject<HTMLButtonElement | null> {
  const button = useLosesFocus(focus);
  useLayoutEffect(() => {
    if (focus.lost && nowhere()) {
      button.current?.focus();
      if (!nowhere()) {
        focus.found();
      }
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
