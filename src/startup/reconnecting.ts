// Whether the area's part of the shell reconnects the stream, as the window's code reads it
// (STARTUP-031).

import { onReconnecting, reconnecting, type Told, useToldOrAsked } from '../shell';

/** The shell's message that says whether the area reconnects the stream, and its question for it. */
const RECONNECTING: Told<boolean> = {
  message: 'reconnecting',
  listen: onReconnecting,
  ask: reconnecting,
  unanswered: 'reconnecting.unanswered',
};

/**
 * Whether the area's part of the shell reconnects the stream (STARTUP-031), `false` until the shell
 * says otherwise. The hook listens for the shell's message that says so, and asks the shell once it
 * listens, or once it can't, as `shell`'s `useToldOrAsked` says, with the lines `message.unheard`,
 * `reconnecting.unanswered` and `message.unstopped`.
 */
export function useReconnecting(): boolean {
  return useToldOrAsked(false, RECONNECTING);
}
