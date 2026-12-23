// What keeps focus where it is as a press of the pointer comes to a control that takes none, such as
// the second click of a double click on a button that works since the first (UI-10, ADR-0066).

/** Has the press of the pointer that `event` begins move no focus, which a webview does by itself. */
export function keepFocus(event: { preventDefault: () => void }): void {
  event.preventDefault();
}
