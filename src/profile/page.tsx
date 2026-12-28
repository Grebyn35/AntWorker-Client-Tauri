// The page Profile of the account: the person's photo, their name and their email address
// (`Acct-01-Profile.dc.html`, `Acct-02-Profile-states.dc.html`).

import { useRef } from 'react';
import type { Page } from '../navigation';
import { useCapabilities } from '../startup';
import { Email } from './email';
import { Name } from './name';
import { Photo } from './photo';
import { say } from './words';

/** The page Profile, of three sections, or of two where the deployment offers no files, of which a photo is one (PROFILE-007). */
function Profile() {
  const { features } = useCapabilities();
  const name = useRef<HTMLInputElement>(null);
  return (
    <>
      <header className="flex min-h-9 items-center">
        <h1 className="type-title m-0">{say.profile}</h1>
      </header>
      <div className="-mt-1 flex flex-col">
        {features.files ? <Photo /> : null}
        <Name field={name} />
        <Email giveFocus={() => name.current?.focus()} />
      </div>
    </>
  );
}

/** The page Profile, for the window's frame's section `Account`, which has it whatever the deployment offers (PROFILE-006). */
export function useProfilePage(): Page {
  return { key: 'profile', icon: 'User', words: say.profile, page: <Profile /> };
}
