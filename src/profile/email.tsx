// The section Email of the page Profile: the person's address, and `Change`, which opens the dialog that
// changes it (`Acct-01-Profile.dc.html`, `Acct-02-Profile-states.dc.html`, PROFILE-018).

import { useRef, useState } from 'react';
import { Button } from '../components';
import { type LostFocus, useGivesFocusOn, useLosesFocus, useLostFocus } from '../shell';
import { useCapabilities } from '../startup';
import { useAccount } from './account';
import { ChangeEmail } from './change_email';
import { Section, SectionLine } from './section';
import { say } from './words';

/**
 * The person's address. Where the deployment sends email, `Change` opens the dialog that changes it, and
 * otherwise a line says why it can't be changed. Where the deployment stops sending email meanwhile, the
 * dialog goes, and `giveFocus` gives the focus that `Change` had, or would get back, to another control.
 */
export function Email({ giveFocus }: { readonly giveFocus: () => void }) {
  const { features } = useCapabilities();
  const { account, hold } = useAccount();
  const [isOpen, setOpen] = useState(false);
  const opener = useRef<Element>(null);
  const focus = useLostFocus(giveFocus);
  useGivesFocusOn(isOpen, opener, giveFocus);
  if (isOpen && !features.email) {
    setOpen(false);
  }
  return (
    <Section title={say.email}>
      {features.email ? (
        <>
          <SectionLine>{say.whereCodesGo}</SectionLine>
          <div className="flex flex-wrap items-center gap-3">
            <span className="type-body text-ink [overflow-wrap:anywhere]">{account.email}</span>
            <Change
              focus={focus}
              onPress={(button) => {
                opener.current = button;
                setOpen(true);
              }}
            />
          </div>
        </>
      ) : (
        <>
          <p className="type-body m-0 text-ink [overflow-wrap:anywhere]">{account.email}</p>
          <SectionLine>{say.cantBeChanged}</SectionLine>
        </>
      )}
      <ChangeEmail
        isOpen={isOpen}
        onClose={() => setOpen(false)}
        onChanged={(email) => hold((account) => ({ ...account, email }))}
      />
    </Section>
  );
}

/** The button that opens the dialog, which goes where the deployment stops sending email: what holds its focus then, and what a press does, which takes the button. */
function Change({
  focus,
  onPress,
}: {
  readonly focus: LostFocus;
  readonly onPress: (button: Element) => void;
}) {
  return (
    <Button
      ref={useLosesFocus(focus)}
      variant="secondary"
      size="sm"
      onPress={({ target }) => onPress(target)}
    >
      {say.change}
    </Button>
  );
}
