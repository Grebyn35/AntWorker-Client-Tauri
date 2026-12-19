// The start-up screen of `Screen-02-Start-up.dc.html`: its spinner, while the window reads what it
// draws from, and its panel, where a read fails.

import { Button, Spinner } from '../components';
import { say } from './words';

/** The spinner in the middle of the window, which a screen reader hears as a status named `Starting` (STARTUP-001). */
export function Starting() {
  return (
    <div className="flex flex-1 items-center justify-center bg-canvas">
      <Spinner size="lg" aria-label={say.starting} />
    </div>
  );
}

/**
 * The panel `Can't reach the server`, which a screen reader hears as an alert, with the button
 * `Try again`, which calls `tryAgain` (STARTUP-002, STARTUP-003).
 */
export function Unreachable({ tryAgain }: { readonly tryAgain: () => void }) {
  return (
    <div className="flex flex-1 items-center justify-center bg-canvas px-4 py-8">
      <div className="flex w-[400px] flex-col gap-5 rounded-window bg-surface p-8 shadow-card">
        {/* The panel takes the spinner's place by itself (UI-10). */}
        <div role="alert" className="flex flex-col gap-5">
          <h1 className="type-title">{say.unreachable}</h1>
          <p className="type-body text-ink-2">{say.checkConnection}</p>
        </div>
        <div className="flex flex-col gap-2">
          <Button variant="primary" onPress={tryAgain}>
            {say.tryAgain}
          </Button>
        </div>
      </div>
    </div>
  );
}
