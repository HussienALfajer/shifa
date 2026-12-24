// Adding a bundle to a visit, step by step (slice A-08-07; the screen contract's «تطبيق باقة» rows): the
// words on the screen are saved, the server says what it would add, and what is ticked goes in one
// request, all of it or nothing. Changed meanwhile, it is read again and nothing is added by itself.
import { useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { type ClinicalResult, clinicalResult, type Visit } from '../data.ts';
import { momentOn } from '../text.ts';
import { ALL_ON, type Applied, appliedOf, type Plan, type Ticks } from './apply-model.ts';
import type { BundlePreview, VisitPlan } from './data.ts';

/** Why it is not added, or what changed under it. */
export type ApplyProblem =
  | { kind: 'stale'; time: string }
  | { kind: 'changed' | 'failed' | 'lost' | 'limit' | 'tooLong' | 'tooMany' };

export type Opened =
  | { step: 'pick'; problem: 'gone' | null }
  | { step: 'loading' }
  /** `unsaved`: what was typed did not reach the server, so the visit it has is an older one. */
  | { step: 'closed'; why: 'unsaved' | 'failed' }
  | { step: 'signed' }
  | { step: 'ready'; preview: BundlePreview; problem: ApplyProblem | null };

export interface ApplyProps {
  visit: Visit;
  /** Saves what is typed on the screen; false when it could not. */
  flush: () => Promise<boolean>;
  /** Runs a write; when it answers true the visit is read again. */
  around: (write: () => Promise<boolean>) => Promise<boolean>;
  onApplied: (applied: Applied) => void;
}

export interface Bundle {
  id: string;
  name: string;
}

export function useApply({ visit, flush, around, onApplied }: ApplyProps) {
  const { shell } = useShell();
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [opened, setOpened] = useState<Opened>({ step: 'pick', problem: null });
  const [ticks, setTicks] = useState<Ticks>(ALL_ON);
  const [busy, setBusy] = useState(false);
  // One command until something is changed: pressed again after a lost answer it adds nothing twice.
  const command = useRef({ id: crypto.randomUUID(), said: '' });
  const path = { id: visit.id };

  const read = async (of: Bundle, problem: ApplyProblem | null) => {
    setOpened({ step: 'loading' });
    // An allergy ticked over is asked about again: what it meets may be another one now.
    setTicks((t) => ({ ...t, forced: ALL_ON.forced }));
    if (!(await flush())) {
      setOpened({ step: 'closed', why: 'unsaved' });
      return;
    }
    const result = await clinicalResult(() =>
      shell.api.POST('/clinical/visits/{id}/bundle-preview', {
        params: { path },
        body: { bundleId: of.id },
      }),
    );
    if (result.kind === 'ok') setOpened({ step: 'ready', preview: result.value, problem });
    else if (result.kind === 'refused' && result.code === 'visit_signed')
      setOpened({ step: 'signed' });
    else if (result.kind === 'refused' && result.status === 404)
      setOpened({ step: 'pick', problem: 'gone' });
    else setOpened({ step: 'closed', why: 'failed' });
  };

  const apply = async (preview: BundlePreview, plan: Plan) => {
    const said = {
      bundleId: preview.bundleId,
      bundleVersion: preview.bundleVersion,
      expectVersion: preview.visitVersion,
      parts: plan.ids,
    };
    const key = JSON.stringify(said);
    if (command.current.said !== key) command.current = { id: crypto.randomUUID(), said: key };
    setBusy(true);
    const held: { result: ClinicalResult<VisitPlan> } = { result: { kind: 'noAnswer' } };
    await around(async () => {
      held.result = await clinicalResult(() =>
        shell.api.POST('/clinical/visits/{id}/bundles', {
          params: { path },
          body: { commandId: command.current.id, ...said },
        }),
      );
      // Without an answer it may be there: the visit says so.
      return held.result.kind !== 'refused' || held.result.status === 409;
    });
    setBusy(false);
    const { result } = held;
    if (result.kind === 'ok') {
      onApplied(appliedOf(preview, plan, result.value));
      return;
    }
    const say = (kind: Exclude<ApplyProblem['kind'], 'stale'>) => {
      setOpened({ step: 'ready', preview, problem: { kind } });
    };
    if (result.kind === 'noAnswer') {
      say('lost');
      return;
    }
    const again = { id: preview.bundleId, name: preview.name };
    if (result.code === 'stale') {
      const { stale } = result.error;
      const time = momentOn(stale?.updatedAt ?? new Date().toISOString(), visit);
      await read(again, { kind: 'stale', time });
    } else if (result.code === 'bundle_changed') await read(again, { kind: 'changed' });
    else if (result.code === 'visit_signed') setOpened({ step: 'signed' });
    else if (result.code === 'diagnosis_limit') say('limit');
    else if (result.reasons.includes('section_too_long')) say('tooLong');
    else if (result.reasons.includes('too_many_lines')) say('tooMany');
    else if (result.status === 404) setOpened({ step: 'pick', problem: 'gone' });
    else say('failed');
  };

  return {
    bundle,
    opened,
    ticks,
    busy,
    onTicks: (next: Ticks) => {
      setTicks(next);
      setOpened((o) => (o.step === 'ready' ? { ...o, problem: null } : o));
    },
    pick: (of: Bundle) => {
      setBundle(of);
      setTicks(ALL_ON);
      void read(of, null);
    },
    again: () => {
      if (bundle !== null) void read(bundle, null);
    },
    other: () => {
      setOpened({ step: 'pick', problem: null });
    },
    apply,
  };
}
