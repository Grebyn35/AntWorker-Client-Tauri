// The section Sign-in methods of the page Security: a row for each way into the account, with the buttons
// that add, change and remove it (`Acct-03-Security.dc.html`, `Acct-04-Security-states.dc.html`,
// SECURITY-006 to SECURITY-016).

import { type RefObject, useRef } from 'react';
import { formatDate, Icons, Link } from '../components';
import type { Identities, SecondFactorsResponse } from '../contract';
import {
  type HeldRead,
  InTheBrowser,
  type LostFocus,
  OpenAgain,
  ProviderIcon,
  Section,
  SectionLine,
  toastFailed,
  useDrawn,
  useLosesFocus,
  useLostFocus,
  WaitLine,
} from '../shell';
import { useCapabilities } from '../startup';
import { AddPassword } from './add_password';
import { ChangePassword } from './change_password';
import { type Connection, useConnection } from './connect';
import { useOpened } from './dialog';
import { useRemoval } from './removal';
import { Row, RowButton, Rows } from './rows';
import { type ProviderWay, type Ways, waysOf } from './ways';
import { say } from './words';

/** What the section takes. */
interface MethodsProps {
  readonly held: Identities;
  readonly reads: HeldRead<Identities>;
  /** The account's second factors, or `null` while the page holds none: a change of the password needs the code of an app among them. */
  readonly factors: SecondFactorsResponse | null;
  /** Takes the section's first button, to which the page gives focus. */
  readonly first: RefObject<HTMLElement | null>;
}

/** The day of `at`, as the rows write it. */
const day = (at: string): string => formatDate(new Date(at), 'date');

/** The section, whose rows are as `reads` hold them, `held`. */
export function Methods({ held, reads, factors, first }: MethodsProps) {
  const ways = waysOf(held, useCapabilities());
  const connection = useConnection(reads);
  const again = useRef<HTMLAnchorElement>(null);
  // While a provider is being connected, the section's first button is disabled, and the link takes the focus.
  const giveFocus = (): void => (again.current ?? first.current)?.focus();
  const focus = useLostFocus(giveFocus);
  // The buttons of the providers' rows, to which focus goes from the links of the wait for one's page.
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const last = useRef('');
  // The provider's row may have gone meanwhile, as where the capabilities list the provider no more.
  const linksFocus = useLostFocus(() => (buttons.current.get(last.current) ?? first.current)?.focus());
  const removal = useRemoval(reads, ways.through, giveFocus);
  const changing = useOpened(giveFocus);
  const adding = useOpened(giveFocus);
  const isBusy = connection.through !== null;
  return (
    <Section title={say.signInMethods}>
      <SectionLine>{say.waysIn}</SectionLine>
      <Rows>
        <Row
          icon={<Icons.Lock />}
          name={say.password}
          line={held.password === null ? say.noneYet : say.setOn(day(held.password.created_at))}
        >
          {/* One button, whose words change, so that it keeps the focus that it holds. */}
          <RowButton
            focus={focus}
            drawn={(button) => {
              first.current = button;
            }}
            variant="secondary"
            isDisabled={isBusy}
            onPress={({ target }) => (held.password === null ? adding : changing).open(target)}
          >
            {held.password === null ? say.addPassword : say.changePassword}
          </RowButton>
          <RemovePassword
            held={held}
            ways={ways}
            focus={focus}
            isDisabled={isBusy}
            onPress={removal.ofPassword}
          />
        </Row>
        {ways.providers.map((way) => (
          <ProviderRow
            key={way.key}
            way={way}
            connection={connection}
            focus={focus}
            drawn={(button) => {
              if (button === null) {
                buttons.current.delete(way.key);
              } else {
                buttons.current.set(way.key, button);
              }
            }}
            onConnect={() => {
              last.current = way.key;
            }}
            onDisconnect={removal.ofProvider}
          />
        ))}
      </Rows>
      {connection.through === null ? null : (
        <BrowserWait connection={connection} focus={linksFocus} first={again} />
      )}
      {connection.line === null ? null : (
        <p
          role={connection.line.isAlert ? 'alert' : 'status'}
          className={`type-meta m-0 ${connection.line.isAlert ? 'text-red' : 'text-ink-2'}`}
        >
          {connection.line.words}
        </p>
      )}
      {connection.until === null ? null : <WaitLine until={connection.until} words={say.tooManyTries} />}
      <ChangePassword isOpen={changing.isOpen} onClose={changing.close} factors={factors} />
      <AddPassword
        isOpen={adding.isOpen}
        onClose={adding.close}
        through={ways.through}
        onAdded={(identities) => reads.hold(() => identities)}
        readAgain={() => void reads.readAgain()}
      />
      {removal.dialog}
    </Section>
  );
}

