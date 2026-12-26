// What a list of files draws of the uploads and the downloads (`App-06-Files-states.dc.html`): the
// words of the row of an upload that is under way, those of a file that is downloaded, with the button
// that downloads it, and the notice of an upload whose file was refused (SHELL-118, SHELL-119,
// SHELL-133).

import { type ReactNode, useId } from 'react';
import { Alert, Button, formatPercent, Icons, Spinner, Tooltip } from '../components';
import type { Download } from './downloads';
import { type LostFocus, useLosesFocus } from './focus';
import type { RefusedUpload, Upload } from './uploads';
import { say } from './words';

/** The percent of a file of which all went, or came. */
const WHOLE = 100;

/** The name `name` of a file whose ID in the page is `id`, after `icon` and before `more`, how far it is. */
function Name({
  icon,
  id,
  name,
  more,
}: {
  readonly icon: ReactNode;
  readonly id?: string;
  readonly name: string;
  readonly more?: ReactNode;
}) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      {icon}
      {/* Where the column holds no more, how far the file is goes under its name. */}
      <span className="flex min-w-0 flex-wrap items-center gap-x-2.5">
        <span id={id} className="min-w-0 text-ink">
          {name}
        </span>
        {more}
      </span>
    </span>
  );
}

/** How many percent of a file went, or came, which a screen reader hears as the progress of the file whose name stands in the element `file`. */
function Percent({ percent, file }: { readonly percent: number; readonly file: string }) {
  const words = formatPercent(percent);
  return (
    <span
      role="progressbar"
      aria-labelledby={file}
      aria-valuemin={0}
      aria-valuemax={WHOLE}
      aria-valuenow={percent}
      aria-valuetext={words}
    >
      {words}
    </span>
  );
}

/** The look of how far a file is, beside its name. */
const HOW_FAR = 'type-table shrink-0 whitespace-nowrap tabular-nums';

/** The spinner of a file that goes or comes. */
function Moving() {
  return <Spinner aria-hidden={true} size="sm" className="shrink-0" />;
}

/**
 * The name of the file of `upload` beside the spinner, with how far it is, or `Checking` once all of it
 * went, which a screen reader hears as a status.
 */
export function UploadName({ upload: { name, percent } }: { readonly upload: Upload }) {
  const file = useId();
  return (
    <Name
      icon={<Moving />}
      id={file}
      name={name}
      more={
        <span className={`${HOW_FAR} text-ink-2`}>
          {percent === WHOLE ? null : <Percent percent={percent} file={file} />}
          <span role="status">{percent === WHOLE ? say.checking : null}</span>
        </span>
      }
    />
  );
}

/**
 * The name `name` of a file, beside the icon of a page, or, while `download`, its download, comes, beside
 * the spinner, with how far it is, and once it broke, beside the icon of a warning, with where it stopped,
 * which a screen reader hears as an alert.
 */
export function FileName({ name, download }: { readonly name: string; readonly download: Download | null }) {
  const file = useId();
  if (download === null) {
    return (
      <Name
        icon={
          <span aria-hidden={true} className="flex shrink-0 text-ink-2">
            <Icons.Page />
          </span>
        }
        name={name}
      />
    );
  }
  const { percent, broke } = download;
  return broke ? (
    <Name
      icon={
        <span aria-hidden={true} className="flex shrink-0 text-red">
          <Icons.WarningCircle />
        </span>
      }
      name={name}
      more={
        <span role="alert" className={`${HOW_FAR} text-red`}>
          {say.stoppedAt(formatPercent(percent))}
        </span>
      }
    />
  ) : (
    <Name
      icon={<Moving />}
      id={file}
      name={name}
      more={
        <span className={`${HOW_FAR} text-ink-2`}>
          <Percent percent={percent} file={file} />
        </span>
      }
    />
  );
}

/** What the button of a file's download takes: the file's name, its download, where it has one, what a press does, and what holds the focus that the button takes with it as its row goes. */
interface DownloadButtonProps {
  readonly name: string;
  readonly download: Download | null;
  readonly onDownload: () => void;
  readonly onStop: () => void;
  readonly onResume: () => void;
  readonly focus: LostFocus;
}

/**
 * The button that downloads the file named `name`, that stops its download while it is under way, and
 * that resumes one that broke: one button, whose icon and name change, so that it keeps the focus that
 * it holds.
 */
export function DownloadButton({ name, download, focus, ...does }: DownloadButtonProps) {
  const { onDownload, onStop, onResume } = does;
  const button = useLosesFocus(focus);
  const [words, label, icon, onPress] =
    download === null
      ? ([say.download, say.downloadIt(name), <Icons.Download key="download" />, onDownload] as const)
      : download.broke
        ? ([say.resume, say.resumeIt(name), <Icons.Refresh key="resume" />, onResume] as const)
        : ([say.stop, say.stopIt(name), <Icons.Xmark key="stop" />, onStop] as const);
  return (
    <Tooltip>
      <Button ref={button} variant="quiet" size="sm" aria-label={label} onPress={onPress}>
        {icon}
      </Button>
      <Tooltip.Content>{words}</Tooltip.Content>
    </Tooltip>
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
