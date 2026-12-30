// The section of a page that changes a picture, as `Acct-01-Profile.dc.html` draws the person's photo and
// `App-09-Settings.dc.html` a workspace's picture: the picture, the button that uploads another, the one that
// removes it, and what became of either.

import { type ReactNode, useRef } from 'react';
import { Button } from '../components';
import type { AnswerTo, UploadRequest } from '../contract';
import { chooseFile, type SendFailure } from './bridge';
import type { Changes } from './changes';
import { useDrawn } from './drawn';
import { type LostFocus, useLosesFocus, useLostFocus } from './focus';
import { Section, SectionLine } from './section';
import { toastDone, toastFailure } from './toasts';
import { useUploads } from './transfers';
import { isOutdated } from './version';
import { useWait, WaitLine } from './wait';
import { say } from './words';

/** The words of the section that are its area's (UI-03). */
interface PictureWords {
  readonly title: string;
  /** The line that says where the picture shows, and what stands in for it. */
  readonly line: string;
  /** The words of the button that uploads one. */
  readonly upload: string;
  /** The title and the line of the toast of a picture that was changed, and of one that was removed. */
  readonly changed: string;
  readonly whoSeesIt: string;
  readonly removed: string;
  readonly whatStandsIn: string;
  readonly couldntUpload: string;
  readonly couldntRemove: string;
}

/** What the section takes, of an upload that `R` requests. */
interface PictureSectionProps<R extends UploadRequest> {
  readonly words: PictureWords;
  /** The picture as the area holds it, or what stands in for it. */
  readonly children: ReactNode;
  /** Whether there is a picture. */
  readonly hasPicture: boolean;
  /** The place of the uploads, which no other uploads have (`useUploads`). */
  readonly place: string;
  /** The codes of the refusals of a file that is no image, and of one that holds malware. */
  readonly notImage: string;
  readonly malware: string;
  /** What the upload requests, as the file is chosen. */
  readonly request: () => R;
  /** Holds what the API answered to an upload. */
  readonly uploaded: (answer: AnswerTo<R['operation']>) => void;
  /** Removes the picture, and holds what the API answered. */
  readonly remove: () => Promise<void>;
  /** Reads what the picture is of again, since it is newer than the version that a change named. */
  readonly readAgain: () => void;
  /** The changes that the area holds, among which `choice` names the choice of a file, and `removal` the removal. */
  readonly changes: Changes;
  readonly choice: string;
  readonly removal: string;
}

/**
 * The picture, with the button that has the person choose one in the system's file picker and uploads it,
 * `Remove`, while there is a picture, and the line of a file that was refused.
 */
export function PictureSection<R extends UploadRequest>(props: PictureSectionProps<R>) {
  const { words, children, hasPicture, notImage, malware, changes } = props;
  const { underWay, refused, begin, refuse, dismiss } = useUploads(props.place);
  const [until, waitsOn] = useWait();
  const [removeUntil, removeWaitsOn] = useWait();
  const drawn = useDrawn();
  const upload = useRef<HTMLButtonElement>(null);
  const focus = useLostFocus(() => upload.current?.focus());
  const uploading = changes.changing.has(props.choice) || underWay.length > 0;
  const removing = changes.changing.has(props.removal);
  const fails = (title: string, failure: SendFailure, waits: typeof waitsOn): void => {
    if (isOutdated(failure)) {
      props.readAgain();
    }
    if (!drawn.current || !waits(failure)) {
      toastFailure(title, failure);
    }
  };
  const faults = {
    refused: {
      'request.payload_too_large': say.imageTooLarge,
      [notImage]: say.notAnImage,
      [malware]: say.imageHoldsMalware,
    },
    unreadable: say.thatCantBeRead,
  };
  const choose = async (): Promise<void> => {
    try {
      const chosen = await chooseFile('picture', say.images);
      if (chosen !== null) {
        begin(
          props.request(),
          chosen,
          (answer) => {
            props.uploaded(answer);
            toastDone(words.changed, words.whoSeesIt);
          },
          { faults, fails: (failure) => fails(words.couldntUpload, failure, waitsOn) },
        );
      }
    } catch {
      // The shell's log has the line that says why.
      refuse(faults.unreadable);
    }
  };
  const press = (): void => {
    for (const { transfer } of refused) {
      dismiss(transfer);
    }
    changes.change(props.choice, choose);
  };
  const removes = (): Promise<void> =>
    props.remove().then(
      () => void toastDone(words.removed, words.whatStandsIn),
      (failure: SendFailure) => fails(words.couldntRemove, failure, removeWaitsOn),
    );
  const why = refused[0]?.why;
  return (
    <Section title={words.title}>
      <SectionLine>{words.line}</SectionLine>
      <div className="flex flex-wrap items-center gap-3">
        {children}
        <Button
          ref={upload}
          variant="secondary"
          size="sm"
          isPending={uploading}
          isWaiting={until !== null}
          isDisabled={removing}
          onPress={press}
        >
          {words.upload}
        </Button>
        {hasPicture ? (
          <Remove
            focus={focus}
            isPending={removing}
            isWaiting={removeUntil !== null}
            isDisabled={uploading}
            onPress={() => changes.change(props.removal, removes)}
          />
        ) : null}
        <span className="type-table text-ink-2">{say.oneImage}</span>
      </div>
      {why === undefined ? null : (
        <p role="alert" className="type-meta m-0 text-red">
          {why}
        </p>
      )}
      {until === null ? null : <WaitLine until={until} words={say.tooManyTriesOf} />}
      {removeUntil === null ? null : <WaitLine until={removeUntil} words={say.tooManyTriesOf} />}
    </Section>
  );
}

/** What `Remove` takes. */
interface RemoveProps {
  /** What holds the focus that the button takes with it, as it goes with the picture. */
  readonly focus: LostFocus;
  readonly isPending: boolean;
  readonly isWaiting: boolean;
  /** Whether the system's file picker is open for a picture, or an upload of one is under way. */
  readonly isDisabled: boolean;
  readonly onPress: () => void;
}

/** The button that removes the picture, which shows while there is one. */
function Remove({ focus, ...button }: RemoveProps) {
  return (
    <Button ref={useLosesFocus(focus)} variant="quiet" size="sm" {...button}>
      {say.remove}
    </Button>
  );
}
