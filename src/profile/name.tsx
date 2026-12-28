// The section Name of the page Profile: the field of the person's name, which `Save` changes
// (`Acct-01-Profile.dc.html`, `Acct-02-Profile-states.dc.html`, PROFILE-013 to PROFILE-017).

import { type FormEvent, type RefObject, useState } from 'react';
import { Button, FieldError, Input, Label, TextField } from '../components';
import { type SendFailure, send, toastDone, toastFailure, useWait, WaitLine } from '../shell';
import { useAccount } from './account';
import { useDrawn } from './drawn';
import { Section } from './section';
import { ifMatch, isOutdated } from './version';
import { say } from './words';

/** What the person typed over their name. */
interface Draft {
  readonly words: string;
  /** The name over which they typed. */
  readonly over: string;
  /** The `ETag` of the last account of that name that was drawn. */
  readonly etag: string | undefined;
}

/** Whether the API refused the name of `failure`'s request itself. */
const refusesTheName = (failure: SendFailure): boolean =>
  failure.kind === 'refusal' &&
  failure.code === 'request.invalid_fields' &&
  (failure.errors ?? []).some((error) => error.field === '/name');

/**
 * The person's name in the field that `field` holds, and `Save`, which sends what they typed over it. The
 * field shows the name as the area holds it until the person types. What they type over a name goes with
 * the `ETag` of the last account of that name, so that the API refuses to write over a newer one, and
 * neither refuses it for another change of the account, such as a new photo, that the area has read.
 */
export function Name({ field }: { readonly field: RefObject<HTMLInputElement | null> }) {
  const { account, etag, now, hold, readAgain, changing, change } = useAccount();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [until, waitsOn] = useWait();
  const drawn = useDrawn();
  const saving = changing.has('name');
  if (draft !== null && draft.over === account.name && draft.etag !== etag) {
    setDraft({ ...draft, etag });
  }
  const typed: Draft = draft ?? { words: account.name, over: account.name, etag };
  const refused = (line: string): void => {
    setError(line);
    field.current?.focus();
  };
  const failed = async (failure: SendFailure): Promise<void> => {
    if (isOutdated(failure)) {
      const unread = await readAgain();
      const held = now();
      if (unread !== null) {
        toastFailure(say.couldntSaveName, unread);
        return;
      }
      if (drawn.current && held !== null && held.account.name !== typed.over) {
        setDraft(null);
        refused(say.renamedElsewhere);
        return;
      }
    }
    if (drawn.current && refusesTheName(failure)) {
      refused(say.nameOfLength);
    } else if (!drawn.current || !waitsOn(failure)) {
      toastFailure(say.couldntSaveName, failure);
    }
  };
  const save = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    // Whether a webview sends the form at Enter in a field while its button works or waits is the
    // webview's: the form sends nothing then all the same.
    if (saving || until !== null) {
      return;
    }
    setError(null);
    // The area may hold a newer version than the one that is drawn.
    const held = now();
    const version = ifMatch(held?.account.name === typed.over ? held : typed);
    change('name', () =>
      send({ operation: 'PATCH /v1/users/me', body: { name: typed.words }, ...version }).then(
        ({ body, etag }) => {
          hold(() => body, etag);
          setDraft(null);
          toastDone(say.nameChanged, say.peopleSeeName);
        },
        failed,
      ),
    );
  };
  return (
    <Section title={say.name}>
      <form className="flex flex-col gap-2" noValidate onSubmit={save}>
        <div className="flex items-start gap-2">
          <TextField
            className="w-80"
            name="name"
            value={typed.words}
            onChange={(words) => setDraft({ ...typed, words })}
            isWaiting={saving}
            isInvalid={error !== null}
            validationBehavior="aria"
          >
            <Label>{say.yourName}</Label>
            <Input ref={field} />
            {error === null ? null : <FieldError>{error}</FieldError>}
          </TextField>
          {/* Beside the field's box, under its label. */}
          <Button
            type="submit"
            variant="secondary"
            className="mt-[26px]"
            isPending={saving}
            isWaiting={until !== null}
          >
            {say.save}
          </Button>
        </div>
        {until === null ? null : <WaitLine until={until} words={say.tooManyTries} />}
      </form>
    </Section>
  );
}
