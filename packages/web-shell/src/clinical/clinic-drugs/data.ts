// The reads and writes of «أدوية العيادة» (slice A-08-07; the screen contract's «أدوية العيادة» rows).
// What is searched is held on the screen only and travels in a body: never in a key or a URL.
import type { Schemas } from '@shifa/api-client-ts';
import { DRUG_RULES } from '@shifa/contracts';
import { foldArabic } from '@shifa/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ShellClient } from '../../client.ts';
import { useShell } from '../../providers.tsx';
import type { SessionView } from '../../session.ts';
import { type ClinicalResult, clinicalResult } from '../data.ts';
import type { Drug } from '../prescription/model.ts';

export type ClinicDrug = Schemas['ClinicDrug'];
type Found = Schemas['ClinicDrugs'];
export type DrugState = Schemas['ClinicDrugSearchRequest']['state'];
type Api = ShellClient['api'];
type Change = Schemas['ChangeClinicDrugRequest'];

/** The doctors add them, the owner sets them in order; a support session reads. */
export const mayOpen = (session: SessionView | undefined): boolean =>
  session !== undefined &&
  (session.permissions.includes('clinical.notes.write') ||
    session.permissions.includes('clinical.setup.manage'));

const WAIT_MS = 250;

export const searchClinicDrugs = (
  api: Api,
  body: Schemas['ClinicDrugSearchRequest'],
): Promise<ClinicalResult<Found>> =>
  clinicalResult(() => api.POST('/clinical/clinic-drugs/search', { body }));

export const changeClinicDrug = (
  api: Api,
  id: string,
  body: Change,
): Promise<ClinicalResult<ClinicDrug>> =>
  clinicalResult(() =>
    api.PATCH('/clinical/clinic-drugs/{id}', { params: { path: { id } }, body }),
  );

export interface DrugList {
  term: string;
  state: DrugState;
  /** The last answer; null before the first. */
  found: Found | null;
  reading: boolean;
  failed: boolean;
  type: (term: string) => void;
  show: (state: DrugState) => void;
  more: () => void;
  /** Reads what is shown again, after a change. */
  again: () => void;
}

export function useClinicDrugs(enabled: boolean): DrugList {
  const { shell } = useShell();
  const [asked, setAsked] = useState<{ term: string; state: DrugState }>({
    term: '',
    state: 'active',
  });
  const [read, setRead] = useState<Pick<DrugList, 'found' | 'reading' | 'failed'>>({
    found: null,
    reading: enabled,
    failed: false,
  });
  // Only the last thing asked for is answered.
  const turn = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const load = useCallback(
    (of: { term: string; state: DrugState }, after: Found | null, wait = 0) => {
      if (timer.current !== null) clearTimeout(timer.current);
      turn.current += 1;
      const mine = turn.current;
      setRead((r) => ({ ...r, reading: true, failed: false }));
      timer.current = setTimeout(() => {
        const words = of.term.trim();
        void searchClinicDrugs(shell.api, {
          query: words === '' ? null : words,
          state: of.state,
          cursor: after?.next ?? null,
        }).then((result) => {
          if (turn.current !== mine) return;
          if (result.kind !== 'ok') {
            setRead((r) => ({ ...r, reading: false, failed: true }));
            return;
          }
          const { value } = result;
          const found =
            after === null ? value : { ...value, items: [...after.items, ...value.items] };
          setRead({ found, reading: false, failed: false });
        });
      }, wait);
    },
    [shell],
  );
  useEffect(() => {
    if (enabled) load({ term: '', state: 'active' }, null);
    return () => {
      turn.current += 1;
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, [enabled, load]);
  return {
    ...asked,
    ...read,
    type: (term) => {
      const next = { ...asked, term: term.slice(0, DRUG_RULES.queryMax) };
      setAsked(next);
      load(next, null, WAIT_MS);
    },
    show: (state) => {
      const next = { ...asked, state };
      setAsked(next);
      load(next, null);
    },
    more: () => {
      load(asked, read.found);
    },
    again: () => {
      load(asked, null);
    },
  };
}

const SIMILAR_MIN = 4;
const said = (name: string) => foldArabic(name.trim()).toLowerCase().replace(/\s+/g, ' ');

/** The platform's drugs of the very name being typed: the prescription's search offers them. */
export function useSimilar(name: string, enabled: boolean): Drug[] {
  const { shell } = useShell();
  const [found, setFound] = useState<{ name: string; drugs: Drug[] }>({ name: '', drugs: [] });
  const words = said(name);
  useEffect(() => {
    if (!enabled || words.length < SIMILAR_MIN || words.length > DRUG_RULES.queryMax) return;
    let current = true;
    const timer = setTimeout(() => {
      void clinicalResult(() =>
        shell.api.POST('/clinical/drugs/search', { body: { query: words } }),
      ).then((result) => {
        if (!current || result.kind !== 'ok') return;
        const drugs = result.value.items
          .map((i) => i.drug)
          .filter(
            (d) =>
              d.source === 'platform' &&
              [d.nameLatin, d.nameAr].some((n) => n !== null && said(n) === words),
          );
        setFound({ name: words, drugs });
      });
    }, WAIT_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [enabled, words, shell]);
  return found.name === words ? found.drugs : [];
}