/** What the button that removes the password takes. */
interface RemovePasswordProps {
  readonly held: Identities;
  readonly ways: Ways;
  readonly focus: LostFocus;
  readonly isDisabled: boolean;
  readonly onPress: (id: string, button: Element) => void;
}

/** The button that removes the password, where the account has one and keeps another way in (SECURITY-008). */
function RemovePassword({ held: { password }, ways, focus, isDisabled, onPress }: RemovePasswordProps) {
  return password === null || ways.through === null ? null : (
    <RowButton
      focus={focus}
      variant="quiet"
      aria-label={say.removePassword}
      isDisabled={isDisabled}
      onPress={({ target }) => onPress(password.id, target)}
    >
      {say.remove}
    </RowButton>
  );
}

/** What the row of a provider takes. */
interface ProviderRowProps {
  readonly way: ProviderWay;
  readonly connection: Connection;
  readonly focus: LostFocus;
  readonly drawn: (button: HTMLButtonElement | null) => void;
  /** Says that the provider's connection begins. */
  readonly onConnect: () => void;
  readonly onDisconnect: (way: ProviderWay, id: string, button: Element) => void;
}

/** What the row of `way` says of it. */
function lineOf({ identity, listed }: ProviderWay): string {
  if (identity === null) {
    return say.notConnected;
  }
  return (listed === null ? say.noLongerOffered : say.connectedOn)(day(identity.created_at));
}

/** The row of a provider, whose one button connects it or disconnects it, or which says that it is the only way in. */
function ProviderRow({ way, connection, focus, drawn, onConnect, onDisconnect }: ProviderRowProps) {
  const { name, identity, listed, mayGo } = way;
  const { through, until } = connection;
  return (
    <Row icon={<ProviderIcon provider={{ provider: way.key }} />} name={name} line={lineOf(way)}>
      {identity !== null && !mayGo ? (
        <span className="type-table pr-1.5 text-ink-2">{say.onlyWayIn}</span>
      ) : (
        <RowButton
          focus={focus}
          drawn={drawn}
          variant={identity === null ? 'secondary' : 'quiet'}
          aria-label={identity === null ? say.connectIt(name) : say.disconnectIt(name)}
          isPending={through?.provider === way.key}
          isWaiting={identity === null && until !== null}
          isDisabled={through !== null && through.provider !== way.key}
          onPress={({ target }) => {
            if (identity !== null) {
              onDisconnect(way, identity.id, target);
            } else if (listed !== null) {
              onConnect();
              connection.open(listed);
            }
          }}
        >
          {identity === null ? say.connect : say.disconnect}
        </RowButton>
      )}
    </Row>
  );
}

/** What stands under the rows while a provider is being connected. */
interface BrowserWaitProps {
  readonly connection: Connection;
  /** What holds the focus that a link takes with it as the wait ends. */
  readonly focus: LostFocus;
  /** Takes the first link, to which the section gives focus during the wait. */
  readonly first: RefObject<HTMLAnchorElement | null>;
}

/** The wait for the page of the provider in the browser, and for the API once the page has answered (SECURITY-009, SECURITY-010). */
function BrowserWait({ connection: { through, isBack, giveUp }, focus, first }: BrowserWaitProps) {
  const drawn = useDrawn();
  const own = useLosesFocus<HTMLAnchorElement>(focus);
  const cancel = useLosesFocus<HTMLAnchorElement>(focus);
  return through === null ? null : (
    <div className="flex max-w-[560px] flex-col gap-2.5">
      <InTheBrowser provider={through} {...(isBack ? { words: say.connecting(through.name) } : {})} />
      <div className="type-ui flex flex-wrap justify-between gap-x-4 gap-y-2">
        <OpenAgain
          ref={(shown: HTMLAnchorElement | null) => {
            own.current = shown;
            first.current = shown;
          }}
          isWaiting={isBack}
          failed={() => {
            // Once the wait has ended, as by `Cancel`, nothing is said of a press before it.
            if (drawn.current) {
              toastFailed(say.couldntOpenAgain, say.nothingChanged);
            }
          }}
        />
        <Link ref={cancel} isWaiting={isBack} onPress={giveUp}>
          {say.cancel}
        </Link>
      </div>
    </div>
  );
}
