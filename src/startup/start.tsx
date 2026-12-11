// The start of the window: it reads the deployment's capabilities, and shows the start-up screen
// of `Screen-02-Start-up.dc.html` until it has read them.

import { createContext, type ReactNode, use, useCallback, useEffect, useState } from 'react';
import { Button, Spinner } from '../components';
import type { Capabilities } from '../contract';
import { send } from '../shell';
import { say } from './words';

/** Where the read of the capabilities is. */
type Read =
  | { readonly kind: 'reading' }
  | { readonly kind: 'failed' }
  | { readonly kind: 'read'; readonly capabilities: Capabilities };

/** The capabilities that the start read, which the window holds while it runs (ARCH-13). */
const Held = createContext<Capabilities | null>(null);

/**
 * The capabilities that the start read (STARTUP-004), which hold for what `Start` draws once
 * it has read them. Throws in what `Start` doesn't draw.
 */
export function useCapabilities(): Capabilities {
  const capabilities = use(Held);
  if (capabilities === null) {
    throw new Error('the capabilities are read by what the start draws once it has read them');
  }
  return capabilities;
}

/**
 * Reads the capabilities, `GET /v1/capabilities`, and shows the start-up screen until the read
 * succeeds: the spinner while it reads, and a panel that says the server can't be reached where
 * it fails, whose button reads them again (STARTUP-001 to STARTUP-003). Draws `children` once
 * the read has succeeded, with the capabilities that it gave (STARTUP-004).
 */
export function Start({ children }: { readonly children: ReactNode }) {
  const [read, setRead] = useState<Read>({ kind: 'reading' });
  const readCapabilities = useCallback(() => {
    setRead({ kind: 'reading' });
    send({ operation: 'GET /v1/capabilities' }).then(
      (answer) => setRead({ kind: 'read', capabilities: answer.body }),
      () => setRead({ kind: 'failed' }),
    );
  }, []);
  useEffect(readCapabilities, [readCapabilities]);

  switch (read.kind) {
    case 'reading':
      return (
        <div className="flex flex-1 items-center justify-center bg-canvas">
          <Spinner size="lg" aria-label={say.starting} />
        </div>
      );
    case 'failed':
      return (
        <div className="flex flex-1 items-center justify-center bg-canvas px-4 py-8">
          <div className="flex w-[400px] flex-col gap-5 rounded-window bg-surface p-8 shadow-card">
            <h1 className="type-title">{say.unreachable}</h1>
            <p className="type-body text-ink-2">{say.checkConnection}</p>
            <div className="flex flex-col gap-2">
              <Button variant="primary" onPress={readCapabilities}>
                {say.tryAgain}
              </Button>
            </div>
          </div>
        </div>
      );
    case 'read':
      return <Held value={read.capabilities}>{children}</Held>;
  }
}
