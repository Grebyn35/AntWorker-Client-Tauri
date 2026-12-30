// The page Security of the account: the ways into the person's account, and its two-step verification
// (`Acct-03-Security.dc.html`, `Acct-04-Security-states.dc.html`).

import { type ReactNode, type RefObject, useRef, useState } from 'react';
import type { Page } from '../navigation';
import { FailureNote, useLostFocus } from '../shell';
import { type HeldThing, useIdentities, useSecondFactors } from './held';
import { Methods } from './methods';
import { SectionBars, UnreadSection } from './rows';
import { TwoStep } from './two_step';
import { say } from './words';

/**
 * The page's two sections, once both reads have ended, or still bars in their shape until then, or the note
 * of what couldn't be read, where neither could (SECURITY-002 to SECURITY-005).
 */
function Sections() {
  const identities = useIdentities();
  const factors = useSecondFactors();
  /** The first control of each section, to which focus goes from a `Try again` that went. */
  const methods = useRef<HTMLElement>(null);
  const twoStep = useRef<HTMLElement>(null);
  const noteFocus = useLostFocus(() => methods.current?.focus());
  // Whether both reads have ended since the page showed, or since the note's `Try again`: a section
  // that is read again by itself after that has bars of its own.
  const [isShown, setShown] = useState(false);
  const reading = identities.state.state === 'reading' || factors.state.state === 'reading';
  if (!isShown && !reading) {
    setShown(true);
  }
  if (!isShown) {
    return (
      <div aria-busy="true" className="-mt-1 flex flex-col">
        <SectionBars rows={3} />
        <SectionBars rows={1} />
      </div>
    );
  }
  if (identities.state.state === 'failed' && factors.state.state === 'failed') {
    return (
      <div className="flex justify-center py-4">
        <FailureNote
          title={say.couldntLoadPage}
          failure={identities.state.failure}
          onTryAgain={() => {
            setShown(false);
            identities.reads.again();
            factors.reads.again();
          }}
          focus={noteFocus}
        />
      </div>
    );
  }
  const heldFactors = factors.state.state === 'read' ? factors.state.held : null;
  return (
    <div className="motion-fade-in -mt-1 flex flex-col">
      <SectionOf
        of={identities}
        rows={3}
        title={say.signInMethods}
        line={say.couldntLoadMethods}
        first={methods}
      >
        {(held) => <Methods held={held} reads={identities.reads} factors={heldFactors} first={methods} />}
      </SectionOf>
      <SectionOf of={factors} rows={1} title={say.twoStep} line={say.couldntLoadTwoStep} first={twoStep}>
        {(held) => <TwoStep held={held} reads={factors.reads} first={twoStep} />}
      </SectionOf>
    </div>
  );
}

/** What a section of the page takes: the thing that it shows, and what stands in its place while it has none. */
interface SectionOfProps<T> {
  readonly of: HeldThing<T>;
  /** How many rows the bars have. */
  readonly rows: number;
  readonly title: string;
  /** The line of a read that failed. */
  readonly line: string;
  /** Takes the section's first control, which is the link where the read failed. */
  readonly first: RefObject<HTMLElement | null>;
  readonly children: (held: T) => ReactNode;
}

/** A section, by where the read of what it shows is (SECURITY-004). */
function SectionOf<T>({ of: { state, reads }, rows, title, line, first, children }: SectionOfProps<T>) {
  const focus = useLostFocus(() => first.current?.focus());
  switch (state.state) {
    case 'reading':
      return <SectionBars rows={rows} />;
    case 'failed':
      return <UnreadSection title={title} line={line} onTryAgain={reads.again} focus={focus} first={first} />;
    case 'read':
      return children(state.held);
  }
}

/** The page Security. */
function Security() {
  return (
    <>
      <header className="flex min-h-9 items-center">
        <h1 className="type-title m-0">{say.security}</h1>
      </header>
      <Sections />
    </>
  );
}

/** The page Security, for the window's frame's section `Account`, which has it whatever the deployment offers (SECURITY-001). */
export function useSecurityPage(): Page {
  return { key: 'security', icon: 'Lock', words: say.security, page: <Security /> };
}
