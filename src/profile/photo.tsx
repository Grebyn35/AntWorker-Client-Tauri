// The section Photo of the page Profile: the person's photo, which they upload or remove
// (`Acct-01-Profile.dc.html`, `Acct-02-Profile-states.dc.html`, PROFILE-008 to PROFILE-012).

import { ifMatch, PersonPicture, PictureSection, send } from '../shell';
import { useAccount } from './account';
import { say } from './words';

/** The person's photo, or their initials, with the buttons that change it. */
export function Photo() {
  const { account, now, hold, readAgain, changes } = useAccount();
  return (
    <PictureSection
      words={{
        title: say.photo,
        line: say.shownBesideName,
        upload: say.uploadPhoto,
        changed: say.photoChanged,
        whoSeesIt: say.peopleSeePhoto,
        removed: say.photoRemoved,
        whatStandsIn: say.initialsStandIn,
        couldntUpload: say.couldntUploadPhoto,
        couldntRemove: say.couldntRemovePhoto,
      }}
      hasPicture={account.avatar_url !== undefined}
      place="profile_photo"
      notImage="accounts.avatar_not_image"
      malware="accounts.avatar_malware_detected"
      request={() => ({ operation: 'PUT /v1/users/me/avatar', ...ifMatch(now()?.etag) }) as const}
      uploaded={({ body, etag }) => hold(() => body, etag)}
      remove={async () => {
        await send({ operation: 'DELETE /v1/users/me/avatar', ...ifMatch(now()?.etag) });
        hold(({ avatar_url: _, ...without }) => without);
      }}
      readAgain={() => void readAgain()}
      changes={changes}
      choice="choice"
      removal="removal"
    >
      <PersonPicture name={account.name} avatar_url={account.avatar_url} size="lg" />
    </PictureSection>
  );
}
