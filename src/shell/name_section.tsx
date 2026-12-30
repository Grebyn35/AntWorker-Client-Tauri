// The section of a page that changes a name in place, as `Acct-01-Profile.dc.html` draws the person's and
// `App-09-Settings.dc.html` a workspace's: the field, `Save`, and what became of it.

import { type ComponentProps, type FormEvent, type RefObject, useState } from 'react';
import { Button, FieldError, Input, Label, TextField } from '../components';
import type { SendFailure } from './bridge';
import type { Changes } from './changes';
import { useDrawn } from './drawn';
import { Section } from './section';
import { toastDone, toastFailure } from './toasts';
import { ifMatch, isOutdated } from './version';
import { useWait, WaitLine } from './wait';
import { say } from './words';

/** The words of the section that are its area's (UI-03). */
interface NameWords {
  readonly title: string;
  readonly label: string;
  /** The title and the line of the toast of a name that was changed. */
  readonly changed: string;
  readonly whoSeesIt: string;
  /** The line of a name that was changed by someone else while the person typed over it. */
  readonly changedElsewhere: string;
  readonly couldntSave: string;
}

/** What the section takes. */
interface NameSectionProps extends Pick<ComponentProps<typeof TextField>, 'purpose'> {
  readonly words: NameWords;
  /** Takes the field, to which the page gives focus. */
  readonly field: RefObject<HTMLInputElement | null>;
  /** The name as the area holds it. */
  readonly name: string;
  /** The name that the area holds now, as a handler reads it between drawings, or `null` where it holds none. */
  readonly now: () => string | null;
  /** The `ETag` of the last version that the area held of the thing named `name`. */
  readonly etagOf: (name: string) => string | undefined;
  /** Sends the change of the name to `name`, against the version `version`, and holds its answer. */
  readonly rename: (name: string, version: ReturnType<typeof ifMatch>) => Promise<void>;
  /** Reads the thing again, and resolves once a read that began since has ended. */
  readonly readAgain: () => Promise<void>;
  /** The line of a name that the API refused, of what was typed, or `null` where `failure` is no refusal of the name. */
  readonly refusedName: (failure: SendFailure, typed: string) => string | null;
  /** The changes that the area holds, among which `change` names this one. */
  readonly changes: Changes;
  readonly change: string;
}

/** What the person typed over the name. */
interface Draft {
  readonly words: string;
  /** The name over which they typed. */
  readonly over: string;
}

/**
 * The name in the field that `field` holds, and `Save`, which sends what the person typed over it. The
 * field shows the name as the area holds it until the person types. What they type over a name goes with
 * the `ETag` of the last version of that name, so that the API refuses to write over a newer one, and
 * neither refuses it for another change of the thing, such as of its picture, that the area has read.
 */
export function NameSection({
  words,
  purpose,
  field,
  name,
  now,
  etagOf,
  rename,
  readAgain,
  refusedName,
  changes,
  change,
}: NameSectionProps) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [until, waitsOn] = useWait();
  const drawn = useDrawn();
  const saving = changes.changing.has(change);
  const typed: Draft = draft ?? { words: name, over: name };
  const refused = (line: string): void => {
    setError(line);
    field.current?.focus();
  };
  const failed = async (failure: SendFailure): Promise<void> => {
    if (isOutdated(failure)) {
      await readAgain();
      const held = now();
      if (drawn.current && held !== null && held !== typed.over) {
        setDraft(null);
        refused(words.changedElsewhere);
        return;
      }
    }
    const line = refusedName(failure, typed.words);
    if (drawn.current && line !== null) {
      refused(line);
    } else if (!drawn.current || !waitsOn(failure)) {
      toastFailure(words.couldntSave, failure);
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
    const version = ifMatch(etagOf(typed.over));
    changes.change(change, () =>
      rename(typed.words, version).then(() => {
        setDraft(null);
        toastDone(words.changed, words.whoSeesIt);
      }, failed),
    );
  };
  return (
    <Section title={words.title}>
      <form className="flex flex-col gap-2" noValidate onSubmit={save}>
        <div className="flex items-start gap-2">
          <TextField
            className="w-80"
            name="name"
            purpose={purpose}
            value={typed.words}
            onChange={(words) => setDraft({ ...typed, words })}
            isWaiting={saving}
            isInvalid={error !== null}
            validationBehavior="aria"
          >
            <Label>{words.label}</Label>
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
        {until === null ? null : <WaitLine until={until} words={say.tooManyTriesOf} />}
      </form>
    </Section>
  );
}
