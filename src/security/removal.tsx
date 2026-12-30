// The confirmation that removes a way into the account, its password or a provider that it is connected to
// (`Dlg-06-Confirmations.dc.html`, SECURITY-013 to SECURITY-016).

import { type ReactNode, useState } from 'react';
import type { Identities } from '../contract';
import { Confirmation, type HeldRead, refusedAs, type SendFailure, send, toastDone } from '../shell';
import { useUntilSessionEnds } from '../startup';
import { useOpened } from './dialog';
import type { ProviderWay, Ways } from './ways';
import { say } from './words';

/** A way that the person asked to remove: its identity's ID, and the provider's name, or `null` for the password. */
interface Asked {
  readonly id: string;
  readonly provider: string | null;
}

/** What the confirmation of a way says, and what is said of what comes of it. */
interface Says {
  readonly title: string;
  readonly line: string;
  readonly confirm: string;
  readonly done: string;
  readonly failed: string;
  /** The title of a failure that comes once the confirmation has gone. */
  readonly gone: string;
}

/** What is said of `asked`, where the providers that `through` names sign the person in too, as the page holds them now. */
function saysOf({ provider }: Asked, through: string | null): Says {
  return provider === null
    ? {
        title: say.removeYourPassword,
        line: through === null ? say.itsDevicesSignedOut : say.signInThroughOnly(through),
        confirm: say.removePassword,
        done: say.passwordRemoved,
        failed: say.couldntRemovePassword,
        gone: say.couldntRemovePassword,
      }
    : {
        title: say.disconnectThis(provider),
        line: say.noLongerThrough(provider),
        confirm: say.disconnect,
        done: say.disconnected(provider),
        failed: say.couldntDisconnect(provider),
        // A toast stays past the person's own session, so it names no provider: the API alone may have named it (ARCH-13).
        gone: say.couldntDisconnectTheProvider,
      };
}

/** What asks to remove a way, by the button that was pressed, and the confirmation. */
interface Removal {
  readonly ofPassword: (id: string, button: Element) => void;
  readonly ofProvider: (way: ProviderWay, id: string, button: Element) => void;
  readonly dialog: ReactNode;
}

/**
 * The removal of a way of those that `identities` hold, after which `giveFocus` gives focus on where the button
 * has gone. `through` names the providers that the password may go for ({@link Ways}).
 */
export function useRemoval(
  identities: HeldRead<Identities>,
  through: Ways['through'],
  giveFocus: () => void,
): Removal {
  const untilSessionEnds = useUntilSessionEnds();
  const [asked, setAsked] = useState<Asked | null>(null);
  const { isOpen, open, close } = useOpened(giveFocus);
  const asks = (way: Asked, button: Element): void => {
    setAsked(way);
    open(button);
  };
  const remove = async (id: string, done: string): Promise<() => void> => {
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
  const says = asked === null ? null : saysOf(asked, through);
  const dialog =
    asked === null || says === null ? null : (
      <Confirmation
        isOpen={isOpen}
        onClose={close}
        icon="WarningTriangle"
        losesForGood
        title={says.title}
        line={says.line}
        confirm={says.confirm}
        act={() => remove(asked.id, says.done)}
        failedTitle={says.failed}
        goneTitle={says.gone}
      />
    );
  return {
    ofPassword: (id, button) => asks({ id, provider: null }, button),
    ofProvider: ({ name }, id, button) => asks({ id, provider: name }, button),
    dialog,
  };
}
