// The window's one logger (CODE-15): its lines go to the shell's log, through the bridge.
//
// A line holds names and places in the code, and never the text of an error, which may hold
// what a person typed or what the API gave (SEC-11).

import { type LogLevel, log } from './bridge';

/** How many characters a value of a line holds at most. A longer one is cut. */
const VALUE_CHARS = 256;

/**
 * Writes a line to the log. A line that the shell doesn't take is said on the webview's
 * console, which is the one thing left to say it on.
 */
export function write(level: LogLevel, event: string, values: Record<string, string>): void {
  const cut = Object.fromEntries(
    Object.entries(values).map(([name, value]) => [name, [...value].slice(0, VALUE_CHARS).join('')]),
  );
  log({ level, event, values: cut }).catch(() => {
    // biome-ignore lint/suspicious/noConsole: the logger says here what the log itself didn't take.
    console.error(`the log took no line for ${event}`);
  });
}

/** Makes each error and each rejection that nothing in `page` caught a line of the log. */
export function recordUncaughtErrors(page: Window): void {
  page.addEventListener('error', (uncaught) => {
    write('error', 'window.error', {
      name: nameOf(uncaught.error),
      at: `${fileOf(uncaught.filename)}:${uncaught.lineno}:${uncaught.colno}`,
    });
  });
  page.addEventListener('unhandledrejection', (uncaught) => {
    write('error', 'window.rejection', { name: nameOf(uncaught.reason) });
  });
}

/** The name of an error's kind, such as `TypeError`, or the type of a thrown value that is no error. */
function nameOf(thrown: unknown): string {
  return thrown instanceof Error ? thrown.name : typeof thrown;
}

/** The file that an address names, without where it was loaded from. */
function fileOf(address: string): string {
  return address.slice(address.lastIndexOf('/') + 1);
}
