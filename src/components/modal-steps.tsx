// What a dialog shows of its steps, one at a time (COMPONENTS-053): "A dialog moves to its next step" of
// `Motion-02-Moments.dc.html`, whose look is in `modal-steps.css`.

import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { reducesMotion } from './motion';

/** How many milliseconds a step that the dialog leaves fades, before the next takes its place, as `--motion-exit` has it. */
const FADES = 140;

/** What the steps of a dialog take. */
interface ModalStepsProps<S extends string> {
  /** The step that the dialog is at. */
  readonly step: S;
  /** Draws a step: the one that the dialog is at, and the one that it left while that fades. */
  readonly children: (step: S) => ReactNode;
}

/**
 * The step of a dialog that it is at, in a `Modal.Backdrop`. Where the step changes, the one before fades,
 * and takes no press meanwhile, since it has the attribute by which React Aria marks an overlay that fades
 * out (COMPONENTS-052), and then the next rises in its place, drawn anew, as the height of the dialog
 * follows from the one to the other. While the system's setting that reduces motion is on, the next takes
 * its place at once.
 */
export function ModalSteps<S extends string>({ step, children }: ModalStepsProps<S>) {
  const [shown, setShown] = useState(step);
  const leaves = shown !== step;
  const box = useRef<HTMLDivElement>(null);
  /** How high the step before was, once the dialog left one. */
  const height = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (!leaves) {
      return undefined;
    }
    const next = (): void => {
      height.current = box.current?.offsetHeight ?? null;
      setShown(step);
    };
    if (reducesMotion()) {
      next();
      return undefined;
    }
    const wait = setTimeout(next, FADES);
    return () => clearTimeout(wait);
  }, [leaves, step]);
  const comes = (drawn: HTMLDivElement | null): void => {
    box.current = drawn;
    if (drawn !== null && height.current !== null && drawn.dataset.next === undefined) {
      drawn.style.setProperty('--modal-steps-from', `${height.current}px`);
      drawn.style.setProperty('--modal-steps-to', `${drawn.offsetHeight}px`);
      drawn.dataset.next = 'true';
    }
  };
  return (
    <div key={shown} ref={comes} className="modal__steps" data-exiting={leaves || undefined}>
      {children(shown)}
    </div>
  );
}
