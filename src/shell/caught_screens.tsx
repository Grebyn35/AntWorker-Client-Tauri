// What shows in the place of every screen once one of them threw, which React would otherwise take
// away with all that the window shows: a panel with the button that opens the app again, over the
// line that says an update is ready, which may hold the fix (ADR-0064).

import { Component, type ReactNode, useState } from 'react';
import { Button } from '../components';
import { FailedPanel } from './before_the_app';
import { restart } from './bridge';
import { toastFailed } from './toasts';
import { say } from './words';

/**
 * The panel `Something went wrong`, whose `Restart` asks the shell to open the app again, and works
 * until the app closes, or until the ask failed, which a toast then says (SHELL-104, SHELL-105).
 */
function WentWrong() {
  const [restarting, setRestarting] = useState(false);
  const press = (): void => {
    setRestarting(true);
    restart().catch(() => {
      setRestarting(false);
      toastFailed(say.couldntRestart, say.tryAgain);
    });
  };
  return (
    <FailedPanel title={say.wentWrong} line={say.restartTheApp}>
      <Button variant="primary" isPending={restarting} onPress={press}>
        {say.restart}
      </Button>
    </FailedPanel>
  );
}

/** What {@link CaughtScreens} takes: the screens that it draws. */
export interface CaughtScreensProps {
  readonly children: ReactNode;
}

/**
 * Draws `children`, the window's screens, until one of them throws as it is drawn or in an effect,
 * and from then on the panel `Something went wrong` in the place of them all, for as long as the
 * window's code runs (SHELL-104). The error is a line of the log, as one that nothing caught is
 * (SHELL-010). An error of a handler of an event takes no screen away, and changes nothing here.
 */
export class CaughtScreens extends Component<CaughtScreensProps, { readonly threw: boolean }> {
  override state = { threw: false };

  static getDerivedStateFromError(): { readonly threw: boolean } {
    return { threw: true };
  }

  override componentDidCatch(error: unknown): void {
    // The page's event of the error names its place in the code, which the log's line takes.
    reportError(error);
  }

  override render(): ReactNode {
    return this.state.threw ? <WentWrong /> : this.props.children;
  }
}
