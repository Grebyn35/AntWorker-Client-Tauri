// The table, HeroUI's parts, whose rows let Tab walk the controls in them, and give a control the
// focus that comes back to it (UI-10).

import { Table as HeroTable } from '@heroui/react';

/**
 * The event by which React Aria tells the elements around a control that focus comes back to it, as
 * where the menu that it opened closes. Its table takes the event, for rows that it draws anew as
 * they scroll, and gives focus to the control's cell in the control's place.
 */
const FOCUS_COMES_BACK = 'react-aria-focus-scope-restore';

/** What finds the controls of the rows at which Tab stops, and none of React Aria's rows and cells, which take focus too. */
const CONTROLS = ['button', 'a', 'input', '[role="button"]']
  .map((control) => `${control}:not(:disabled):not([tabindex="-1"])`)
  .join(', ');

/** What finds a cell of a row. */
const CELL = '[role="gridcell"], [role="rowheader"]';

/** Keeps the event from the table, so that the control itself takes focus: the client's rows stay as they were drawn. */
const keep = (event: Event): void => event.stopPropagation();

/**
 * Has Tab go from what has focus in the rows to the next control in them, and Shift+Tab to the one
 * before, or from the first control to its row, where React Aria's table goes out of the table from
 * each. Where there is none, as before the first row, the key is left to the table, which goes out.
 */
function walk(event: KeyboardEvent): void {
  const { currentTarget: body, target } = event;
  if (event.key !== 'Tab' || !(body instanceof HTMLElement) || !(target instanceof HTMLElement)) {
    return;
  }
  const controls = [...body.querySelectorAll<HTMLElement>(CONTROLS)];
  const [wanted, side] = event.shiftKey
    ? [controls.reverse(), Node.DOCUMENT_POSITION_PRECEDING]
    : [controls, Node.DOCUMENT_POSITION_FOLLOWING];
  const next =
    wanted.find((control) => (target.compareDocumentPosition(control) & side) !== 0) ??
    (event.shiftKey && target.matches(CONTROLS) ? target.closest<HTMLElement>('[role="row"]') : null);
  if (next !== null) {
    event.preventDefault();
    event.stopPropagation();
    next.focus();
  }
}

/**
 * Has a control of a row that takes the focus take it from its own cell, so that React Aria's table holds that
 * cell as the one with the focus, as it does by itself after a pointer's press alone. It gives the focus to the
 * one that it holds as focus comes back to a control, whose menu closed, and as the row of it goes.
 */
function takesItFromItsCell({ target, relatedTarget }: FocusEvent): void {
  const cell = target instanceof HTMLElement ? target.closest<HTMLElement>(CELL) : null;
  if (cell === null || cell === target || cell.contains(relatedTarget as Node | null)) {
    return;
  }
  // Neither scrolls: the control came in sight as it took the focus, and its cell may stand out of it.
  cell.focus({ preventScroll: true });
  (target as HTMLElement).focus({ preventScroll: true });
}

/** Listens so to the rows' element `body`, while it is drawn. */
function listensToTheRows(body: HTMLElement | null): (() => void) | undefined {
  if (body === null) {
    return undefined;
  }
  const table = body.closest('[role="grid"]');
  /**
   * Tells the table that it holds the focus no more as an element outside it takes it: where a control went with
   * the focus, no event of the browser's says so, and the table would take the focus back as one of its rows goes.
   */
  const leaves = ({ target }: FocusEvent): void => {
    if (target instanceof Node && !table?.contains(target)) {
      table?.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: target }));
    }
  };
  document.addEventListener('focusin', leaves);
  // Before React Aria's handlers, which take the focus of a cell, and Tab, as they come up from the rows.
  body.addEventListener('focusin', takesItFromItsCell, { capture: true });
  body.addEventListener('keydown', walk, { capture: true });
  body.addEventListener(FOCUS_COMES_BACK, keep);
  return () => {
    document.removeEventListener('focusin', leaves);
    body.removeEventListener('focusin', takesItFromItsCell, { capture: true });
    body.removeEventListener('keydown', walk, { capture: true });
    body.removeEventListener(FOCUS_COMES_BACK, keep);
  };
}

/** The rows of a table, whose controls Tab walks (COMPONENTS-047), to which focus comes back (COMPONENTS-048), and which take none back as they go (COMPONENTS-057). */
function TableBody(props: Omit<Parameters<typeof HeroTable.Body>[0], 'ref'>) {
  return <HeroTable.Body {...props} ref={listensToTheRows} />;
}

/**
 * A table of rows under the headers of its columns: HeroUI's `Table` and its parts, with HeroUI's
 * properties, but for its rows, which are {@link TableBody}.
 */
export function Table(props: Parameters<typeof HeroTable>[0]) {
  return <HeroTable {...props} />;
}
Table.Root = Table;
Table.ScrollContainer = HeroTable.ScrollContainer;
Table.ResizableContainer = HeroTable.ResizableContainer;
Table.Content = HeroTable.Content;
Table.Header = HeroTable.Header;
Table.Column = HeroTable.Column;
Table.ColumnResizer = HeroTable.ColumnResizer;
Table.SortableColumnHeader = HeroTable.SortableColumnHeader;
Table.Body = TableBody;
Table.Collection = HeroTable.Collection;
Table.Row = HeroTable.Row;
Table.Cell = HeroTable.Cell;
Table.LoadMore = HeroTable.LoadMore;
Table.LoadMoreContent = HeroTable.LoadMoreContent;
Table.Footer = HeroTable.Footer;
