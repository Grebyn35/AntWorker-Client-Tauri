// Where a right-click shows the webview's menu: on a field that takes text, and on text that the
// page holds selected, and nowhere else, by the owner's choice (SHELL-063).

/** The types of an `input` that takes text. */
const TAKES_TEXT = new Set(['text', 'email', 'password', 'search', 'tel', 'url', 'number']);

/**
 * Has `page` cancel each `contextmenu` event, which shows the webview's menu, but one whose target
 * is in a field that takes text, and one at a point of the text that the page's selection holds.
 */
export function keepMenusToText(page: Window): void {
  page.document.addEventListener('contextmenu', (event) => {
    if (!inField(event.target) && !onSelection(page, event)) {
      event.preventDefault();
    }
  });
}

/** Whether `target` is in a field that takes text: a `textarea`, or an `input` of such a type. */
function inField(target: EventTarget | null): boolean {
  const field = target instanceof Element ? target.closest('input, textarea') : null;
  return (
    field instanceof HTMLTextAreaElement || (field instanceof HTMLInputElement && TAKES_TEXT.has(field.type))
  );
}

/** Whether the point of `event` is in the text that a range of the selection of `page` holds. */
function onSelection(page: Window, event: MouseEvent): boolean {
  const selection = page.getSelection();
  if (selection === null || selection.isCollapsed) {
    return false;
  }
  const point = page.document.caretRangeFromPoint(event.clientX, event.clientY);
  if (point === null) {
    return false;
  }
  for (let index = 0; index < selection.rangeCount; index += 1) {
    if (selection.getRangeAt(index).isPointInRange(point.startContainer, point.startOffset)) {
      return true;
    }
  }
  return false;
}
