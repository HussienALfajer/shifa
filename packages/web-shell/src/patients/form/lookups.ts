// The form's two reads by POST (slice A-03-09; contract rows "Family on the phone" and "Duplicate
// candidates"): the family on a typed phone once it is a whole number, and the charts that may be
// this patient once the name, phone or birth settles. Names and phones go in bodies only; an
// answer to an older draft is dropped; neither read writes an audit row.
import type { Schemas } from '@shifa/api-client-ts';
import { cleanPatientNamePart, normalisePhone } from '@shifa/contracts';
import { useEffect, useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import type { Candidate, PatientFamily } from '../data.ts';
import type { Draft } from './draft.ts';

export const LOOKUP_PAUSE_MS = 300;

/** The family on the phone; `null` until a whole number was looked up. */
export function useFamily(phone: string, excludeId: string | null): PatientFamily | null {
  const { shell } = useShell();
  const [family, setFamily] = useState<PatientFamily | null>(null);
  const asked = useRef(0);
  const whole = normalisePhone(phone);
  const e164 = whole.ok ? whole.e164 : null;
  useEffect(() => {
    const ticket = ++asked.current;
    if (e164 === null) {
      setFamily(null);
      return undefined;
    }
    const timer = setTimeout(() => {
      void shell.api
        .POST('/patients/family', { body: { phone: phone.trim(), excludeId } })
        .then(({ data }) => {
          if (ticket === asked.current) setFamily(data ?? null);
        })
        .catch(() => {
          if (ticket === asked.current) setFamily(null);
        });
    }, LOOKUP_PAUSE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [e164, phone, excludeId, shell]);
  return family;
}

function checkBody(d: Draft, excludeId: string | null): Schemas['DuplicateCheckRequest'] {
  const part = (v: string) => cleanPatientNamePart(v);
  const phone = normalisePhone(d.phone);
  const ageOk =
    d.age !== null &&
    (d.ageUnit === 'years' ? d.age >= 2 && d.age <= 130 : d.age >= 0 && d.age <= 23);
  return {
    ...(part(d.given) !== '' ? { givenName: part(d.given) } : {}),
    ...(part(d.father) !== '' ? { fatherName: part(d.father) } : {}),
    ...(part(d.family) !== '' ? { familyName: part(d.family) } : {}),
    ...(phone.ok ? { contactPhone: d.phone.trim() } : {}),
    ...(d.ageMode === 'date' && d.birthDate !== null ? { birthDate: d.birthDate } : {}),
    ...(d.ageMode === 'age' && ageOk && d.age !== null
      ? { age: { value: d.age, unit: d.ageUnit } }
      : {}),
    excludeId,
  };
}

/**
 * Candidates for the draft (criterion 7), asked when what they depend on settles; `enabled`
 * false (an edit that changed no name part nor the phone) keeps the list empty.
 */
export function useDuplicates(
  draft: Draft,
  excludeId: string | null,
  enabled: boolean,
): [Candidate[], (next: Candidate[]) => void] {
  const { shell } = useShell();
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const asked = useRef(0);
  const body = checkBody(draft, excludeId);
  const key = JSON.stringify(body);
  useEffect(() => {
    const ticket = ++asked.current;
    const typed = JSON.parse(key) as Schemas['DuplicateCheckRequest'];
    if (!enabled || typed.givenName === undefined || (!typed.contactPhone && !typed.familyName)) {
      setCandidates([]);
      return undefined;
    }
    const timer = setTimeout(() => {
      void shell.api
        .POST('/patients/duplicates', { body: typed })
        .then(({ data }) => {
          if (ticket === asked.current && data) setCandidates(data.candidates);
        })
        .catch(() => undefined);
    }, LOOKUP_PAUSE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [key, enabled, shell]);
  return [candidates, setCandidates];
}
