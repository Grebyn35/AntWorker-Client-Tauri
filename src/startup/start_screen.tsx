// The start-up screen of `Screen-02-Start-up.dc.html`: its spinner, while the window reads what it
// draws from, and its panel, where a read fails, each in `shell`'s column of the screens before the
// app, with the line under it that says an update is ready (SHELL-015).

import { Button, Spinner } from '../components';
import { BeforeTheApp, FailedPanel, type LostFocus, useTakesFocusBack } from '../shell';
import { say } from './words';

/** The spinner in the middle of the window, which a screen reader hears as a status named `Starting` (STARTUP-001). */
export function Starting() {
  return (
    <BeforeTheApp>
      <Spinner size="lg" aria-label={say.starting} />
    </BeforeTheApp>
  );
}

/** What the panel `Can't reach the server` takes. */
export interface UnreachableProps {
  /** What a press of `Try again` does. */
  readonly tryAgain: () => void;
  /** What the screen that draws the panel holds of the focus of `Try again`, which goes with the panel at its press. */
  readonly focus: LostFocus;
}

/**
 * The panel `Can't reach the server`, which a screen reader hears as an alert, with the button
 * `Try again`, which calls `tryAgain`, and takes back the focus that the one of a panel before it
 * lost (STARTUP-002, STARTUP-003).
 */
export function Unreachable({ tryAgain, focus }: UnreachableProps) {
  const again = useTakesFocusBack(focus);
  return (
    <FailedPanel title={say.unreachable} line={say.checkConnection}>
      <Button ref={again} variant="primary" onPress={tryAgain}>
        {say.tryAgain}
      </Button>
    </FailedPanel>
  );
}
