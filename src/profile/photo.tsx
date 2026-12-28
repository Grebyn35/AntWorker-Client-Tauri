// The section Photo of the page Profile: the person's photo, which they upload or remove
// (`Acct-01-Profile.dc.html`, `Acct-02-Profile-states.dc.html`, PROFILE-008 to PROFILE-012).

import { type RefObject, useRef, useState } from 'react';
import { Button } from '../components';
import {
  chooseFile,
  type LostFocus,
  PersonPicture,
  type SendFailure,
  send,
  toastDone,
  toastFailed,
  toastFailure,
  useLosesFocus,
  useLostFocus,
  useUploads,
  useWait,
  WaitLine,
} from '../shell';
import { useAccount } from './account';
import { useDrawn } from './drawn';
import { Section, SectionLine } from './section';
import { ifMatch, isOutdated } from './version';
import { say } from './words';

/** The lines of a photo that the person mends by another file. */
const FAULTS = {
  refused: {
    'request.payload_too_large': say.largerThanAllowed,
    'accounts.avatar_not_image': say.notAnImage,
    'accounts.avatar_malware_detected': say.holdsMalware,
  },
  unreadable: say.cantBeRead,
} as const;

/** What a failure of a change of the photo has the section do, while it is `drawn`, which `waitsOn` has a button wait where it asks for it. */
function useFails(
  drawn: RefObject<boolean>,
): (title: string, failure: SendFailure, waitsOn: (failure: SendFailure) => boolean) => void {
  const { readAgain } = useAccount();
  return (title, failure, waitsOn) => {
    if (isOutdated(failure)) {
      void readAgain();
    }
    if (!drawn.current || !waitsOn(failure)) {
      toastFailure(title, failure);
    }
  };
}

/**
 * The person's photo, or their initials, with `Upload photo`, which has them choose a picture in the
 * system's file picker and uploads it, `Remove`, while they have a photo, and the line of a picture that
 * was refused.
 */
export function Photo() {
  const { account, now, hold, changing, change } = useAccount();
  const { underWay, refused, begin, dismiss } = useUploads('profile_photo');
  const [unreadable, setUnreadable] = useState(false);
  const [until, waitsOn] = useWait();
  const [removeUntil, removeWaitsOn] = useWait();
  const drawn = useDrawn();
  const fails = useFails(drawn);
  const upload = useRef<HTMLButtonElement>(null);
  const focus = useLostFocus(() => upload.current?.focus());
  const uploading = changing.has('choice') || underWay.length > 0;
  const choose = async (): Promise<void> => {
    try {
      const chosen = await chooseFile('picture', say.images);
      if (chosen !== null) {
        begin(
          { operation: 'PUT /v1/users/me/avatar', ...ifMatch(now()) },
          chosen,
          ({ body, etag }) => {
            hold(() => body, etag);
            toastDone(say.photoChanged, say.peopleSeePhoto);
          },
          { faults: FAULTS, fails: (failure) => fails(say.couldntUploadPhoto, failure, waitsOn) },
        );
      }
    } catch {
      // The shell's log has the line that says why.
      if (drawn.current) {
        setUnreadable(true);
      } else {
        toastFailed(say.couldntUploadPhoto, say.cantBeRead);
      }
    }
  };
  const press = (): void => {
    setUnreadable(false);
    for (const { transfer } of refused) {
      dismiss(transfer);
    }
    change('choice', choose);
  };
  const why = unreadable ? say.cantBeRead : refused[0]?.why;
  return (
    <Section title={say.photo}>
      <SectionLine>{say.shownBesideName}</SectionLine>
      <div className="flex flex-wrap items-center gap-3">
        <PersonPicture name={account.name} avatar_url={account.avatar_url} size="lg" />
        <Button
          ref={upload}
          variant="secondary"
          size="sm"
          isPending={uploading}
          isWaiting={until !== null}
          isDisabled={changing.has('removal')}
          onPress={press}
        >
          {say.uploadPhoto}
        </Button>
        {account.avatar_url === undefined ? null : (
          <Remove
            focus={focus}
            isDisabled={uploading}
            until={removeUntil}
            fails={(failure) => fails(say.couldntRemovePhoto, failure, removeWaitsOn)}
          />
        )}
        <span className="type-table text-ink-2">{say.oneImage}</span>
      </div>
      {why === undefined ? null : (
        <p role="alert" className="type-meta m-0 text-red">
          {why}
        </p>
      )}
      {until === null ? null : <WaitLine until={until} words={say.tooManyTries} />}
      {removeUntil === null ? null : <WaitLine until={removeUntil} words={say.tooManyTries} />}
    </Section>
  );
}

/** What `Remove` takes. */
interface RemoveProps {
  /** What holds the focus that the button takes with it, as it goes with the photo. */
  readonly focus: LostFocus;
  /** Whether an upload of a photo is under way. */
  readonly isDisabled: boolean;
  /** Until when it waits, or `null`. */
  readonly until: Date | null;
  readonly fails: (failure: SendFailure) => void;
}

/** The button that removes the photo, which shows while the person has one. */
function Remove({ focus, isDisabled, until, fails }: RemoveProps) {
  const { now, hold, changing, change } = useAccount();
  const button = useLosesFocus(focus);
  const removes = (): Promise<void> =>
    send({ operation: 'DELETE /v1/users/me/avatar', ...ifMatch(now()) }).then(() => {
      hold(({ avatar_url: _, ...account }) => account);
      toastDone(say.photoRemoved, say.initialsStandIn);
    }, fails);
  return (
    <Button
      ref={button}
      variant="quiet"
      size="sm"
      isPending={changing.has('removal')}
      isWaiting={until !== null}
      isDisabled={isDisabled}
      onPress={() => change('removal', removes)}
    >
      {say.remove}
    </Button>
  );
}
