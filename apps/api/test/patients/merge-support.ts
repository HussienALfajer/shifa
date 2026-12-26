// Helpers for the A-03-08 merge tests: the preview and merge calls (contract rows "Preview" and
// "Merge" of `A03Merge`) and the shapes they answer.
import type { LightMyRequestResponse } from 'fastify';
import { expect } from 'vitest';
import { get, post, type TeamWorld } from '../team/support.ts';
import type { ChartBody } from './support.ts';
import type { ChartField } from './values-support.ts';

/** One chart of the preview: its card with when, where and how often it was opened. */
export interface PreviewCard {
  id: string;
  displayName: string;
  fileNumber: number;
  sex: 'male' | 'female';
  birthDate: string;
  birthDateEstimated: boolean;
  contactPhone: string;
  state: 'active' | 'archived' | 'merged';
  createdAt: string;
  branchName: string | null;
  readCount: number;
}

export interface Difference {
  field: string;
  keepValue: string | null;
  otherValue: string | null;
}

export interface MergePreview {
  keep: PreviewCard;
  other: PreviewCard;
  differences: Difference[];
  sameCount: number;
  fieldsFilled: { key: string; label: string }[];
  fieldsDropped: { keep: ChartField; other: ChartField }[];
  fieldsDroppedHidden: number;
  doctorsJoined: { name: string }[];
  familyPhone: string;
  clinicalCounts: {
    visits: number;
    problems: number;
    history: number;
    attachments: number;
    documents: number;
  };
  expectedUpdatedAt: { keep: string; other: string };
}

export type MergedChart = ChartBody & { fields: ChartField[]; mergedFileNumbers: number[] };

export function previewOf(
  world: TeamWorld,
  cookie: string,
  id: string,
  other: string,
  keep?: string,
) {
  const query = `other=${other}${keep === undefined ? '' : `&keep=${keep}`}`;
  return get(world.app, `/patients/${id}/merge-preview?${query}`, cookie);
}

/** The preview (200 expected). */
export async function previewed(
  world: TeamWorld,
  cookie: string,
  id: string,
  other: string,
  keep?: string,
): Promise<MergePreview> {
  const res = await previewOf(world, cookie, id, other, keep);
  expect(res.statusCode, res.body).toBe(200);
  return res.json<MergePreview>();
}

export function mergeOf(
  world: TeamWorld,
  cookie: string,
  keepId: string,
  body: Record<string, unknown>,
) {
  return post(world.app, `/patients/${keepId}/merge`, body, cookie);
}

/** Merges `other` into `keep` with `choices`, from a fresh preview (200 expected). */
export async function merged(
  world: TeamWorld,
  cookie: string,
  keepId: string,
  otherId: string,
  choices: Record<string, 'keep' | 'other'> = {},
): Promise<MergedChart> {
  const preview = await previewed(world, cookie, keepId, otherId, keepId);
  const res = await mergeOf(world, cookie, keepId, {
    otherId,
    choices,
    expectedUpdatedAt: preview.expectedUpdatedAt,
  });
  expect(res.statusCode, res.body).toBe(200);
  return res.json<MergedChart>();
}

export const statusAndCode = (res: LightMyRequestResponse) => [
  res.statusCode,
  res.json<{ error?: { code?: string } }>().error?.code,
];
