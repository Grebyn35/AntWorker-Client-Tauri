// The confirmation that removes a way into the account, its password or a provider that it is connected to
// (`Dlg-06-Confirmations.dc.html`, SECURITY-013 to SECURITY-016).

import { type ReactNode, useState } from 'react';
import type { Identities } from '../contract';
import { Confirmation, type HeldRead, refusedAs, type SendFailure, send, toastDone } from '../shell';
import { useUntilSessionEnds } from '../startup';
import { useOpened } from './dialog';
import type { ProviderWay } from './ways';
import { say } from './words';

/** A way that the person asked to remove: its identity's ID, and the words of the confirmation and of what comes of it. */
interface Asked {
  readonly id: string;
  readonly title: string;
  readonly line: string;
  readonly confirm: string;
  readonly done: string;
  readonly failed: string;
}

/** What asks to remove a way, by the button that was pressed, and the confirmation. */
interface Removal {
  readonly ofPassword: (id: string, through: string, button: Element) => void;
  readonly ofProvider: (way: ProviderWay, id: string, button: Element) => void;
  readonly dialog: ReactNode;
}

/** The removal of a way of those that `identities` hold, after which `giveFocus` gives focus on where the button has gone. */
export function useRemoval(identities: HeldRead<Identities>, giveFocus: () => void): Removal {
  const untilSessionEnds = useUntilSessionEnds();
  const [asked, setAsked] = useState<Asked | null>(null);
  const { isOpen, open, close } = useOpened(giveFocus);
  const asks = (way: Asked, button: Element): void => {
    setAsked(way);
    open(button);
  };
  const remove = async ({ id, done }: Asked): Promise<() => void> => {
    try {
      await send({ operation: 'DELETE /v1/users/me/identities/{identity_id}', path: { identity_id: id } });
    } catch (failure) {
      if (refusedAs(failure as SendFailure, 'auth.last_identity')) {
        // Another device removed the other way meanwhile.
        void identities.readAgain();
      }
      // Where another device removed the way meanwhile, what the person asked for holds.
      if (!refusedAs(failure as SendFailure, 'auth.identity_not_found')) {
        throw failure;
      }
    }
    return () => {
      identities.hold(({ password, providers }) => ({
        password: password?.id === id ? null : password,
        providers: providers.filter((provider) => provider.id !== id),
      }));
      // The toast may name a provider that the API alone gave, so it goes with the session (ARCH-13).
      untilSessionEnds(toastDone(done));
    };
  };
  const dialog =
    asked === null ? null : (
      <Confirmation
        isOpen={isOpen}
        onClose={close}
        icon="WarningTriangle"
        losesForGood
        title={asked.title}
        line={asked.line}
        confirm={asked.confirm}
        act={() => remove(asked)}
        failedTitle={asked.failed}
      />
    );
  return {
    ofPassword: (id, through, button) =>
      asks(
        {
          id,
          title: say.removeYourPassword,
          line: say.signInThroughOnly(through),
          confirm: say.removePassword,
          done: say.passwordRemoved,
          failed: say.couldntRemovePassword,
        },
        button,
      ),
    ofProvider: ({ name }, id, button) =>
      asks(
        {
          id,
          title: say.disconnectThis(name),
          line: say.noLongerThrough(name),
          confirm: say.disconnect,
          done: say.disconnected(name),
          failed: say.couldntDisconnect(name),
        },
        button,
      ),
    dialog,
  };
}
