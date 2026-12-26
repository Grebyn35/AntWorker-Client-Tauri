// What a list of files draws of the uploads to it: the words of the row of one that is under way,
// and the notice of one whose file was refused (`App-06-Files-states.dc.html`, SHELL-118,
// SHELL-119).

import { useId } from 'react';
import { Alert, Button, formatPercent, Spinner } from '../components';
import { type LostFocus, useLosesFocus } from './focus';
import type { RefusedUpload, Upload } from './uploads';
import { say } from './words';

/** The percent of a file of which all went. */
const WHOLE = 100;

/**
 * The name of the file of `upload` beside the spinner, with how far it is, which a screen reader hears
 * as the progress of the file, or `Checking` once all of it went, which it hears as a status.
 */
export function UploadName({ upload: { name, percent } }: { readonly upload: Upload }) {
  const file = useId();
  const went = formatPercent(percent);
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Spinner aria-hidden={true} size="sm" className="shrink-0" />
      <span id={file} className="min-w-0 text-ink">
        {name}
      </span>
      <span className="shrink-0 whitespace-nowrap font-normal text-ink-2 tabular-nums">
        {percent === WHOLE ? null : (
          <span
            role="progressbar"
            aria-labelledby={file}
            aria-valuemin={0}
            aria-valuemax={WHOLE}
            aria-valuenow={percent}
            aria-valuetext={went}
          >
            {went}
          </span>
        )}
        <span role="status">{percent === WHOLE ? say.checking : null}</span>
      </span>
    </span>
  );
}

/** What the notices take: the uploads whose files were refused, what dismisses one, and what holds the focus that its button takes with it. */
interface RefusedUploadsProps {
  readonly refused: readonly RefusedUpload[];
  readonly onDismiss: (transfer: number) => void;
  readonly focus: LostFocus;
}

/** A notice of each of `refused`, which stays until the person dismisses it. */
export function RefusedUploads({ refused, onDismiss, focus }: RefusedUploadsProps) {
  return refused.map(({ transfer, name, why }) => (
    <Alert key={transfer} status="danger" className="motion-fade-in">
      <Alert.Indicator />
      <Alert.Content role="alert">
        <Alert.Title className="[overflow-wrap:anywhere]">{say.wasNotAdded(name)}</Alert.Title>
        <Alert.Description>{why}</Alert.Description>
      </Alert.Content>
      <Dismiss onPress={() => onDismiss(transfer)} focus={focus} />
    </Alert>
  ));
}

/** The button that dismisses a notice, with which the notice goes. */
function Dismiss({ onPress, focus }: { readonly onPress: () => void; readonly focus: LostFocus }) {
  const button = useLosesFocus(focus);
  return (
    <Button ref={button} variant="quiet" size="sm" onPress={onPress}>
      {say.dismiss}
    </Button>
  );
}
