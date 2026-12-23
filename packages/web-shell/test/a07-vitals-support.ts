// Fixtures of «العلامات الحيوية» (slice A-07-12; drawing `A07Vitals`): the dialog's context for an
// adult and for a child, and a set as the server answers it. Parsed by a07-vitals.test.tsx.
import type { Schemas } from '@shifa/api-client-ts';
import { must } from './a03-support.ts';
import { AID } from './a04-support.ts';
import { at } from './a05-board-support.ts';
import { VISIT_ID, visit } from './a07-visit-support.ts';

export type Context = Schemas['VitalsContext'];
export type SetOf = Schemas['VitalsSet'];
type Values = SetOf['values'];

export const CONTEXT_API = '/api/clinical/vitals/context';
export const VITALS_API = '/api/clinical/vitals';
export const SET_ID = AID(710);
export const SET_API = `${VITALS_API}/${SET_ID}`;

const RANGES: Record<string, [string, string]> = {
  systolic: ['90', '129'],
  diastolic: ['60', '84'],
  pulse: ['60', '100'],
  temperature: ['36.0', '37.5'],
  spo2: ['95', '100'],
  bmi: ['18.5', '24.9'],
};
const LIMITS: [Schemas['VitalName'], string, string, number][] = [
  ['systolic', '40', '300', 0],
  ['diastolic', '20', '200', 0],
  ['pulse', '20', '250', 0],
  ['temperature', '25.0', '45.0', 1],
  ['weight', '0.3', '400.0', 1],
  ['height', '20', '250', 0],
  ['spo2', '40', '100', 0],
];

const NONE: Values = {
  systolic: null,
  diastolic: null,
  pulse: null,
  temperature: null,
  weight: null,
  height: null,
  spo2: null,
};

export function context(ageBand: Context['ageBand'] = 'adult', extra: Partial<Context> = {}) {
  const adult = ageBand === 'adult';
  return {
    ageBand,
    ranges: Object.entries(RANGES).map(([vital, [low, high]]) => ({
      vital: vital as Context['ranges'][number]['vital'],
      low: adult ? low : null,
      high: adult ? high : null,
      source: adult ? 'platform' : vital === 'bmi' ? 'not_classified' : 'pending_review',
    })),
    limits: LIMITS.map(([vital, min, max, scale]) => ({ vital, min, max, scale })),
    previous: [
      {
        takenAt: '2026-11-02T08:00:00.000Z',
        values: { ...NONE, systolic: '126', diastolic: '80', pulse: '78' },
      },
      { takenAt: '2026-10-02T08:00:00.000Z', values: { ...NONE, pulse: '84' } },
    ],
    bmiFormulaVersion: 1,
    ...extra,
  } satisfies Context;
}

export function setOf(extra: Partial<SetOf> = {}): SetOf {
  return { ...must(visit().vitals[0], 'the set'), ...extra };
}

export const saved = (extra: Partial<SetOf> = {}): Schemas['VitalsSaved'] => ({
  visitId: VISIT_ID,
  set: setOf({ id: AID(712), takenAt: at('10:40'), ...extra }),
});

export const fieldOf = (vital: string): HTMLInputElement =>
  must(
    document.querySelector<HTMLInputElement>(`[data-testid="vital-${vital}"] input`),
    `field ${vital}`,
  );

/** The two boxes of the pressure. */
export function pressure(): { systolic: HTMLInputElement; diastolic: HTMLInputElement } {
  const boxes = document.querySelectorAll<HTMLInputElement>('[data-testid="vital-pressure"] input');
  return { systolic: must(boxes[0], 'systolic'), diastolic: must(boxes[1], 'diastolic') };
}
