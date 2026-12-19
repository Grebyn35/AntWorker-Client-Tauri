// The plain line that says an update is ready, which the window shows under the screens before the
// app (SHELL-015), as plain elements (UI-02). Its words are the board's, `Desk-04-Update.dc.html`.

import './update_line.css';
import { onUpdateReady, type ReadyUpdate, restartToUpdate, updateStatus } from './bridge';
import { write } from './logger';

/**
 * Shows the line in `root` once an update is ready: at once where one is ready already, also where
 * the window can't listen for the shell's message, and otherwise when the shell says so.
 */
export function showUpdateLine(root: HTMLElement): void {
  // The status stays in the page from before it says anything, so that a screen reader hears
  // it change.
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  root.replaceChildren(status);
  let shown = false;
  const show = (update: ReadyUpdate): void => {
    // One button, which a restart under way keeps from a press, also where the shell says
    // again that an update is ready.
    if (!shown) {
      root.append(restartButton());
      shown = true;
    }
    status.replaceChildren(
      seenOnly('A new version is ready.'),
      heardOnly(`Version ${update.version} is ready`),
    );
  };
  const failed = (): void => write('error', 'update.line_failed', {});
  // The line asks once it listens, or once it can't, so that an update that is ready already
  // shows where the shell's message can't reach it.
  const ask = (): void => {
    updateStatus().then((ready) => {
      if (ready !== null) {
        show(ready);
      }
    }, failed);
  };
  onUpdateReady(show).then(ask, () => {
    failed();
    ask();
  });
}

/** The button that restarts the app to install the update. It takes one press at a time. */
function restartButton(): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Restart to update';
  button.addEventListener('click', () => {
    button.disabled = true;
    restartToUpdate().catch(() => {
      // A restart that failed leaves the app as it was, so the button takes a press again.
      button.disabled = false;
    });
  });
  return button;
}

function seenOnly(words: string): HTMLSpanElement {
  const span = document.createElement('span');
  span.setAttribute('aria-hidden', 'true');
  span.textContent = words;
  return span;
}

function heardOnly(words: string): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = 'heard-only';
  span.textContent = words;
  return span;
}
