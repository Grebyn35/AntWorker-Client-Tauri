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
  if (next !== null && next !== undefined) {
    event.preventDefault();
    event.stopPropagation();
    next.focus();
  }
}

/** Listens so to the rows' element `body`, while it is drawn. */
function listensToTheRows(body: HTMLElement | null): (() => void) | undefined {
  body?.addEventListener(FOCUS_COMES_BACK, keep);
  // Before React Aria's handlers, which take Tab as it comes up from the rows.
  body?.addEventListener('keydown', walk, { capture: true });
  return () => {
    body?.removeEventListener(FOCUS_COMES_BACK, keep);
    body?.removeEventListener('keydown', walk, { capture: true });
  };
}

/** The rows of a table, whose controls Tab walks (COMPONENTS-047), and to which focus comes back (COMPONENTS-048). */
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
