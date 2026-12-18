// The line at the sidebar's foot that says that the app reconnects the stream
// (`Nav-03-Sidebar.dc.html`).

import { Sidebar } from '../components';
import { useReconnecting } from '../startup';
import { say } from './words';

/**
 * The line of the stream (NAVIGATION-015, NAVIGATION-016): none while `startup` doesn't reconnect
 * the stream, and otherwise the spinner and `Reconnecting`, 32 pixels high, which fade in each time
 * the line shows, or on the rail the spinner alone. The status that a screen reader hears stands in
 * the line from its drawing on.
 */
export function ReconnectingLine() {
  const reconnecting = useReconnecting();
  return (
    <div className="flex shrink-0 flex-col">
      <p role="status" className="sr-only">
        {reconnecting ? say.reconnecting : ''}
      </p>
      {reconnecting ? (
        <div className="motion-fade-in">
          <Sidebar.Line className="h-8" words={<span aria-hidden={true}>{say.reconnecting}</span>} />
        </div>
      ) : null}
    </div>
  );
}
