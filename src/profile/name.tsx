// The section Name of the page Profile: the field of the person's name, which `Save` changes
// (`Acct-01-Profile.dc.html`, `Acct-02-Profile-states.dc.html`, PROFILE-013 to PROFILE-017).

import type { RefObject } from 'react';
import { NameSection, namesField, send } from '../shell';
import { useAccount } from './account';
import { say } from './words';

/** The person's name in the field that `field` holds, and `Save`, which sends what they typed over it. */
export function Name({ field }: { readonly field: RefObject<HTMLInputElement | null> }) {
  const { account, now, etagOf, hold, readAgain, changes } = useAccount();
  return (
    <NameSection
      words={{
        title: say.name,
        label: say.yourName,
        changed: say.nameChanged,
        whoSeesIt: say.peopleSeeName,
        changedElsewhere: say.renamedElsewhere,
        couldntSave: say.couldntSaveName,
      }}
      purpose="name"
      field={field}
      name={account.name}
      now={() => now()?.account.name ?? null}
      etagOf={etagOf}
      rename={async (name, version) => {
        const { body, etag } = await send({ operation: 'PATCH /v1/users/me', body: { name }, ...version });
        hold(() => body, etag);
      }}
      readAgain={readAgain}
      refusedName={(failure) => (namesField(failure, '/name') ? say.nameOfLength : null)}
      changes={changes}
      change="name"
    />
  );
}
