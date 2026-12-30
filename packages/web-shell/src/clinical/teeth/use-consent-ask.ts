// Work done without a connection whose consent is not known to be in order: asked about before it is
// recorded (slice B-02-10; spec B-02c criterion 5). With one, the server says it (`teeth-saver.ts`).
import { useRef, useState } from 'react';
import type { Draft } from './command.ts';
import type { AskedConsent } from './teeth-view.ts';

export interface AskedHere extends AskedConsent {
  readonly draft: Draft;
  /** It is recorded without a consent. */
  readonly go: () => void;
}

export function useConsentAsk() {
  const [consentAsk, setConsentAsk] = useState<AskedHere | null>(null);
  /** How the consent to a work stands as this device knows it, set by who read it (`ask-work.tsx`);
   * null: in order, none is needed, or the server says it. */
  const consentOf = useRef<(draft: Draft) => AskedConsent | null>(() => null);
  const [handles] = useState(() => ({
    consentOf,
    closeConsentAsk: () => {
      setConsentAsk(null);
    },
    onConsent: (draft: Draft, go: () => void): boolean => {
      const stands = consentOf.current(draft);
      if (stands !== null) setConsentAsk({ ...stands, draft, go });
      return stands !== null;
    },
  }));
  return { consentAsk, ...handles };
}
